FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY --chown=node:node backend ./backend
WORKDIR /app/backend

RUN DATABASE_URL=postgresql://build:build@localhost:5432/build \
  npx prisma generate --schema prisma/schema.prisma

ENV NODE_ENV=production
ENV PORT=4000
EXPOSE 4000

USER node
CMD ["sh", "-c", "npx prisma migrate deploy --schema prisma/schema.prisma && npx tsx prisma/seed.ts && npx tsx src/index.ts"]
