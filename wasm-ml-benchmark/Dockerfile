# Keep the Node.js version identical to the host (the runner passes it in).
ARG NODE_VERSION=22
FROM node:${NODE_VERSION}-bookworm-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

# TypeScript is compiled on the host ("npm run build") before the image build.
COPY dist ./dist

# Models and pre-processed datasets are mounted read-only at run time:
#   -v ./models:/app/models:ro -v ./datasets:/app/datasets:ro
ENTRYPOINT ["node", "dist/src/benchmark.js"]
