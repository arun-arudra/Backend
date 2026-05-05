# Outputs - URLs and useful information after deployment

output "resource_group_name" {
  description = "Name of the resource group"
  value       = azurerm_resource_group.main.name
}

output "container_registry_name" {
  description = "Name of the Container Registry"
  value       = azurerm_container_registry.main.name
}

output "container_registry_login_server" {
  description = "ACR login server URL"
  value       = azurerm_container_registry.main.login_server
}

output "frontend_url" {
  description = "Frontend application URL"
  value       = "https://${azurerm_container_app.frontend.ingress[0].fqdn}"
}

output "backend_url" {
  description = "Backend API URL"
  value       = "https://${azurerm_container_app.backend.ingress[0].fqdn}"
}

output "database_host" {
  description = "PostgreSQL server hostname"
  value       = azurerm_postgresql_flexible_server.main.fqdn
}

output "database_name" {
  description = "PostgreSQL database name"
  value       = var.db_name
}

output "key_vault_name" {
  description = "Azure Key Vault name"
  value       = azurerm_key_vault.main.name
}

output "key_vault_uri" {
  description = "Azure Key Vault URI"
  value       = azurerm_key_vault.main.vault_uri
}

output "next_steps" {
  description = "What to do next"
  value = <<-EOT

    ========================================
    DEPLOYMENT COMPLETE! 
    ========================================
    
    Resources created:
    - Key Vault: ${azurerm_key_vault.main.name} (secrets stored securely)
    - PostgreSQL Database: ${azurerm_postgresql_flexible_server.main.fqdn}
    - Container Registry: ${azurerm_container_registry.main.login_server}
    - Frontend App: https://${azurerm_container_app.frontend.ingress[0].fqdn}
    - Backend App: https://${azurerm_container_app.backend.ingress[0].fqdn}
    
    Next steps to push your images:
    
    1. Login to ACR:
       az acr login --name ${azurerm_container_registry.main.name}
    
    2. Build and push Backend:
       docker build -t ${azurerm_container_registry.main.login_server}/backend:latest ../Backend
       docker push ${azurerm_container_registry.main.login_server}/backend:latest
    
    3. Build and push Frontend:
       docker build -t ${azurerm_container_registry.main.login_server}/frontend:latest ../Fontend
       docker push ${azurerm_container_registry.main.login_server}/frontend:latest
    
    4. Restart the container apps to pull new images:
       az containerapp revision restart -n ${azurerm_container_app.backend.name} -g ${azurerm_resource_group.main.name}
       az containerapp revision restart -n ${azurerm_container_app.frontend.name} -g ${azurerm_resource_group.main.name}
    
  EOT
}
