# Your Azure Subscription ID
subscription_id = "f1efe523-df38-4f78-b7a0-e62d98e168c6"

# Azure region (must match existing environment location)
location = "centralus"

# Project name (used for naming all resources)
project_name = "myapp"

# Container ports
frontend_port = 3000
backend_port  = 4000

# Existing Container App Environment (subscription limited to 1)
existing_environment_name = "managedEnvironment-2sdarunresource-bf55"
existing_environment_rg   = "2sd-arun-resource"

# Database configuration
db_admin_username = "pgadmin"
db_admin_password = "SecureP@ss2024!"
db_name           = "socialfeed"
