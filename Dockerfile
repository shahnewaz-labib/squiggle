FROM oven/bun:1-alpine
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY . .
ENV PORT=8790 HOST=0.0.0.0
# rooms saved across restarts (persist.ts); a named volume in compose keeps it between containers
RUN mkdir -p /app/data && chown bun:bun /app/data
USER bun
EXPOSE 8790
CMD ["bun", "server.ts"]
