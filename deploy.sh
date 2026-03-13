#!/usr/bin/env bash
set -euo pipefail

#
# OpenClaw Platform - Azure Container Apps Deployment Script
#
# Deploys the entire platform (API + Admin Portal) to Azure Container Apps
# with PostgreSQL Flexible Server and Azure Container Registry.
#

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log()   { echo -e "${GREEN}[+]${NC} $1"; }
warn()  { echo -e "${YELLOW}[!]${NC} $1"; }
error() { echo -e "${RED}[x]${NC} $1"; }
info()  { echo -e "${BLUE}[i]${NC} $1"; }

# ─────────────────────────────────────────────
# Prerequisites check
# ─────────────────────────────────────────────
check_prerequisites() {
  log "Checking prerequisites..."

  if ! command -v az &>/dev/null; then
    error "Azure CLI (az) is not installed. Install from https://aka.ms/installazurecli"
    exit 1
  fi

  if ! command -v docker &>/dev/null; then
    error "Docker is not installed. Install from https://docs.docker.com/get-docker/"
    exit 1
  fi

  log "Prerequisites OK (az, docker)"
}

# ─────────────────────────────────────────────
# Azure login check
# ─────────────────────────────────────────────
check_az_login() {
  log "Checking Azure login status..."
  if ! az account show &>/dev/null; then
    warn "Not logged into Azure. Running 'az login'..."
    az login
  fi
  local account_name
  account_name=$(az account show --query name -o tsv)
  log "Logged in to Azure subscription: ${account_name}"
}

# ─────────────────────────────────────────────
# Collect variables
# ─────────────────────────────────────────────
collect_variables() {
  if [ -z "${PLATFORM_NAME:-}" ]; then
    read -rp "$(echo -e "${BLUE}[?]${NC} Platform name [openclaw-platform]: ")" PLATFORM_NAME
    PLATFORM_NAME=${PLATFORM_NAME:-openclaw-platform}
  fi

  if [ -z "${LOCATION:-}" ]; then
    read -rp "$(echo -e "${BLUE}[?]${NC} Azure region [eastus2]: ")" LOCATION
    LOCATION=${LOCATION:-eastus2}
  fi

  if [ -z "${SUBSCRIPTION_ID:-}" ]; then
    SUBSCRIPTION_ID=$(az account show --query id -o tsv)
  fi

  # Derived names
  RESOURCE_GROUP="${PLATFORM_NAME}-rg"
  ACR_NAME="$(echo "${PLATFORM_NAME}" | tr -d '-')acr"
  DB_NAME="${PLATFORM_NAME}-db"
  ENV_NAME="${PLATFORM_NAME}-env"
  DB_ADMIN_USER="openclawadmin"
  DB_ADMIN_PASSWORD=$(openssl rand -base64 24 | tr -d '/+=')
}

# ─────────────────────────────────────────────
# Show summary & confirm
# ─────────────────────────────────────────────
confirm_deployment() {
  echo ""
  echo -e "${BLUE}═══════════════════════════════════════════════════${NC}"
  echo -e "${BLUE}  OpenClaw Platform Deployment Summary${NC}"
  echo -e "${BLUE}═══════════════════════════════════════════════════${NC}"
  echo ""
  info "Platform Name:    ${PLATFORM_NAME}"
  info "Location:         ${LOCATION}"
  info "Subscription ID:  ${SUBSCRIPTION_ID}"
  info "Resource Group:   ${RESOURCE_GROUP}"
  info "ACR Name:         ${ACR_NAME}"
  info "Database Name:    ${DB_NAME}"
  info "Environment:      ${ENV_NAME}"
  echo ""

  read -rp "$(echo -e "${YELLOW}Proceed with deployment? (y/N): ${NC}")" confirm
  if [[ ! "$confirm" =~ ^[Yy]$ ]]; then
    warn "Deployment cancelled."
    exit 0
  fi
}

# ─────────────────────────────────────────────
# Create Resource Group
# ─────────────────────────────────────────────
create_resource_group() {
  log "Creating resource group: ${RESOURCE_GROUP}..."
  az group create \
    --name "${RESOURCE_GROUP}" \
    --location "${LOCATION}" \
    --output none
  log "Resource group created."
}

# ─────────────────────────────────────────────
# Create ACR
# ─────────────────────────────────────────────
create_acr() {
  log "Creating Azure Container Registry: ${ACR_NAME}..."
  az acr create \
    --resource-group "${RESOURCE_GROUP}" \
    --name "${ACR_NAME}" \
    --sku Basic \
    --admin-enabled true \
    --output none
  log "ACR created."

  log "Logging into ACR..."
  az acr login --name "${ACR_NAME}"

  ACR_LOGIN_SERVER=$(az acr show --name "${ACR_NAME}" --query loginServer -o tsv)
  log "ACR login server: ${ACR_LOGIN_SERVER}"
}

# ─────────────────────────────────────────────
# Build & Push Images
# ─────────────────────────────────────────────
build_and_push_images() {
  log "Building API image..."
  docker build -f apps/api/Dockerfile -t "${ACR_LOGIN_SERVER}/openclaw-api:latest" .

  log "Building Admin Portal image..."
  docker build -f apps/admin-portal/Dockerfile -t "${ACR_LOGIN_SERVER}/openclaw-portal:latest" .

  log "Pushing API image..."
  docker push "${ACR_LOGIN_SERVER}/openclaw-api:latest"

  log "Pushing Admin Portal image..."
  docker push "${ACR_LOGIN_SERVER}/openclaw-portal:latest"

  log "Images pushed to ACR."
}

# ─────────────────────────────────────────────
# Create PostgreSQL
# ─────────────────────────────────────────────
create_postgresql() {
  log "Creating PostgreSQL Flexible Server: ${DB_NAME}..."
  az postgres flexible-server create \
    --resource-group "${RESOURCE_GROUP}" \
    --name "${DB_NAME}" \
    --location "${LOCATION}" \
    --admin-user "${DB_ADMIN_USER}" \
    --admin-password "${DB_ADMIN_PASSWORD}" \
    --sku-name Standard_B1ms \
    --version 16 \
    --storage-size 32 \
    --yes \
    --output none
  log "PostgreSQL server created."

  # Allow Azure services to connect
  log "Configuring firewall to allow Azure services..."
  az postgres flexible-server firewall-rule create \
    --resource-group "${RESOURCE_GROUP}" \
    --name "${DB_NAME}" \
    --rule-name AllowAzureServices \
    --start-ip-address 0.0.0.0 \
    --end-ip-address 0.0.0.0 \
    --output none

  # Create the application database
  log "Creating application database..."
  az postgres flexible-server db create \
    --resource-group "${RESOURCE_GROUP}" \
    --server-name "${DB_NAME}" \
    --database-name openclaw \
    --output none

  DATABASE_URL="postgresql://${DB_ADMIN_USER}:${DB_ADMIN_PASSWORD}@${DB_NAME}.postgres.database.azure.com:5432/openclaw?sslmode=require"
  log "PostgreSQL ready."

  # Save secrets
  log "Saving secrets to .platform-secrets..."
  cat > .platform-secrets <<EOF
# OpenClaw Platform Secrets - Generated $(date -u +"%Y-%m-%dT%H:%M:%SZ")
# DO NOT COMMIT THIS FILE
DB_ADMIN_USER=${DB_ADMIN_USER}
DB_ADMIN_PASSWORD=${DB_ADMIN_PASSWORD}
DATABASE_URL=${DATABASE_URL}
RESOURCE_GROUP=${RESOURCE_GROUP}
ACR_NAME=${ACR_NAME}
PLATFORM_NAME=${PLATFORM_NAME}
EOF
  chmod 600 .platform-secrets
  log "Secrets saved to .platform-secrets"
}

# ─────────────────────────────────────────────
# Create Container Apps Environment
# ─────────────────────────────────────────────
create_container_env() {
  log "Creating Container Apps Environment: ${ENV_NAME}..."
  az containerapp env create \
    --resource-group "${RESOURCE_GROUP}" \
    --name "${ENV_NAME}" \
    --location "${LOCATION}" \
    --output none
  log "Container Apps Environment created."
}

# ─────────────────────────────────────────────
# Deploy API Container App
# ─────────────────────────────────────────────
deploy_api() {
  log "Deploying API container app: openclaw-api..."

  local acr_username acr_password
  acr_username=$(az acr credential show --name "${ACR_NAME}" --query username -o tsv)
  acr_password=$(az acr credential show --name "${ACR_NAME}" --query "passwords[0].value" -o tsv)

  az containerapp create \
    --name openclaw-api \
    --resource-group "${RESOURCE_GROUP}" \
    --environment "${ENV_NAME}" \
    --image "${ACR_LOGIN_SERVER}/openclaw-api:latest" \
    --registry-server "${ACR_LOGIN_SERVER}" \
    --registry-username "${acr_username}" \
    --registry-password "${acr_password}" \
    --env-vars \
      "DATABASE_URL=${DATABASE_URL}" \
      "PORT=3001" \
      "HOST=0.0.0.0" \
      "TERRAFORM_DIR=/app/terraform" \
      "TERRAFORM_STATES_DIR=/app/terraform-states" \
    --target-port 3001 \
    --ingress external \
    --min-replicas 1 \
    --max-replicas 3 \
    --cpu 2.0 \
    --memory 4.0Gi \
    --output none

  API_URL="https://$(az containerapp show --name openclaw-api --resource-group "${RESOURCE_GROUP}" --query properties.configuration.ingress.fqdn -o tsv)"
  log "API deployed at: ${API_URL}"

  # Assign system identity and grant Contributor role for AKS provisioning
  log "Assigning system identity to API container app..."
  az containerapp identity assign \
    --name openclaw-api \
    --resource-group "${RESOURCE_GROUP}" \
    --system-assigned \
    --output none

  local principal_id
  principal_id=$(az containerapp show \
    --name openclaw-api \
    --resource-group "${RESOURCE_GROUP}" \
    --query identity.principalId -o tsv)

  log "Granting Contributor role on subscription for AKS provisioning..."
  az role assignment create \
    --assignee "${principal_id}" \
    --role Contributor \
    --scope "/subscriptions/${SUBSCRIPTION_ID}" \
    --output none
  log "System identity configured with Contributor role."
}

# ─────────────────────────────────────────────
# Deploy Admin Portal Container App
# ─────────────────────────────────────────────
deploy_portal() {
  log "Deploying Admin Portal container app: openclaw-portal..."

  local acr_username acr_password
  acr_username=$(az acr credential show --name "${ACR_NAME}" --query username -o tsv)
  acr_password=$(az acr credential show --name "${ACR_NAME}" --query "passwords[0].value" -o tsv)

  az containerapp create \
    --name openclaw-portal \
    --resource-group "${RESOURCE_GROUP}" \
    --environment "${ENV_NAME}" \
    --image "${ACR_LOGIN_SERVER}/openclaw-portal:latest" \
    --registry-server "${ACR_LOGIN_SERVER}" \
    --registry-username "${acr_username}" \
    --registry-password "${acr_password}" \
    --env-vars \
      "NEXT_PUBLIC_API_URL=${API_URL}" \
    --target-port 3000 \
    --ingress external \
    --min-replicas 1 \
    --max-replicas 3 \
    --output none

  PORTAL_URL="https://$(az containerapp show --name openclaw-portal --resource-group "${RESOURCE_GROUP}" --query properties.configuration.ingress.fqdn -o tsv)"
  log "Admin Portal deployed at: ${PORTAL_URL}"
}

# ─────────────────────────────────────────────
# Print success summary
# ─────────────────────────────────────────────
print_summary() {
  echo ""
  echo -e "${GREEN}═══════════════════════════════════════════════════${NC}"
  echo -e "${GREEN}  OpenClaw Platform Deployed Successfully!${NC}"
  echo -e "${GREEN}═══════════════════════════════════════════════════${NC}"
  echo ""
  info "Admin Portal:   ${PORTAL_URL}"
  info "API:            ${API_URL}"
  info "Resource Group: ${RESOURCE_GROUP}"
  info "ACR:            ${ACR_LOGIN_SERVER}"
  info "Database:       ${DB_NAME}.postgres.database.azure.com"
  echo ""
  info "Secrets saved to: .platform-secrets"
  echo ""
  log "Deployment complete!"
}

# ─────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────
main() {
  echo ""
  echo -e "${BLUE}  OpenClaw Platform - Azure Deployment${NC}"
  echo ""

  check_prerequisites
  check_az_login
  collect_variables
  confirm_deployment
  create_resource_group
  create_acr
  build_and_push_images
  create_postgresql
  create_container_env
  deploy_api
  deploy_portal
  print_summary
}

main "$@"
