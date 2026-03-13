# OpenClaw Platform

Multi-tenant SaaS control plane for deploying and managing OpenClaw AI agent clusters on Azure AKS.

## Architecture

```
openclaw-platform/
├── apps/
│   ├── admin-portal/          # Next.js 14 admin dashboard (port 3000)
│   └── api/                   # Fastify REST API server (port 3001)
├── packages/
│   └── db/                    # Prisma schema + generated client (SQLite)
├── terraform/                 # Terraform modules for AKS provisioning
├── turbo.json                 # Turborepo pipeline config
└── pnpm-workspace.yaml        # pnpm workspace definition
```

### apps/api (Fastify)

REST API that manages tenants, provisions AKS clusters via Terraform, and streams deployment logs over SSE.

**Endpoints:**

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/tenants` | Create tenant + enqueue provisioning |
| `GET` | `/api/tenants` | List all tenants |
| `GET` | `/api/tenants/:id` | Tenant detail + cluster status |
| `DELETE` | `/api/tenants/:id` | Destroy tenant cluster |
| `GET` | `/api/tenants/:id/logs` | SSE stream of Terraform output |
| `PATCH` | `/api/tenants/:id/config` | Update model config / integrations |
| `GET` | `/api/health` | Health check |

### apps/admin-portal (Next.js 14)

Admin dashboard with:

- **Dashboard** - Overview stats (total tenants, running clusters, failed deployments)
- **Tenant list** - All tenants with status badges
- **Create tenant** - Form with region selection and auto-slug generation
- **Tenant detail** - Cluster info, model config editor, integration setup (Feishu/Slack/Telegram), live deployment log viewer, destroy cluster

### packages/db (Prisma)

Shared database package with `Tenant` and `DeploymentLog` models. Uses SQLite for local development.

## Tech Stack

- **Monorepo**: pnpm workspaces + Turborepo
- **API**: Fastify 4, Zod validation, SSE streaming
- **Frontend**: Next.js 14 (App Router), React Query, Tailwind CSS, shadcn/ui components, lucide-react icons
- **Database**: Prisma 5 + SQLite (swap to PostgreSQL for production)
- **IaC**: Terraform (child process execution per tenant)

## Getting Started

### Prerequisites

- Node.js >= 20
- pnpm >= 9

### Setup

```bash
# Install dependencies
pnpm install

# Generate Prisma client
pnpm db:generate

# Create SQLite database and push schema
pnpm db:migrate

# Start both apps in development mode
pnpm dev
```

The admin portal runs at **http://localhost:3000** and the API at **http://localhost:3001**.

### Environment Variables

**apps/api/.env:**
```
PORT=3001
HOST=0.0.0.0
DATABASE_URL="file:../../packages/db/dev.db"
TERRAFORM_DIR=../../terraform
TERRAFORM_STATES_DIR=./terraform-states
```

**apps/admin-portal/.env:**
```
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### Other Commands

```bash
pnpm build          # Build all apps
pnpm db:studio      # Open Prisma Studio
pnpm db:push        # Push schema changes to DB
```

## How Provisioning Works

1. Admin creates a tenant via the dashboard
2. API creates the tenant record in the database with status `pending`
3. API spawns a Terraform process (`init` then `apply`) with tenant-specific variables
4. Each tenant gets its own state file in `./terraform-states/<tenantId>/`
5. Terraform stdout/stderr is streamed line-by-line to:
   - SSE clients connected to `/api/tenants/:id/logs`
   - `DeploymentLog` table in the database
6. On completion, tenant status updates to `running` (or `failed`)

## TODO

- [ ] Authentication (OAuth2 / Azure AD)
- [ ] Token usage tracking and billing
- [ ] Helm upgrade trigger on config changes
- [ ] Production PostgreSQL support
- [ ] CI/CD pipeline
- [ ] Rate limiting and request validation
