# --- Build stage: compile TS, bundle CSS, copy protos/static assets into dist/ ---
FROM node:22-alpine AS builder

# Henceforth, all commands will prefix the image side folder with /app
WORKDIR /app

# Copy from CWD to /app
COPY package*.json ./
RUN npm ci

# Copy from CWD to /app
COPY . .

RUN npm test

RUN npm run build

# --- Runtime stage: only the compiled dist/ output + production deps ---
FROM node:22-alpine

WORKDIR /app

ENV PORT=4000 \
    HOST=0.0.0.0 \
    WORKDIR=/app/dist/workdir \
    BINARY_PATH=/app/bin

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=builder /app/dist ./dist

# Expose the container port to the host machine
EXPOSE 4000

CMD ["npm", "run", "start:server"]
