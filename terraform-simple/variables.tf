# Variables for the deployment

variable "subscription_id" {
  description = "Azure Subscription ID"
  type        = string
}

variable "location" {
  description = "Azure region for resources"
  type        = string
  default     = "eastus"
}

variable "project_name" {
  description = "Name of the project (used for naming resources)"
  type        = string
  default     = "myapp"
}

# Container configuration
variable "frontend_port" {
  description = "Port the frontend container listens on"
  type        = number
  default     = 3000
}

variable "backend_port" {
  description = "Port the backend container listens on"
  type        = number
  default     = 4000
}

# Use existing Container App Environment (subscription limited to 1)
variable "existing_environment_name" {
  description = "Name of existing Container App Environment"
  type        = string
}

variable "existing_environment_rg" {
  description = "Resource group of existing Container App Environment"
  type        = string
}

# Database configuration
variable "db_admin_username" {
  description = "PostgreSQL admin username"
  type        = string
  default     = "pgadmin"
}

variable "db_admin_password" {
  description = "PostgreSQL admin password"
  type        = string
  sensitive   = true
}

variable "db_name" {
  description = "PostgreSQL database name"
  type        = string
  default     = "socialfeed"
}
