# Build stage
FROM node:20-alpine AS builder
WORKDIR /app

# Copy root package files
COPY package*.json ./
# Copy workspace packages
COPY packages/ui ./packages/ui
COPY apps/web ./apps/web

# Install dependencies
RUN npm install

# Build-time URL defaults for MANDAAP app (overridable via docker-compose build args)
ARG VITE_API_URL=https://app.mandualotim.sch.id/api
ARG VITE_WEBSITE_URL=https://mandualotim.sch.id
ARG VITE_APP_URL=https://app.mandualotim.sch.id
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_WEBSITE_URL=${VITE_WEBSITE_URL}
ENV VITE_APP_URL=${VITE_APP_URL}

# Build the web app
RUN npm run build -w @mandaapp/web

# Stage 2: Serve with Nginx for single-page app (SPA)
FROM nginx:stable-alpine
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
