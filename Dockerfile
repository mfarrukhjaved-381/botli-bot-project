FROM node:22-alpine

WORKDIR /app

# Install curl for health checks + CA bundle
RUN apk add --no-cache curl ca-certificates && update-ca-certificates \
 && curl -fsSL https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem \
      -o /etc/ssl/rds-bundle.pem


ENV SSL_CERT_FILE=/etc/ssl/cert.pem
ENV NODE_EXTRA_CA_CERTS=/etc/ssl/rds-bundle.pem
# libpq-compatible envs (some tools honor these)
ENV PGSSLROOTCERT=/etc/ssl/rds-bundle.pem

# Copy package files
COPY package*.json ./

# Install all dependencies (including dev dependencies needed for runtime)
RUN npm ci

# Copy source code
COPY . .

# Build the application
RUN npm run build

# Don't remove dev dependencies as some are needed for runtime (vite, tsx, etc.)
# RUN npm ci --only=production && npm cache clean --force

# Set production environment
ENV NODE_ENV=production
ENV PORT=3000

# Health check endpoint
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

EXPOSE 3000

# Use tsx to run the TypeScript directly instead of compiled JS
CMD ["npx", "tsx", "server/index.ts"]