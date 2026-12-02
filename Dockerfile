# ── Stage 1: build the frontend ──────────────────────────────
FROM node:20-alpine AS frontend-build

WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci

COPY frontend ./
# Same-origin deploy (this Dockerfile serves both API and frontend from one
# process) — /api works as a relative path. Override at build time
# (--build-arg VITE_API_BASE_URL=https://...) for a split deployment.
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# ── Stage 2: backend + built frontend ────────────────────────
FROM node:20-alpine

WORKDIR /app

COPY backend/package*.json ./backend/
WORKDIR /app/backend
RUN npm ci --omit=dev

WORKDIR /app
COPY backend ./backend
# Company stamp used on letters (referenced as ../../assets from backend/routes)
COPY assets ./assets
COPY --from=frontend-build /app/frontend/dist ./frontend/dist

ENV NODE_ENV=production
ENV PORT=3001

EXPOSE 3001

CMD ["node", "backend/server.js"]
