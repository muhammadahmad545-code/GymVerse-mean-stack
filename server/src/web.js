/**
 * Serves the built website from the same address as the API, so one host runs the whole gym.
 * Used on a live server only; on your own machine `npm start` in client/ serves the website.
 */
const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');

const BUILT = path.join(__dirname, '../../client/dist/gymverse-frontend/browser');

/** What the pages may load: themselves, Google Fonts, YouTube videos and the OpenStreetMap map. */
const pageSecurity = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      scriptSrcAttr: ["'none'"],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'"],
      frameSrc: ["'self'", 'https://www.youtube-nocookie.com', 'https://www.openstreetmap.org'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'self'"],
    },
  },
  // YouTube refuses to play a video when it is not told which site is asking.
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
});

/** Files whose name changes whenever their content does can be kept by the browser for good. */
const HASHED = /-[A-Z0-9]{8}\.(js|css)$/;

function serveSite(app, dir = BUILT) {
  const page = path.join(dir, 'index.html');
  if (!fs.existsSync(page)) return false;
  const site = express.Router();
  site.use(pageSecurity);
  site.use(
    express.static(dir, {
      index: false,
      redirect: false,
      setHeaders(res, file) {
        res.set('Cache-Control', HASHED.test(file) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600');
      },
    }),
  );
  // Every other address is a page of the website. A missing file stays "not found".
  site.get('*', (req, res, next) => {
    if (path.extname(req.path)) return next();
    res.set('Cache-Control', 'no-cache');
    res.sendFile(page);
  });
  app.use((req, res, next) => (req.path === '/api' || req.path.startsWith('/api/') ? next() : site(req, res, next)));
  return true;
}

module.exports = { serveSite };
