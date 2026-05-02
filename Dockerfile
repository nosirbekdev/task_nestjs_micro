FROM node:20-alpine AS base
WORKDIR /app
COPY package*.json ./
COPY nest-cli.json ./
COPY tsconfig.json ./
COPY tsconfig.build.json ./
RUN npm ci

FROM base AS builder
ARG APP_NAME
COPY apps ./apps
COPY libs ./libs
RUN npx nest build ${APP_NAME}

FROM node:20-alpine AS production
WORKDIR /app
COPY --from=base /app/package*.json ./
RUN npm ci --omit=dev
COPY --from=builder /app/dist ./dist
ARG APP_NAME
ENV APP_NAME=${APP_NAME}
CMD ["sh", "-c", "node dist/apps/$APP_NAME/apps/$APP_NAME/src/main.js"]
