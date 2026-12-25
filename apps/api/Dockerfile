# Build from the repo root: docker build -f apps/api/Dockerfile -t api .
FROM oven/bun:1-slim
WORKDIR /repo

COPY package.json bun.lock bunfig.toml ./
COPY apps/api/package.json apps/api/
COPY apps/app/package.json apps/app/
COPY apps/laptop/package.json apps/laptop/
COPY apps/pairer/package.json apps/pairer/
COPY apps/web/package.json apps/web/
COPY packages/typescript-config/package.json packages/typescript-config/
RUN bun install --frozen-lockfile --production --ignore-scripts --filter=@playcosi/api

COPY apps/api apps/api

USER bun
WORKDIR /repo/apps/api
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD ["bun", "-e", "process.exit((await fetch(`http://localhost:${process.env.PORT}/health`)).ok ? 0 : 1)"]
CMD ["sh", "-c", "bun src/migrate.ts && exec bun src/index.ts"]
