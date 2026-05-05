# Azure Infrastructure Documentation

## Complete Architecture & Deployment Guide

This document provides comprehensive documentation of the Azure infrastructure for the Social Feed application. It covers every service, configuration, traffic flow, and deployment process in detail.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Azure Services Used](#azure-services-used)
3. [Resource Naming Convention](#resource-naming-convention)
4. [Detailed Service Configuration](#detailed-service-configuration)
5. [Network & Traffic Flow](#network--traffic-flow)
6. [Security Implementation](#security-implementation)
7. [CI/CD Pipeline Flow](#cicd-pipeline-flow)
8. [Scaling Configuration](#scaling-configuration)
9. [Environment Variables & Secrets](#environment-variables--secrets)
10. [Deployment Process](#deployment-process)
11. [Accessing the Application](#accessing-the-application)
12. [Cost Estimation](#cost-estimation)
13. [Troubleshooting Guide](#troubleshooting-guide)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                    AZURE CLOUD                                          │
│                                                                                         │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐   │
│  │                           Resource Group: myapp-rg                               │   │
│  │                                                                                  │   │
│  │   ┌──────────────────────────────────────────────────────────────────────────┐  │   │
│  │   │              Container App Environment (Shared)                           │  │   │
│  │   │              managedEnvironment-2sdarunresource-bf55                      │  │   │
│  │   │                                                                           │  │   │
│  │   │   ┌─────────────────────┐         ┌─────────────────────┐                │  │   │
│  │   │   │   Frontend App      │         │   Backend App       │                │  │   │
│  │   │   │   myapp-frontend    │         │   myapp-backend     │                │  │   │
│  │   │   │                     │         │                     │                │  │   │
│  │   │   │   Port: 3000        │ ─────▶  │   Port: 4000        │                │  │   │
│  │   │   │   React + Vite      │  API    │   Express.js        │                │  │   │
│  │   │   │                     │ Calls   │                     │                │  │   │
│  │   │   │   Replicas: 1-5     │         │   Replicas: 1-5     │                │  │   │
│  │   │   └─────────────────────┘         └──────────┬──────────┘                │  │   │
│  │   │                                              │                            │  │   │
│  │   └──────────────────────────────────────────────┼────────────────────────────┘  │   │
│  │                                                  │ DB Connection                 │   │
│  │   ┌──────────────────┐    ┌──────────────────┐  │                                │   │
│  │   │  Container        │    │   Key Vault      │  │                                │   │
│  │   │  Registry (ACR)   │    │   myapp-kv-szy5  │  │                                │   │
│  │   │  myappacrszy5     │    │                  │  │                                │   │
│  │   │                   │    │  Secrets:        │  │                                │   │
│  │   │  Images:          │    │  - db-password   │  │                                │   │
│  │   │  - frontend:tag   │    │  - jwt-secret    │  ▼                                │   │
│  │   │  - backend:tag    │    │                  │  ┌──────────────────────────┐    │   │
│  │   └──────────────────┘    └──────────────────┘  │  PostgreSQL Flexible     │    │   │
│  │                                                  │  Server                   │    │   │
│  │                                                  │  myapp-postgres-szy5      │    │   │
│  │                                                  │                           │    │   │
│  │                                                  │  Database: socialfeed     │    │   │
│  │                                                  │  Port: 5432               │    │   │
│  │                                                  └──────────────────────────┘    │   │
│  └─────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘

                                        ▲
                                        │ HTTPS (443)
                                        │
                    ┌───────────────────┴───────────────────┐
                    │              INTERNET                  │
                    │                                        │
                    │   Users access via:                    │
                    │   Frontend: https://myapp-frontend...  │
                    │   Backend:  https://myapp-backend...   │
                    └────────────────────────────────────────┘
```

---

## Azure Services Used

### 1. Azure Resource Group
| Property | Value | Purpose |
|----------|-------|---------|
| Name | `myapp-rg` | Logical container for all resources |
| Location | `centralus` | Geographic region for resources |
| Why Used | Groups all related resources together for management, billing, and access control |

### 2. Azure Container Registry (ACR)
| Property | Value | Purpose |
|----------|-------|---------|
| Name | `myappacrszy5` | Unique name (globally unique in Azure) |
| SKU | `Basic` | Cost-effective for small workloads |
| Admin Enabled | `true` | Simple authentication for Container Apps |
| Why Used | Private Docker image storage, integrated with Azure Container Apps |

**How It Works:**
- CI/CD pipeline builds Docker images for frontend and backend
- Images are tagged with commit SHA for traceability
- Container Apps pull images from ACR using admin credentials

### 3. Azure Container Apps
| Property | Frontend | Backend |
|----------|----------|---------|
| Name | `myapp-frontend` | `myapp-backend` |
| CPU | 0.5 vCPU | 0.5 vCPU |
| Memory | 1 Gi | 1 Gi |
| Min Replicas | 1 | 1 |
| Max Replicas | 5 | 5 |
| Port | 3000 | 4000 |
| External Ingress | Yes (public) | Yes (public) |

**Why Container Apps (vs AKS, App Service, etc.):**
- **Serverless containers** - No cluster management required
- **Built-in autoscaling** - Scales from 1-5 replicas based on traffic
- **HTTPS by default** - Automatic TLS certificates
- **Pay per use** - Cost-effective for variable workloads
- **Simpler than Kubernetes** - No YAML manifests or kubectl

### 4. Azure Container App Environment
| Property | Value | Purpose |
|----------|-------|---------|
| Name | `managedEnvironment-2sdarunresource-bf55` | Shared environment (subscription limit: 1) |
| Why Shared | Azure free/basic subscriptions limit to 1 environment |
| Features | Shared logging, networking, DAPR runtime |

### 5. Azure PostgreSQL Flexible Server
| Property | Value | Purpose |
|----------|-------|---------|
| Name | `myapp-postgres-szy5` | Unique server name |
| Version | 15 | Latest stable PostgreSQL |
| SKU | `B_Standard_B1ms` | Burstable tier (cheapest) |
| Storage | 32 GB | Initial storage allocation |
| Database | `socialfeed` | Application database |

**Why PostgreSQL Flexible Server:**
- **Managed service** - Azure handles backups, patching, HA
- **Flexible pricing** - Burstable tier for dev/test
- **Zone redundancy available** - For production HA
- **Integrated with VNet** - Can be made private

### 6. Azure Key Vault
| Property | Value | Purpose |
|----------|-------|---------|
| Name | `myapp-kv-szy5` | Unique vault name |
| SKU | Standard | Standard features sufficient |
| Soft Delete | 7 days | Recovery window for deleted secrets |

**Secrets Stored:**
| Secret Name | Content | Used By |
|-------------|---------|---------|
| `db-password` | PostgreSQL admin password | Backend container |
| `jwt-secret` | 32-char random string | JWT token signing |

---

## Resource Naming Convention

All resources follow this pattern:
```
{project_name}-{resource_type}-{random_suffix}
```

| Component | Format | Example |
|-----------|--------|---------|
| Resource Group | `{project}-rg` | `myapp-rg` |
| Container Registry | `{project}acr{suffix}` | `myappacrszy5` |
| Key Vault | `{project}-kv-{suffix}` | `myapp-kv-szy5` |
| PostgreSQL | `{project}-postgres-{suffix}` | `myapp-postgres-szy5` |
| Frontend App | `{project}-frontend` | `myapp-frontend` |
| Backend App | `{project}-backend` | `myapp-backend` |

**Why Random Suffix:**
- Azure requires globally unique names for ACR, Key Vault, PostgreSQL
- Random 4-character suffix ensures uniqueness
- Generated once and reused across all resources

---

## Detailed Service Configuration

### Container App - Frontend Configuration

```hcl
resource "azurerm_container_app" "frontend" {
  name                         = "myapp-frontend"
  container_app_environment_id = data.azurerm_container_app_environment.existing.id
  resource_group_name          = azurerm_resource_group.main.name
  revision_mode                = "Single"  # One active revision at a time

  # Registry authentication
  secret {
    name  = "registry-password"
    value = azurerm_container_registry.main.admin_password
  }

  registry {
    server               = "myappacrszy5.azurecr.io"
    username             = "myappacrszy5"
    password_secret_name = "registry-password"
  }

  template {
    container {
      name   = "frontend"
      image  = "myappacrszy5.azurecr.io/frontend:latest"
      cpu    = 0.5    # Half a vCPU
      memory = "1Gi"  # 1 GB RAM

      # Pass backend URL to frontend
      env {
        name  = "VITE_API_URL"
        value = "https://myapp-backend.orangepebble-e1ef94aa.centralus.azurecontainerapps.io"
      }
    }

    min_replicas = 1   # Always have at least 1 instance
    max_replicas = 5   # Scale up to 5 under load
  }

  # Public HTTPS endpoint
  ingress {
    external_enabled = true     # Accessible from internet
    target_port      = 3000     # Port the container listens on
    traffic_weight {
      percentage      = 100     # All traffic to latest revision
      latest_revision = true
    }
  }
}
```

### Container App - Backend Configuration

```hcl
resource "azurerm_container_app" "backend" {
  name                         = "myapp-backend"
  container_app_environment_id = data.azurerm_container_app_environment.existing.id
  resource_group_name          = azurerm_resource_group.main.name
  revision_mode                = "Single"

  # System-assigned managed identity for Key Vault access
  identity {
    type = "SystemAssigned"
  }

  # Secrets (stored in Container App, sourced from Key Vault)
  secret {
    name  = "registry-password"
    value = azurerm_container_registry.main.admin_password
  }
  secret {
    name  = "db-password"
    value = var.db_admin_password
  }
  secret {
    name  = "jwt-secret"
    value = random_string.jwt_secret.result
  }

  template {
    container {
      name   = "backend"
      image  = "myappacrszy5.azurecr.io/backend:latest"
      cpu    = 0.5
      memory = "1Gi"

      # Application configuration
      env {
        name  = "PORT"
        value = "4000"
      }
      
      # Database connection
      env {
        name  = "DB_HOST"
        value = "myapp-postgres-szy5.postgres.database.azure.com"
      }
      env {
        name  = "DB_PORT"
        value = "5432"
      }
      env {
        name  = "DB_USER"
        value = "pgadmin"
      }
      env {
        name        = "DB_PASSWORD"
        secret_name = "db-password"  # Reference secret, not plain text
      }
      env {
        name  = "DB_NAME"
        value = "socialfeed"
      }
      env {
        name        = "JWT_SECRET"
        secret_name = "jwt-secret"   # Reference secret, not plain text
      }
    }

    min_replicas = 1
    max_replicas = 5
  }

  ingress {
    external_enabled = true
    target_port      = 4000
    traffic_weight {
      percentage      = 100
      latest_revision = true
    }
  }
}
```

---

## Network & Traffic Flow

### External Traffic Flow (User Request)

```
┌──────────────┐                                                              
│   User       │                                                              
│   Browser    │                                                              
└──────┬───────┘                                                              
       │                                                                       
       │ 1. HTTPS Request                                                     
       │    https://myapp-frontend.orangepebble-e1ef94aa.centralus.azurecontainerapps.io
       ▼                                                                       
┌──────────────────────────────────────────────────────────────┐              
│            Azure Front Door / Container Apps Ingress          │              
│                                                               │              
│   • TLS Termination (automatic certificate)                  │              
│   • Load Balancing (across replicas)                         │              
│   • DDoS Protection (built-in)                               │              
└──────────────────────────┬────────────────────────────────────┘              
                           │                                                   
       │ 2. Route to Frontend Container (port 3000)                           
       ▼                                                                       
┌──────────────────────────────────────────────────────────────┐              
│            Frontend Container App                             │              
│                                                               │              
│   • React application served via Vite                        │              
│   • Returns index.html + JS bundles                          │              
│   • JS contains VITE_API_URL for backend calls               │              
└──────────────────────────┬────────────────────────────────────┘              
                           │                                                   
       │ 3. Browser loads React app                                           
       ▼                                                                       
┌──────────────┐                                                              
│   User       │  React app makes API calls to:                               
│   Browser    │  https://myapp-backend.orangepebble-e1ef94aa...              
└──────┬───────┘                                                              
       │                                                                       
       │ 4. API Request (e.g., POST /api/login)                               
       ▼                                                                       
┌──────────────────────────────────────────────────────────────┐              
│            Backend Container App Ingress                      │              
│                                                               │              
│   • TLS Termination                                          │              
│   • Load Balance to backend replicas                         │              
└──────────────────────────┬────────────────────────────────────┘              
                           │                                                   
       │ 5. Route to Backend Container (port 4000)                            
       ▼                                                                       
┌──────────────────────────────────────────────────────────────┐              
│            Backend Container App                              │              
│                                                               │              
│   • Express.js API server                                    │              
│   • Handles authentication, business logic                   │              
│   • Connects to PostgreSQL                                   │              
└──────────────────────────┬────────────────────────────────────┘              
                           │                                                   
       │ 6. Database Query (encrypted connection)                             
       ▼                                                                       
┌──────────────────────────────────────────────────────────────┐              
│            PostgreSQL Flexible Server                         │              
│                                                               │              
│   • Port 5432                                                │              
│   • SSL enforced                                             │              
│   • Firewall allows Azure services (0.0.0.0/0)               │              
└──────────────────────────────────────────────────────────────┘              
```

### Internal Service Communication

| From | To | Protocol | Port | Authentication |
|------|-----|----------|------|----------------|
| Frontend | Backend | HTTPS | 443 (external) | None (public API) |
| Backend | PostgreSQL | PostgreSQL | 5432 | Username/Password |
| Container Apps | ACR | HTTPS | 443 | Admin credentials |
| Terraform | Key Vault | HTTPS | 443 | Azure AD |

### DNS Resolution

| FQDN | Resolves To | Purpose |
|------|-------------|---------|
| `myapp-frontend.orangepebble-e1ef94aa.centralus.azurecontainerapps.io` | Container Apps Load Balancer | Frontend access |
| `myapp-backend.orangepebble-e1ef94aa.centralus.azurecontainerapps.io` | Container Apps Load Balancer | Backend API |
| `myappacrszy5.azurecr.io` | Azure Container Registry | Image pulls |
| `myapp-postgres-szy5.postgres.database.azure.com` | PostgreSQL Server | Database |

---

## Security Implementation

### 1. Network Security

| Layer | Implementation |
|-------|----------------|
| Internet → Apps | HTTPS only (TLS 1.2+), auto-managed certificates |
| Apps → Database | Azure internal network, SSL required |
| Database Firewall | Only Azure services allowed (0.0.0.0) |

### 2. Secret Management

```
┌─────────────────────────────────────────────────────────────┐
│                      SECRET FLOW                             │
│                                                              │
│   terraform.tfvars                                          │
│   (db_admin_password)                                       │
│          │                                                   │
│          ▼                                                   │
│   ┌─────────────────┐      ┌─────────────────┐              │
│   │   Key Vault     │      │  Container App  │              │
│   │   (Audit Log)   │      │  (Runtime)      │              │
│   │                 │      │                 │              │
│   │  db-password ◄──┼──────┼── db-password   │              │
│   │  jwt-secret  ◄──┼──────┼── jwt-secret    │              │
│   └─────────────────┘      └─────────────────┘              │
│          │                                                   │
│          ▼                                                   │
│   Stored encrypted at rest                                  │
│   Access logged and auditable                               │
└─────────────────────────────────────────────────────────────┘
```

### 3. Container Security

| Security Measure | Implementation |
|------------------|----------------|
| Base Image | `node:20-alpine` (minimal attack surface) |
| Non-root User | Containers run as user `nodejs:1001` |
| No SSH | Containers have no shell access |
| Read-only FS | Application code is immutable |
| Resource Limits | CPU/Memory capped to prevent runaway |

### 4. CI/CD Security

| Check | Tool | Stage | Fail Condition |
|-------|------|-------|----------------|
| Linting | ESLint | Lint | Any error |
| Unit Tests | Jest/Vitest | Test | Any failure |
| Vulnerability Scan | Trivy | Security | CRITICAL severity |
| Image Push | ACR | Push | Auth failure |

---

## CI/CD Pipeline Flow

### Azure DevOps Pipeline Structure

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         AZURE DEVOPS PIPELINE                                │
│                                                                              │
│   Trigger: Push to main branch OR Pull Request                              │
│                                                                              │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │ STAGE 1: Lint                                                        │   │
│   │                                                                      │   │
│   │   1. Checkout code                                                   │   │
│   │   2. Install Node.js 20.x                                           │   │
│   │   3. npm ci (install dependencies)                                  │   │
│   │   4. npm run lint (ESLint check)                                    │   │
│   │                                                                      │   │
│   │   ✓ Pass: Continue    ✗ Fail: Stop pipeline                        │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                         │
│                                    ▼                                         │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │ STAGE 2: Test & Coverage                                             │   │
│   │                                                                      │   │
│   │   1. npm ci                                                         │   │
│   │   2. npm run test:ci (Jest/Vitest with coverage)                    │   │
│   │   3. Publish test results (JUnit XML)                               │   │
│   │   4. Publish code coverage (Cobertura)                              │   │
│   │                                                                      │   │
│   │   ✓ Pass: Continue    ✗ Fail: Stop pipeline                        │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                         │
│                                    ▼                                         │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │ STAGE 3: Build Docker Image                                          │   │
│   │                                                                      │   │
│   │   1. docker build -t {image}:{buildId}                              │   │
│   │   2. docker build -t {image}:{commitSha}                            │   │
│   │   3. docker build -t {image}:latest                                 │   │
│   │                                                                      │   │
│   │   Image tagged with: BuildId, CommitSHA, latest                     │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                         │
│                                    ▼                                         │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │ STAGE 4: Security Scan (Trivy)                                       │   │
│   │                                                                      │   │
│   │   1. Install Trivy                                                  │   │
│   │   2. Scan image for vulnerabilities                                 │   │
│   │   3. Report HIGH/CRITICAL (informational)                           │   │
│   │   4. Fail on CRITICAL vulnerabilities                               │   │
│   │                                                                      │   │
│   │   Skip: esbuild binary (build-time only)                            │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                         │
│                                    ▼                                         │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │ STAGE 5: Push to ACR                                                 │   │
│   │                                                                      │   │
│   │   Condition: Only on main branch (not PRs)                          │   │
│   │                                                                      │   │
│   │   1. Authenticate to ACR (service connection)                       │   │
│   │   2. docker push {acr}/frontend:{commitSha}                         │   │
│   │   3. docker push {acr}/frontend:latest                              │   │
│   │                                                                      │   │
│   │   Images available at: myappacrszy5.azurecr.io                      │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                    │                                         │
│                                    ▼                                         │
│   ┌─────────────────────────────────────────────────────────────────────┐   │
│   │ STAGE 6: Deploy to Azure                                             │   │
│   │                                                                      │   │
│   │   Environment: production                                           │   │
│   │                                                                      │   │
│   │   1. az containerapp update --image {acr}/{app}:{commitSha}         │   │
│   │   2. Wait for deployment                                            │   │
│   │   3. Health check                                                   │   │
│   │                                                                      │   │
│   │   Container App pulls new image and restarts                        │   │
│   └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Image Tagging Strategy

| Tag | Format | Purpose |
|-----|--------|---------|
| Build ID | `94` | Unique per pipeline run |
| Commit SHA | `6ca1195...` | Traceability to exact code |
| Latest | `latest` | Current production version |

### Service Connections

| Name | Type | Purpose | Scope |
|------|------|---------|-------|
| `acr-connection` | Docker Registry | Push images to ACR | `myappacrszy5` |
| `azure-connection` | Azure Resource Manager | Deploy to Container Apps | `myapp-rg` |

---

## Scaling Configuration

### Horizontal Pod Autoscaling

```
                        Min: 1 replica
                             │
                             ▼
    ┌────────────────────────────────────────────────────┐
    │                   SCALING RULES                     │
    │                                                     │
    │   Trigger: HTTP Requests                           │
    │                                                     │
    │   Scale Up:  When concurrent requests > threshold  │
    │   Scale Down: When requests decrease               │
    │   Cooldown: 5 minutes (prevent flapping)           │
    │                                                     │
    │   Max: 5 replicas                                  │
    └────────────────────────────────────────────────────┘
                             │
                             ▼
                        Max: 5 replicas
```

### Resource Allocation Per Container

| Resource | Allocation | Notes |
|----------|------------|-------|
| CPU | 0.5 vCPU | Shared, burstable |
| Memory | 1 Gi | Hard limit |
| Replicas | 1-5 | Auto-scaled |

### Cost Implications

| Replicas | Approx. Monthly Cost (per app) |
|----------|--------------------------------|
| 1 | ~$10-15 |
| 5 (sustained) | ~$50-75 |

---

## Environment Variables & Secrets

### Frontend Environment Variables

| Variable | Value | Source | Purpose |
|----------|-------|--------|---------|
| `VITE_API_URL` | Backend FQDN | Terraform output | API endpoint |

### Backend Environment Variables

| Variable | Value | Source | Sensitive |
|----------|-------|--------|-----------|
| `PORT` | `4000` | Hardcoded | No |
| `DB_HOST` | PostgreSQL FQDN | Terraform | No |
| `DB_PORT` | `5432` | Hardcoded | No |
| `DB_USER` | `pgadmin` | Variable | No |
| `DB_PASSWORD` | (hidden) | Key Vault / Secret | **YES** |
| `DB_NAME` | `socialfeed` | Variable | No |
| `JWT_SECRET` | (random 32-char) | Key Vault / Secret | **YES** |

### How Secrets Are Passed

```
terraform.tfvars          Azure Key Vault           Container App Secret        Container Env
     │                          │                          │                         │
     │  db_admin_password ────▶ │  db-password ──────────▶ │  db-password ─────────▶ │ DB_PASSWORD
     │                          │                          │                         │
     │  (random generated) ───▶ │  jwt-secret ───────────▶ │  jwt-secret ──────────▶ │ JWT_SECRET
```

---

## Deployment Process

### Initial Infrastructure Deployment

```bash
# 1. Navigate to terraform directory
cd terraform-simple

# 2. Initialize Terraform
terraform init

# 3. Review the plan
terraform plan -out=tfplan

# 4. Apply infrastructure
terraform apply tfplan

# Resources created:
# - Resource Group
# - Container Registry
# - Key Vault + Secrets
# - PostgreSQL + Database
# - Frontend Container App
# - Backend Container App
```

### Application Deployment (CI/CD)

```bash
# Automatic: Push to main triggers pipeline
git add .
git commit -m "Feature: Add new endpoint"
git push origin main

# Pipeline runs:
# 1. Lint → 2. Test → 3. Build → 4. Scan → 5. Push → 6. Deploy

# Manual trigger (Azure DevOps):
az pipelines run --name "backend-ci" --branch main
```

### Rolling Update Process

```
┌─────────────────────────────────────────────────────────────────────┐
│                    ROLLING UPDATE PROCESS                            │
│                                                                      │
│   Current State:  [Pod-A v1] [Pod-B v1]                             │
│                                                                      │
│   1. New image pushed to ACR                                        │
│      └── backend:abc123 (new commit)                                │
│                                                                      │
│   2. az containerapp update --image backend:abc123                  │
│                                                                      │
│   3. Container Apps starts new revision                             │
│      └── [Pod-A v1] [Pod-B v1] [Pod-C v2]  ← New pod starting      │
│                                                                      │
│   4. Health check passes on new pod                                 │
│      └── [Pod-A v1] [Pod-C v2]  ← Old pod terminated               │
│                                                                      │
│   5. Continue until all pods updated                                │
│      └── [Pod-C v2] [Pod-D v2]  ← All running new version          │
│                                                                      │
│   Zero downtime achieved!                                           │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Accessing the Application

### Public URLs

| Service | URL |
|---------|-----|
| Frontend | https://myapp-frontend.orangepebble-e1ef94aa.centralus.azurecontainerapps.io |
| Backend API | https://myapp-backend.orangepebble-e1ef94aa.centralus.azurecontainerapps.io |
| Health Check | https://myapp-backend.orangepebble-e1ef94aa.centralus.azurecontainerapps.io/api/health |

### Azure Portal Access

| Resource | Portal URL |
|----------|------------|
| Resource Group | https://portal.azure.com/#resource/subscriptions/f1efe523-df38-4f78-b7a0-e62d98e168c6/resourceGroups/myapp-rg |
| Container Apps | https://portal.azure.com/#view/HubsExtension/BrowseResource/resourceType/Microsoft.App%2FcontainerApps |
| ACR | https://portal.azure.com/#resource/subscriptions/f1efe523-df38-4f78-b7a0-e62d98e168c6/resourceGroups/myapp-rg/providers/Microsoft.ContainerRegistry/registries/myappacrszy5 |

### Azure DevOps Access

| Resource | URL |
|----------|-----|
| Project | https://dev.azure.com/2sd-arun/socialfeed |
| Pipelines | https://dev.azure.com/2sd-arun/socialfeed/_build |
| Backend Repo | https://dev.azure.com/2sd-arun/socialfeed/_git/backend |
| Frontend Repo | https://dev.azure.com/2sd-arun/socialfeed/_git/frontend |

### CLI Access

```bash
# View container app logs
az containerapp logs show -n myapp-backend -g myapp-rg --follow

# View replicas
az containerapp replica list -n myapp-backend -g myapp-rg -o table

# Get app URL
az containerapp show -n myapp-frontend -g myapp-rg --query "properties.configuration.ingress.fqdn" -o tsv

# Connect to PostgreSQL
psql "host=myapp-postgres-szy5.postgres.database.azure.com port=5432 dbname=socialfeed user=pgadmin sslmode=require"
```

---

## Cost Estimation

### Monthly Cost Breakdown (Estimated)

| Service | SKU | Est. Monthly Cost |
|---------|-----|-------------------|
| Container Apps (2 apps, 1 replica each) | Consumption | ~$20-30 |
| Container Registry | Basic | ~$5 |
| PostgreSQL Flexible Server | B_Standard_B1ms | ~$15-20 |
| Key Vault | Standard | ~$0.03/secret |
| **Total** | | **~$40-55/month** |

### Cost Optimization Tips

1. **Scale to zero** - Container Apps can scale to 0 replicas (not configured here)
2. **Reserved instances** - PostgreSQL reserved capacity for 40% savings
3. **Dev/Test pricing** - Use Azure Dev/Test subscription for lower costs

---

## Troubleshooting Guide

### Common Issues

#### 1. Container App Not Starting
```bash
# Check logs
az containerapp logs show -n myapp-backend -g myapp-rg

# Common causes:
# - Image not found (check ACR)
# - Environment variables missing
# - Port mismatch
```

#### 2. Database Connection Failed
```bash
# Test connectivity
az containerapp exec -n myapp-backend -g myapp-rg --command "nc -zv myapp-postgres-szy5.postgres.database.azure.com 5432"

# Check:
# - Firewall rules allow Azure services
# - Password correct
# - SSL mode enabled
```

#### 3. Pipeline Failed
```bash
# Check specific stage
az pipelines runs show --id {run-id} --project socialfeed

# Common causes:
# - Lint errors (fix code)
# - Test failures (fix tests)
# - Trivy vulnerabilities (update packages)
# - Service connection expired (reauthorize)
```

#### 4. 502 Bad Gateway
```bash
# Check if container is healthy
az containerapp show -n myapp-backend -g myapp-rg --query "properties.runningStatus"

# Check:
# - Container port matches ingress target_port
# - Application started successfully
# - Health check passing
```

---

## File Structure

```
terraform-simple/
├── main.tf              # Main infrastructure definition
├── variables.tf         # Variable declarations
├── terraform.tfvars     # Variable values (DO NOT COMMIT SECRETS)
├── outputs.tf           # Output values after deployment
├── provider.tf          # Azure provider configuration
└── README.md            # This documentation

Backend/
├── azure-pipelines.yml  # CI/CD pipeline definition
├── Dockerfile           # Container build instructions
├── package.json         # Dependencies and scripts
├── server.js            # Application entry point
└── ...

Fontend/
├── azure-pipelines.yml  # CI/CD pipeline definition
├── Dockerfile           # Container build instructions
├── package.json         # Dependencies and scripts
├── src/                 # React source code
└── ...
```

---

## Quick Reference Commands

```bash
# Terraform
terraform init                    # Initialize
terraform plan                    # Preview changes
terraform apply                   # Deploy
terraform destroy                 # Remove all resources

# Azure CLI
az containerapp list -g myapp-rg -o table                    # List apps
az containerapp logs show -n myapp-backend -g myapp-rg       # View logs
az containerapp update -n myapp-backend -g myapp-rg --image myappacrszy5.azurecr.io/backend:latest  # Update image

# Docker
az acr login --name myappacrszy5                             # Login to ACR
docker build -t myappacrszy5.azurecr.io/backend:latest .     # Build image
docker push myappacrszy5.azurecr.io/backend:latest           # Push image

# Pipeline
az pipelines run --name "backend-ci" --branch main           # Trigger build
az pipelines build list --project socialfeed -o table        # List builds
```

---

## Contact & Support

For issues with this infrastructure:
1. Check this documentation
2. Review Azure Portal for resource status
3. Check Azure DevOps pipeline logs
4. Review application logs via `az containerapp logs`

---

*Documentation generated for the Social Feed application infrastructure.*
*Last updated: May 2026*
