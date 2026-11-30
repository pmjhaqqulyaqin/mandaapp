# Build stage
FROM node:20-alpine AS builder
WORKDIR /app

# Copy root package files
COPY package*.json ./
# Copy workspace packages
COPY packages/ui ./packages/ui
COPY apps/web-public ./apps/web-public

# Install dependencies
RUN npm install

# Build the public website
RUN npm run build -w @mandaapp/web-public

# Stage 2: Serve with Nginx
FROM nginx:stable-alpine
COPY --from=builder /app/apps/web-public/dist /usr/share/nginx/html
COPY apps/web-public/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
