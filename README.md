# ix-thumbs

Static thumbnail CDN for blog automation. Tiny Express server that:

- Serves uploaded PNG/JPEG/WebP/GIF under `/thumbs/<filename>` with 1-year immutable cache
- Accepts uploads at `POST /upload` (multipart, `X-API-Key` header required)

## Deployment (infra.ix-works.xyz)

1. dashboard New app
2. Repo URL: this repo
3. Runtime: Node.js (auto-detect)
4. Build command: (empty)
5. Start command: `{{NPM}} start`
6. Env vars:
   - `API_KEY` = (generate a long random string, e.g. `openssl rand -hex 32`)
7. Deploy

Hostname will be `<namespace>-ix-thumbs.ix-works.xyz` (or similar).

## Upload usage

```bash
curl -X POST "https://<host>/upload?slug=hyperframes-v2" \
  -H "X-API-Key: <key>" \
  -F "file=@thumbnail.png"
```

Response:
```json
{
  "ok": true,
  "filename": "hyperframes-v2-1715459712345.png",
  "url": "https://<host>/thumbs/hyperframes-v2-1715459712345.png",
  "size": 47192
}
```

## Notes

- `uploads/` is gitignored — files live on the server's persistent disk.
- 5MB upload limit (image files only).
- No delete endpoint by design (immutable cache assumes no overwrites).
