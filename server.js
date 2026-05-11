#!/usr/bin/env node
/**
 * ix-thumbs — Static thumbnail CDN for blog automation.
 *
 * Endpoints:
 *   GET  /thumbs/<filename>   — 정적 파일 (public, 1y immutable cache)
 *   POST /upload              — 멀티파트 업로드 (X-API-Key 헤더 필요)
 *   GET  /                    — health
 *
 * Persistent storage: uploads in ./uploads (dashboard CWD 안)
 */

'use strict';

const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const PORT = parseInt(process.env.PORT || '3000', 10);
const API_KEY = process.env.API_KEY;
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, 'uploads');

if (!API_KEY) {
  console.error('❌ API_KEY env var required. Set it via dashboard.');
  process.exit(1);
}

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const app = express();

// 정적 서빙: /thumbs/<filename>
app.use(
  '/thumbs',
  express.static(UPLOAD_DIR, {
    maxAge: '365d',
    immutable: true,
    setHeaders: (res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    },
  })
);

// 업로드 (X-API-Key 검증)
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = (path.extname(file.originalname) || '.png').toLowerCase();
    // slug는 X-Slug 헤더 또는 query string으로 받음
    const slug =
      req.headers['x-slug'] ||
      (req.query && req.query.slug) ||
      crypto.randomBytes(6).toString('hex');
    const safeSlug = String(slug).toLowerCase().replace(/[^a-z0-9\-_]/g, '-').slice(0, 80);
    const filename = `${safeSlug}-${Date.now()}${ext}`;
    cb(null, filename);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB 최대
  fileFilter: (_req, file, cb) => {
    if (!/^image\/(png|jpe?g|webp|gif)$/i.test(file.mimetype)) {
      return cb(new Error('only image files allowed'));
    }
    cb(null, true);
  },
});

app.post(
  '/upload',
  (req, res, next) => {
    if (req.headers['x-api-key'] !== API_KEY) {
      return res.status(401).json({ error: 'invalid or missing X-API-Key' });
    }
    next();
  },
  upload.single('file'),
  (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'no file uploaded (field name must be "file")' });
    const host = req.get('host');
    const proto = req.get('x-forwarded-proto') || req.protocol;
    const url = `${proto}://${host}/thumbs/${req.file.filename}`;
    res.json({
      ok: true,
      filename: req.file.filename,
      url,
      size: req.file.size,
    });
  }
);

// 헬스 + 카운트
app.get('/', (_req, res) => {
  let count = 0;
  try {
    count = fs.readdirSync(UPLOAD_DIR).filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f)).length;
  } catch (_e) {}
  res.json({
    service: 'ix-thumbs',
    status: 'ok',
    thumbnailCount: count,
    uptime: Math.floor(process.uptime()),
  });
});

// 에러 핸들러
app.use((err, _req, res, _next) => {
  console.error('error:', err.message);
  res.status(500).json({ error: err.message });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ ix-thumbs listening on 0.0.0.0:${PORT}`);
  console.log(`   UPLOAD_DIR=${UPLOAD_DIR}`);
});
