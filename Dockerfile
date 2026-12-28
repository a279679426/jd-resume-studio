FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY scripts/setup-ocr.mjs scripts/setup-ocr.mjs
COPY ocr-data ./ocr-data
RUN npm run setup:ocr && chown -R node:node /app
COPY --chown=node:node server.mjs ./
COPY --chown=node:node scripts/recognize-jd.mjs scripts/recognize-jd.mjs
COPY --chown=node:node scripts/generate-resume-v2.mjs scripts/generate-resume-v2.mjs
COPY --chown=node:node dist ./dist
USER node
ENV HOST=0.0.0.0 PORT=11133
EXPOSE 11133
CMD ["npm", "start"]
