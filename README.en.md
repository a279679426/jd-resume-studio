# JD Resume Studio

[简体中文](README.md) · **English** · [Project details](https://a279679426.github.io/en/jd-resume-studio.html)

## How can I use OCR on a job posting to tailor a one-page resume?

Tailor a one-page résumé to a job description. The server separates screenshot recognition, experience selection, page layout and Word export.

```mermaid
flowchart LR
  A["Job screenshot"] --> B["OCR"] --> C["Matching experience"] --> D["One-page layout"] --> E["Word document"]
```

## Check the scripts

The server imports `dist/resume-model.js` at startup. That module and the built frontend are missing from this checkout. Use Node.js 24 for a syntax check.

```sh
node --check server.mjs
node --check scripts/recognize-jd.mjs
node --check scripts/generate-resume-v2.mjs
```

Trace a fictional job requirement through the handlers for `/api/parse-jd`, `/api/generate` and `/api/export-word` to see which fields reach the document exporter.

## Usage notes

Restore the matching `dist/` bundle before following the deployment guide. Configure `.env.local` and curl, then run `npm ci`, `npm run setup:ocr` and `npm start`. Syntax checks skip module resolution.

## Files and resources

[server.mjs](server.mjs) · [scripts/recognize-jd.mjs](scripts/recognize-jd.mjs) · [scripts/generate-resume-v2.mjs](scripts/generate-resume-v2.mjs) · [DEPLOY.md](DEPLOY.md)
