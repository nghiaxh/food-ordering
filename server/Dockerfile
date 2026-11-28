# cai toan bo deps, cache + retry khi mang yeu
FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,id=npm,target=/root/.npm \
    npm ci --no-audit --no-fund --fetch-retries=5 --fetch-retry-mintimeout=10000 --fetch-retry-maxtimeout=120000

# dev: node --watch, khong build
FROM deps AS dev
COPY . .
ENV NODE_ENV=development
EXPOSE 8080
# migrate + seed truoc khi chay
CMD ["sh", "-c", "npm run db:migrate && npm run db:seed && npm run dev"]

# prod: chi runtime deps + src JS
FROM node:26-alpine AS prod
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN --mount=type=cache,id=npm,target=/root/.npm \
    npm ci --omit=dev --ignore-scripts --no-audit --no-fund --fetch-retries=5 --fetch-retry-mintimeout=10000 --fetch-retry-maxtimeout=120000
COPY src ./src
# giu file migration de db:migrate chay khi khoi dong
COPY drizzle ./drizzle
COPY drizzle.config.js ./
EXPOSE 8080
CMD ["sh", "-c", "npm run db:migrate && npm run db:seed && node src/server.js"]
