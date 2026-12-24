/**
 * Blog: published posts for everyone; trainers and admins write posts. A trainer's post is
 * reviewed by an admin before it goes public. Members can like and comment.
 */
const express = require('express');
const { body } = require('express-validator');
const Post = require('../models/Post');
const { protect, optionalAuth, allow, keepPublic } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const { notify, notifyAdmins } = require('../services/notify');
const { handle, paging, pageMeta, searchRegex, notFound, forbidden, badRequest, isId, slugify, ownImage } = require('../utils/http');

const router = express.Router();
const AUTHOR = { path: 'author', select: 'name avatar role' };

const postRules = (optional) => {
  const f = (chain) => (optional ? chain.optional() : chain);
  return [
    f(body('title')).isString().trim().isLength({ min: 8, max: 120 }).withMessage('Write a title of 8 to 120 characters.'),
    f(body('excerpt')).isString().trim().isLength({ min: 30, max: 300 }).withMessage('Write a short intro of 30 to 300 characters.'),
    f(body('body')).isString().trim().isLength({ min: 100, max: 20000 }).withMessage('Write at least 100 characters.'),
    f(body('category')).isIn(Post.CATEGORIES).withMessage('Choose a category.'),
    body('tags').optional().isArray({ max: 6 }).withMessage('Add up to 6 tags.'),
    body('tags.*').isString().trim().isLength({ min: 2, max: 30 }),
    body('cover').optional({ values: 'null' }).custom(ownImage),
  ];
};

async function uniqueSlug(title, exceptId) {
  const base = slugify(title) || 'post';
  let slug = base;
  for (let i = 2; await Post.exists({ slug, _id: { $ne: exceptId } }); i += 1) slug = `${base}-${i}`;
  return slug;
}

function canEdit(user, post) {
  return user.role === 'admin' || String(post.author) === String(user._id);
}

router.get('/categories', (req, res) => res.json({ success: true, data: Post.CATEGORIES }));

router.get(
  '/',
  handle(async (req, res) => {
    const p = paging(req.query, { defaultLimit: 9 });
    const filter = { status: 'published' };
    if (Post.CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
    if (typeof req.query.tag === 'string' && req.query.tag) filter.tags = req.query.tag.toLowerCase().slice(0, 30);
    const re = searchRegex(req.query.q);
    if (re) filter.$or = [{ title: re }, { excerpt: re }, { tags: re }];
    const [items, total] = await Promise.all([
      Post.find(filter).sort({ publishedAt: -1 }).skip(p.skip).limit(p.limit).select('-body -comments').populate(AUTHOR).lean(),
      Post.countDocuments(filter),
    ]);
    const data = items.map(({ likes, ...post }) => ({ ...post, likeCount: likes.length }));
    res.json({ success: true, data, meta: pageMeta(total, p) });
  }),
);

router.get(
  '/mine',
  protect,
  allow('trainer', 'admin'),
  handle(async (req, res) => {
    const posts = await Post.find({ author: req.user._id }).sort({ updatedAt: -1 }).select('-body -comments').lean();
    res.json({ success: true, data: posts });
  }),
);

/** Edit view by id, for the author or an admin. */
router.get(
  '/id/:id',
  protect,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Post');
    const post = await Post.findById(req.params.id);
    if (!post || !canEdit(req.user, post)) throw notFound('Post');
    res.json({ success: true, data: post });
  }),
);

router.get(
  '/:slug',
  optionalAuth,
  handle(async (req, res) => {
    const post = await Post.findOne({ slug: String(req.params.slug).slice(0, 100) })
      .populate(AUTHOR)
      .populate('comments.user', 'name avatar')
      .lean();
    if (!post) throw notFound('Post');
    const mayPreview = req.user && (req.user.role === 'admin' || String(post.author._id) === String(req.user._id));
    if (post.status !== 'published' && !mayPreview) throw notFound('Post');
    if (post.status === 'published') {
      await Post.updateOne({ _id: post._id }, { $inc: { views: 1 } });
      post.views += 1;
    }
    const related = await Post.find({ status: 'published', category: post.category, _id: { $ne: post._id } })
      .sort({ publishedAt: -1 })
      .limit(3)
      .select('title slug excerpt cover category tags author publishedAt readMinutes likes')
      .populate(AUTHOR)
      .lean()
      .then((list) => list.map(({ likes: l, ...p }) => ({ ...p, likeCount: l.length })));
    const { likes, ...rest } = post;
    res.json({
      success: true,
      data: { ...rest, likeCount: likes.length, liked: Boolean(req.user && likes.some((id) => String(id) === String(req.user._id))), related },
    });
  }),
);

router.post(
  '/',
  protect,
  allow('trainer', 'admin'),
  ...postRules(false),
  validate,
  handle(async (req, res) => {
    const post = await Post.create({ ...req.valid, author: req.user._id, slug: await uniqueSlug(req.valid.title), status: 'draft' });
    res.status(201).json({ success: true, data: post });
  }),
);

router.put(
  '/:id',
  protect,
  allow('trainer', 'admin'),
  ...postRules(true),
  validate,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Post');
    const post = await Post.findById(req.params.id);
    if (!post || !canEdit(req.user, post)) throw notFound('Post');
    keepPublic(req, post);
    if (req.valid.title && req.valid.title !== post.title && post.status !== 'published') post.slug = await uniqueSlug(req.valid.title, post._id);
    Object.assign(post, req.valid);
    // A trainer editing a published post sends it back for review.
    if (req.user.role !== 'admin' && post.status === 'published') post.status = 'pending';
    await post.save();
    res.json({ success: true, data: post });
  }),
);

/** Publish (admins) or send for review (trainers); or take a post back to draft. */
router.post(
  '/:id/publish',
  protect,
  allow('trainer', 'admin'),
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Post');
    const post = await Post.findById(req.params.id);
    if (!post || !canEdit(req.user, post)) throw notFound('Post');
    if (req.user.role === 'admin') {
      post.status = 'published';
      post.publishedAt = post.publishedAt || new Date();
    } else {
      post.status = 'pending';
      await notifyAdmins('Blog post to review', `${req.user.name}: ${post.title}`, '/admin/posts');
    }
    await post.save();
    res.json({ success: true, data: post });
  }),
);

router.post(
  '/:id/unpublish',
  protect,
  allow('trainer', 'admin'),
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Post');
    const post = await Post.findById(req.params.id);
    if (!post || !canEdit(req.user, post)) throw notFound('Post');
    post.status = 'draft';
    await post.save();
    res.json({ success: true, data: post });
  }),
);

/** Admin decision on a trainer's post. */
router.put(
  '/:id/review',
  protect,
  allow('admin'),
  body('decision').isIn(['publish', 'reject']).withMessage('Choose publish or reject.'),
  validate,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Post');
    const post = await Post.findById(req.params.id);
    if (!post) throw notFound('Post');
    if (req.valid.decision === 'publish') {
      post.status = 'published';
      post.publishedAt = post.publishedAt || new Date();
      await notify(post.author, 'Your post is live', post.title, `/blog/${post.slug}`);
    } else {
      post.status = 'rejected';
      await notify(post.author, 'Your post needs changes', post.title, '/studio/posts');
    }
    await post.save();
    res.json({ success: true, data: post });
  }),
);

router.delete(
  '/:id',
  protect,
  allow('trainer', 'admin'),
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Post');
    const post = await Post.findById(req.params.id);
    if (!post || !canEdit(req.user, post)) throw notFound('Post');
    keepPublic(req, post);
    await post.deleteOne();
    res.json({ success: true });
  }),
);

router.post(
  '/:id/like',
  protect,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Post');
    const post = await Post.findOne({ _id: req.params.id, status: 'published' });
    if (!post) throw notFound('Post');
    const liked = post.likes.some((id) => String(id) === String(req.user._id));
    if (liked) post.likes.pull(req.user._id);
    else post.likes.addToSet(req.user._id);
    await post.save();
    res.json({ success: true, data: { liked: !liked, likeCount: post.likes.length } });
  }),
);

router.post(
  '/:id/comments',
  protect,
  body('body').isString().trim().isLength({ min: 2, max: 1000 }).withMessage('Write 2 to 1000 characters.'),
  validate,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Post');
    const post = await Post.findOne({ _id: req.params.id, status: 'published' });
    if (!post) throw notFound('Post');
    if (post.comments.length >= 500) throw badRequest('This post has reached its comment limit.');
    post.comments.push({ user: req.user._id, body: req.valid.body });
    await post.save();
    if (String(post.author) !== String(req.user._id)) await notify(post.author, 'New comment', `${req.user.name} on "${post.title}"`, `/blog/${post.slug}`);
    const fresh = await Post.findById(post._id).populate('comments.user', 'name avatar').select('comments');
    res.status(201).json({ success: true, data: fresh.comments });
  }),
);

router.delete(
  '/:id/comments/:commentId',
  protect,
  handle(async (req, res) => {
    if (!isId(req.params.id)) throw notFound('Post');
    const post = await Post.findById(req.params.id);
    const comment = post?.comments.id(req.params.commentId);
    if (!comment) throw notFound('Comment');
    const allowed = req.user.role === 'admin' || String(comment.user) === String(req.user._id) || String(post.author) === String(req.user._id);
    if (!allowed) throw forbidden();
    comment.deleteOne();
    await post.save();
    res.json({ success: true });
  }),
);

module.exports = router;
