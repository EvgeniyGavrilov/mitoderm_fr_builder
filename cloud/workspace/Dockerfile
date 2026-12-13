FROM golang:1.26.3-bookworm AS golang
FROM node:24.6.0-bookworm-slim
COPY --from=golang /usr/local/go /usr/local/go
ENV PATH="/usr/local/go/bin:${PATH}" \
    CHROME_BIN=/usr/bin/chromium \
    MITODERM_WORKSPACE_CLOUD=1 \
    MITODERM_CODEX_DEVICE_LOGIN=1
RUN apt-get update && apt-get install -y --no-install-recommends git make python3 chromium ffmpeg ca-certificates curl procps openssh-client \
    && rm -rf /var/lib/apt/lists/*
USER node
WORKDIR /workspace/mitoderm_fr_sr
EXPOSE 8088
CMD ["bash", "/workspace/cloud/workspace/start.sh"]
