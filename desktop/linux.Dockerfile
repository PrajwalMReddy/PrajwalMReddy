# Builds the Linux packages of the desktop app (npm run desktop:build -- --linux).
# An older Ubuntu on purpose: programs built here also run on newer systems.
FROM ubuntu:22.04
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential ca-certificates cmake curl file libayatana-appindicator3-dev librsvg2-dev \
        libwebkit2gtk-4.1-dev libxdo-dev pkg-config rpm xdg-utils \
    && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL https://sh.rustup.rs | sh -s -- -y --profile minimal
ENV PATH=/root/.cargo/bin:$PATH
RUN curl -fsSL https://github.com/tauri-apps/tauri/releases/download/tauri-cli-v2.13.1/cargo-tauri-x86_64-unknown-linux-gnu.tgz \
    | tar xz -C /root/.cargo/bin
WORKDIR /app
