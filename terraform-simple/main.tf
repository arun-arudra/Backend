# Main Terraform configuration for Azure Container Apps
# This deploys: Resource Group, Container Registry, Container App Environment, Frontend & Backend Apps

# Generate random suffix for globally unique names
resource "random_string" "suffix" {
  length  = 4
  special = false
  upper   = false
}

locals {
  resource_suffix = random_string.suffix.result
  tags = {
    Project   = var.project_name
    ManagedBy = "Terraform"
  }
}

# ===========================================
# 1. RESOURCE GROUP
# ===========================================
resource "azurerm_resource_group" "main" {
  name     = "${var.project_name}-rg"
  location = var.location
  tags     = local.tags
}

# ===========================================
# 2. CONTAINER REGISTRY (ACR)
# ===========================================
resource "azurerm_container_registry" "main" {
  name                = "${var.project_name}acr${local.resource_suffix}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  sku                 = "Basic"
  admin_enabled       = true  # Enable admin for simple auth
  tags                = local.tags
}

# ===========================================
# 2.5 AZURE KEY VAULT (for secrets)
# ===========================================
data "azurerm_client_config" "current" {}

resource "azurerm_key_vault" "main" {
  name                        = "${var.project_name}-kv-${local.resource_suffix}"
  location                    = azurerm_resource_group.main.location
  resource_group_name         = azurerm_resource_group.main.name
  enabled_for_disk_encryption = false
  tenant_id                   = data.azurerm_client_config.current.tenant_id
  soft_delete_retention_days  = 7
  purge_protection_enabled    = false
  sku_name                    = "standard"

  # Access policy for current user (terraform)
  access_policy {
    tenant_id = data.azurerm_client_config.current.tenant_id
    object_id = data.azurerm_client_config.current.object_id

    secret_permissions = [
      "Get", "List", "Set", "Delete", "Purge"
    ]
  }

  tags = local.tags
}

# Store database password in Key Vault
resource "azurerm_key_vault_secret" "db_password" {
  name         = "db-password"
  value        = var.db_admin_password
  key_vault_id = azurerm_key_vault.main.id
}

# Store JWT secret in Key Vault
resource "azurerm_key_vault_secret" "jwt_secret" {
  name         = "jwt-secret"
  value        = random_string.jwt_secret.result
  key_vault_id = azurerm_key_vault.main.id
}

# Generate a strong JWT secret
resource "random_string" "jwt_secret" {
  length  = 32
  special = true
  upper   = true
}

# ===========================================
# 3. USE EXISTING CONTAINER APP ENVIRONMENT
# ===========================================
# Note: Subscription is limited to 1 Container App Environment
data "azurerm_container_app_environment" "existing" {
  name                = var.existing_environment_name
  resource_group_name = var.existing_environment_rg
}

# ===========================================
# 4. POSTGRESQL FLEXIBLE SERVER
# ===========================================
resource "azurerm_postgresql_flexible_server" "main" {
  name                   = "${var.project_name}-postgres-${local.resource_suffix}"
  resource_group_name    = azurerm_resource_group.main.name
  location               = azurerm_resource_group.main.location
  version                = "15"
  administrator_login    = var.db_admin_username
  administrator_password = var.db_admin_password
  
  # Burstable tier for dev/test (cheapest option)
  sku_name   = "B_Standard_B1ms"
  storage_mb = 32768
  
  # Allow Azure services to connect
  zone = "1"
  
  tags = local.tags
}

# Firewall rule to allow Azure services
resource "azurerm_postgresql_flexible_server_firewall_rule" "allow_azure" {
  name             = "AllowAzureServices"
  server_id        = azurerm_postgresql_flexible_server.main.id
  start_ip_address = "0.0.0.0"
  end_ip_address   = "0.0.0.0"
}

# Create the database
resource "azurerm_postgresql_flexible_server_database" "main" {
  name      = var.db_name
  server_id = azurerm_postgresql_flexible_server.main.id
  collation = "en_US.utf8"
  charset   = "utf8"
}

# ===========================================
# 5. BACKEND CONTAINER APP
# ===========================================
resource "azurerm_container_app" "backend" {
  name                         = "${var.project_name}-backend"
  container_app_environment_id = data.azurerm_container_app_environment.existing.id
  resource_group_name          = azurerm_resource_group.main.name
  revision_mode                = "Single"

  # Enable managed identity for Key Vault access
  identity {
    type = "SystemAssigned"
  }

  # Registry credentials
  secret {
    name  = "registry-password"
    value = azurerm_container_registry.main.admin_password
  }

  # Database password (stored in Key Vault for reference, used directly here)
  secret {
    name  = "db-password"
    value = var.db_admin_password
  }

  # JWT secret (stored in Key Vault for reference, used directly here)
  secret {
    name  = "jwt-secret"
    value = random_string.jwt_secret.result
  }

  registry {
    server               = azurerm_container_registry.main.login_server
    username             = azurerm_container_registry.main.admin_username
    password_secret_name = "registry-password"
  }

  template {
    container {
      name   = "backend"
      image  = "${azurerm_container_registry.main.login_server}/backend:latest"
      cpu    = 0.5
      memory = "1Gi"

      env {
        name  = "PORT"
        value = tostring(var.backend_port)
      }
      
      # Database connection
      env {
        name  = "DB_HOST"
        value = azurerm_postgresql_flexible_server.main.fqdn
      }
      env {
        name  = "DB_PORT"
        value = "5432"
      }
      env {
        name  = "DB_USER"
        value = var.db_admin_username
      }
      env {
        name        = "DB_PASSWORD"
        secret_name = "db-password"
      }
      env {
        name  = "DB_NAME"
        value = var.db_name
      }
      env {
        name        = "JWT_SECRET"
        secret_name = "jwt-secret"
      }
    }

    min_replicas = 1
    max_replicas = 5  # Auto-scale up to 5 instances
  }

  ingress {
    external_enabled = true
    target_port      = var.backend_port
    traffic_weight {
      percentage      = 100
      latest_revision = true
    }
  }

  tags = local.tags
}

# ===========================================
# 6. FRONTEND CONTAINER APP
# ===========================================
resource "azurerm_container_app" "frontend" {
  name                         = "${var.project_name}-frontend"
  container_app_environment_id = data.azurerm_container_app_environment.existing.id
  resource_group_name          = azurerm_resource_group.main.name
  revision_mode                = "Single"

  # Registry credentials
  secret {
    name  = "registry-password"
    value = azurerm_container_registry.main.admin_password
  }

  registry {
    server               = azurerm_container_registry.main.login_server
    username             = azurerm_container_registry.main.admin_username
    password_secret_name = "registry-password"
  }

  template {
    container {
      name   = "frontend"
      image  = "${azurerm_container_registry.main.login_server}/frontend:latest"
      cpu    = 0.5
      memory = "1Gi"

      env {
        name  = "VITE_API_URL"
        value = "https://${azurerm_container_app.backend.ingress[0].fqdn}"
      }
    }

    min_replicas = 1
    max_replicas = 5  # Auto-scale up to 5 instances
  }

  ingress {
    external_enabled = true
    target_port      = var.frontend_port
    traffic_weight {
      percentage      = 100
      latest_revision = true
    }
  }

  tags = local.tags

  depends_on = [azurerm_container_app.backend]
}
