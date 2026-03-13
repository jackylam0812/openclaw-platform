# ---- Builder ----
FROM node:20-alpine AS builder

RUN corepack enable && corepack prepare pnpm@10.32.1 --activate

WORKDIR /app

# Copy workspace config
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.json turbo.json ./
COPY packages/db/package.json packages/db/
COPY apps/api/package.json apps/api/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source
COPY packages/db/ packages/db/
COPY apps/api/ apps/api/

# Generate prisma client
RUN pnpm --filter @openclaw/db generate

# Build API
RUN pnpm --filter @openclaw/api build

# ---- Runner ----
FROM node:20-alpine AS runner

# Install terraform CLI
RUN apk add --no-cache curl unzip && \
    curl -fsSL https://releases.hashicorp.com/terraform/1.7.5/terraform_1.7.5_linux_amd64.zip -o /tmp/terraform.zip && \
    unzip /tmp/terraform.zip -d /usr/local/bin/ && \
    rm /tmp/terraform.zip && \
    terraform version

# Install azure-cli
RUN apk add --no-cache py3-pip python3 gcc musl-dev python3-dev libffi-dev && \
    pip3 install --break-system-packages azure-cli && \
    apk del gcc musl-dev python3-dev libffi-dev && \
    az version

RUN corepack enable && corepack prepare pnpm@10.32.1 --activate

WORKDIR /app

# Copy workspace config for production install
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.json ./
COPY packages/db/package.json packages/db/
COPY apps/api/package.json apps/api/

# Install production dependencies only
RUN pnpm install --frozen-lockfile --prod

# Copy prisma schema and generate client
COPY packages/db/prisma/ packages/db/prisma/
COPY packages/db/src/ packages/db/src/
RUN pnpm --filter @openclaw/db generate

# Copy built API
COPY --from=builder /app/apps/api/dist/ apps/api/dist/

# Copy terraform modules
COPY terraform/ terraform/

ENV PORT=3001
ENV HOST=0.0.0.0
ENV TERRAFORM_DIR=/app/terraform
ENV TERRAFORM_STATES_DIR=/app/terraform-states

EXPOSE 3001

# Run prisma migrate deploy on startup, then start the app
CMD ["sh", "-c", "cd packages/db && npx prisma migrate deploy && cd /app && node apps/api/dist/index.js"]
