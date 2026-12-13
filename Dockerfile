FROM node:22-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-bookworm AS whisper
RUN apt-get update && apt-get install -y --no-install-recommends cmake g++ make git ca-certificates && rm -rf /var/lib/apt/lists/*
RUN git clone --depth 1 --branch v1.7.6 https://github.com/ggml-org/whisper.cpp /w \
 && cd /w && cmake -B build -DBUILD_SHARED_LIBS=OFF -DGGML_NATIVE=OFF -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_SERVER=OFF -DCMAKE_BUILD_TYPE=Release \
 && cmake --build build -j4 --target whisper-cli \
 && cp build/bin/whisper-cli /usr/local/bin/whisper-cli && strip /usr/local/bin/whisper-cli
RUN mkdir -p /opt && cd /opt && curl -fsSL https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_linux_x86_64.tar.gz | tar xz

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends bash nano htop curl git procps openssl ca-certificates less python3 ffmpeg chromium fonts-noto fonts-noto-color-emoji tesseract-ocr tesseract-ocr-ron tesseract-ocr-eng poppler-utils unzip p7zip-full openssh-client \
 && rm -rf /var/lib/apt/lists/*
COPY --from=whisper /usr/local/bin/whisper-cli /usr/local/bin/whisper-cli
COPY --from=whisper /opt/piper /opt/piper
WORKDIR /app
RUN curl -fsSL -o /usr/local/bin/yt-dlp https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux && chmod 755 /usr/local/bin/yt-dlp
COPY --from=build /app/node_modules ./node_modules
COPY server.js browser.js extra.js webproxy.js ./
COPY mods ./mods
COPY public ./public
RUN mkdir -p public/vendor && cp node_modules/@xterm/xterm/lib/xterm.js node_modules/@xterm/xterm/css/xterm.css node_modules/@xterm/addon-fit/lib/addon-fit.js public/vendor/
ENV PORT=8443 ROOT=/data/home STATE=/state CHROME=/usr/bin/chromium
EXPOSE 8443
RUN mkdir -p /state /data/home && chown node:node /state /data/home
USER node
CMD ["node", "server.js"]
