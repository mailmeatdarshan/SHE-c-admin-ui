# syntax=docker/dockerfile:1

ARG NODE_VERSION=22

FROM node:${NODE_VERSION}-alpine AS builder

WORKDIR /home/node/app

ARG VITE_BACKEND_API_URL=http://localhost:8000
ARG VITE_SOCKET_SERVICE_URL=http://localhost:5004
ENV VITE_BACKEND_API_URL=${VITE_BACKEND_API_URL}
ENV VITE_SOCKET_SERVICE_URL=${VITE_SOCKET_SERVICE_URL}

RUN --mount=type=bind,source=package.json,target=package.json \
    --mount=type=bind,source=package-lock.json,target=package-lock.json \
    --mount=type=cache,target=/root/.npm \
    npm ci

COPY . .

RUN npm run build

FROM nginx:1.27-alpine AS runner

COPY docker/prod/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /home/node/app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
