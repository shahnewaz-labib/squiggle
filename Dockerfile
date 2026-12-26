FROM oven/bun:1-alpine
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY . .
ENV PORT=8790 HOST=0.0.0.0
USER bun
EXPOSE 8790
CMD ["bun", "server.ts"]
