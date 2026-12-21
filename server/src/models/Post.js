const mongoose = require('mongoose');

const CATEGORIES = ['training', 'nutrition', 'recovery', 'mindset', 'news'];

/** A blog post by a trainer or admin. Trainers' posts wait for an admin before they are public. */
const postSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true },
    excerpt: { type: String, required: true, trim: true, maxlength: 300 },
    // Plain paragraphs separated by blank lines; the site shows them as text, never as HTML.
    body: { type: String, required: true, trim: true, minlength: 100, maxlength: 20000 },
    category: { type: String, enum: CATEGORIES, required: true },
    tags: [{ type: String, trim: true, lowercase: true, maxlength: 30 }],
    cover: { type: mongoose.Schema.Types.ObjectId, ref: 'Image' },
    status: { type: String, enum: ['draft', 'pending', 'published', 'rejected'], default: 'draft' },
    publishedAt: Date,
    readMinutes: { type: Number, default: 1 },
    views: { type: Number, default: 0 },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    comments: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        body: { type: String, required: true, trim: true, maxlength: 1000 },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true },
);

postSchema.pre('validate', function readTime() {
  if (this.body) this.readMinutes = Math.max(1, Math.round(this.body.split(/\s+/).length / 200));
});

postSchema.index({ status: 1, publishedAt: -1 });
postSchema.index({ author: 1, createdAt: -1 });

const Post = mongoose.model('Post', postSchema);
Post.CATEGORIES = CATEGORIES;
module.exports = Post;
