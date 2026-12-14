# Chat server image. Build from the repo root (the server imports @biblemates/shared):
#   docker build -f apps/server/Dockerfile -t biblemates-server .
#   docker run --env-file apps/server/.env -p 3000:3000 biblemates-server
FROM node:24-slim
ENV NODE_ENV=production
RUN npm install -g pnpm@12.6.0
WORKDIR /app

COPY .npmrc pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY apps/server/package.json apps/server/
COPY packages/shared/package.json packages/shared/
# tsx is a devDependency but runs the server (`pnpm start`), so install everything for these two packages.
RUN pnpm install --frozen-lockfile --prod=false --filter @biblemates/server...

COPY packages/shared packages/shared
COPY apps/server apps/server

# Hosts inject PORT; env.ts reads it (default 3000).
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
WORKDIR /app/apps/server
CMD ["pnpm", "start"]
