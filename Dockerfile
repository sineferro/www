FROM node:26-trixie-slim@sha256:a74d637856659a6f5bb7e8e815a0c9c0be1901711ae0d0279c1e8a53e8d0c27e AS deps
ENV ASTRO_TELEMETRY_DISABLED=1
WORKDIR /site
COPY package.json package-lock.json ./
RUN npm ci
# Keeps the projects' docs in a layer of their own, so that only a new pin fetches them again.
COPY lib ./lib
COPY projects ./projects
COPY releases ./releases
COPY scripts ./scripts
# The token for the flame graphs is a build secret, so that it is in no layer. Without one they say so.
RUN --mount=type=secret,id=github_token GITHUB_TOKEN="$(cat /run/secrets/github_token 2>/dev/null)" npm run sync

FROM deps AS dev
COPY . .
ENTRYPOINT ["npm", "run", "dev", "--"]

FROM deps AS build
ARG SITE
ARG CF_ANALYTICS
ARG SENTRY_DSN
COPY . .
RUN npm test && npm run check
RUN --mount=type=secret,id=github_token GITHUB_TOKEN="$(cat /run/secrets/github_token 2>/dev/null)" npm run build

FROM scratch AS dist
COPY --from=build /site/dist /

FROM build AS serve
ENTRYPOINT ["npm", "run", "preview", "--"]
