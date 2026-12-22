# ── 前端构建阶段 ──────────────────────────────────────────
FROM node:22-alpine AS web-build
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@10.33.0 --activate
COPY web/package.json web/pnpm-lock.yaml ./web/
RUN pnpm --dir web install --frozen-lockfile
COPY web ./web
COPY server/web/public/og.png ./server/web/public/og.png
RUN pnpm --dir web typecheck && pnpm --dir web build

# ── Go 构建阶段 ───────────────────────────────────────────
FROM golang:1.26.5-alpine AS build
WORKDIR /src
COPY server/go.mod ./
# 纯标准库，无需 go.sum / go mod download
COPY server/ ./
COPY --from=web-build /repo/server/web/public ./web/public
COPY --from=web-build /repo/server/web/admin ./web/admin
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /deployer .

# ── 运行阶段 ──────────────────────────────────────────────
FROM scratch
COPY --from=build /deployer /deployer
# 以非 root（uid=gid=1001，与宿主 dengshu 对齐）运行；
# 因此监听非特权端口 8080，数据卷文件归宿主用户所有。
USER 1001:1001
EXPOSE 8080
ENV HEALTHCHECK_URL=http://127.0.0.1:8080/healthz
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["/deployer", "healthcheck"]
ENTRYPOINT ["/deployer"]
