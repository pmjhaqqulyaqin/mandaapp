FROM node:20-alpine
WORKDIR /app

# Install system dependencies: git, docker-cli, and Chromium for Puppeteer PDF generation
# Includes mirror + HTTP fallback (with RSA signature verification intact) if dl-cdn HTTPS hits TLS timeouts
RUN set -eu; \
    VER=$(cut -d. -f1,2 /etc/alpine-release); \
    ARCH=$(apk --print-arch); \
    OK=0; \
    for MIRROR in \
      "https://dl-cdn.alpinelinux.org/alpine" \
      "https://mirrors.edge.kernel.org/alpine" \
      "https://mirror.aarnet.edu.au/pub/linux/distributions/alpine" \
      "https://ftp.halifax.rwth-aachen.de/alpine" \
      "http://dl-cdn.alpinelinux.org/alpine" \
      "http://mirrors.edge.kernel.org/alpine"; do \
      echo "Trying Alpine mirror: $MIRROR (v$VER / $ARCH)..."; \
      if timeout 12 wget -q -T 10 -O /dev/null "$MIRROR/v$VER/main/$ARCH/APKINDEX.tar.gz" \
        && timeout 12 wget -q -T 10 -O /dev/null "$MIRROR/v$VER/community/$ARCH/APKINDEX.tar.gz"; then \
        printf '%s\n%s\n' "$MIRROR/v$VER/main" "$MIRROR/v$VER/community" > /etc/apk/repositories; \
        if timeout 30 apk update && apk add --no-cache \
          git docker-cli docker-cli-compose \
          chromium \
          nss \
          freetype \
          harfbuzz \
          ca-certificates \
          ttf-freefont \
          font-noto \
          font-noto-cjk; then \
          OK=1; \
          break; \
        fi; \
      fi; \
    done; \
    rm -rf /var/cache/apk/*; \
    [ "$OK" -eq 1 ]

# Tell Puppeteer to use system Chromium instead of downloading its own
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

# 1. Copy root package files
COPY package*.json ./

# 2. Copy workspace package files
COPY packages/ui/package.json ./packages/ui/
COPY apps/api/package.json ./apps/api/

# 3. Install ALL dependencies (monorepo)
RUN npm install

# 4. Copy source code (respects .dockerignore)
COPY packages/ui ./packages/ui
COPY apps/api ./apps/api

# 5. Build the api
RUN npm run build -w @mandaapp/api

ENV NODE_ENV=production
EXPOSE 3001

# The path to the built entry point
CMD ["node", "apps/api/dist/index.js"]
