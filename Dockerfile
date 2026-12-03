# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
WORKDIR /src
ARG ALMANAC_BASE=https://almanac.graa.dev/
ENV ALMANAC_BASE=${ALMANAC_BASE} ALMANAC_CNAME=0
COPY package.json ./
COPY scripts ./scripts
COPY src ./src
COPY history ./history
RUN node scripts/build.mjs

FROM nginxinc/nginx-unprivileged:alpine
ARG VERSION=dev
LABEL org.opencontainers.image.title="The Server Almanac" \
      org.opencontainers.image.description="Windows Server 2019 → 2028 features, vNext preview log, Graveyard, API and feeds" \
      org.opencontainers.image.source="https://github.com/erikgraa/server-almanac" \
      org.opencontainers.image.url="https://almanac.graa.dev" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version="${VERSION}"
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/version.json >/dev/null || exit 1
