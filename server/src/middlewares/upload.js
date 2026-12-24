/**
 * Image uploads: kept in memory, checked by their first bytes (not just the file name),
 * then saved in the database by the images service.
 */
const multer = require('multer');
const env = require('../config/env');
const { badRequest } = require('../utils/http');

const imageUpload = multer({
  storage: multer.memoryStorage(),
  // One picture and no other form fields, so a request cannot fill the server's memory with text.
  limits: { fileSize: env.maxImageBytes, files: 1, fields: 0 },
});

/** Detects JPEG, PNG and WebP from the file's signature. */
function sniffImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.slice(0, 4).toString() === 'RIFF' && buffer.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

/** Accepts one image in the `image` field and checks it really is an image. */
const receive = imageUpload.single('image');
const singleImage = [
  (req, res, next) =>
    receive(req, res, (err) => {
      if (!err) return next();
      next(err instanceof multer.MulterError ? err : badRequest('That upload could not be read.'));
    }),
  (req, res, next) => {
    if (!req.file) return next(badRequest('Choose an image to upload.'));
    const type = sniffImageType(req.file.buffer);
    if (!type) return next(badRequest('Only JPEG, PNG and WebP images are accepted.'));
    req.file.detectedType = type;
    next();
  },
];

module.exports = { singleImage };
