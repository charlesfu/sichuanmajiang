# 阶段 1: 编译前端与后端
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY packages/server/package.json packages/server/tsconfig.json ./packages/server/
COPY packages/client/package.json packages/client/tsconfig.json ./packages/client/

RUN npm install

COPY packages ./packages
RUN npm run build

# 阶段 2: 轻量生产运行镜像
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
ENV DATA_DIR=/app/.data

COPY package.json package-lock.json* ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/server/package.json ./packages/server/
RUN npm install --omit=dev --workspace=@scmj/server --include-workspace-root=false || npm install --omit=dev

COPY --from=builder /app/packages/server/dist ./packages/server/dist
COPY --from=builder /app/packages/client/dist ./packages/client/dist

RUN mkdir -p /app/.data
EXPOSE 3001

CMD ["node", "packages/server/dist/index.js"]
