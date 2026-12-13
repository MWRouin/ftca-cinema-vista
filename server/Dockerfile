# Build from the repo root (the server bundles shared files from src/):
#   docker build -f server/Dockerfile -t ftca-hlif-api .

FROM node:24-trixie-slim AS build
# The official Node binary (glibc) ships with debug symbols (18 MB) that nothing
# here uses; the runtime stage copies the stripped binary.
RUN apt-get update \
    && apt-get install -y --no-install-recommends binutils \
    && strip /usr/local/bin/node \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /repo
COPY package.json package-lock.json ./
COPY server/package.json server/
RUN --mount=type=cache,target=/root/.npm \
    npm ci --workspace server --include-workspace-root=false --ignore-scripts
# The message rules shared with the contact form.
COPY src/lib/contact-message.ts src/lib/
COPY src/i18n/config.ts src/i18n/
COPY server/ server/
RUN npm run build --workspace server

# Runtime: Debian's glibc and libstdc++ with no shell or package manager, the
# Node binary, the single-file bundle and the migrations.
FROM gcr.io/distroless/cc-debian13:nonroot
COPY --from=build /usr/local/bin/node /usr/local/bin/
ENV NODE_ENV=production NO_COLOR=1
WORKDIR /app
COPY --from=build /repo/server/dist ./dist
COPY --from=build /repo/server/drizzle ./drizzle
EXPOSE 8000
# No wget or shell here: Node itself does the request.
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT || 8000}/health`).then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/server.mjs"]
