# Azure DevOps CI/CD Setup Guide

This guide explains how to set up the CI/CD pipelines for the Frontend and Backend applications.

## Prerequisites

1. **Azure DevOps Organization** - Create one at https://dev.azure.com
2. **Azure Subscription** with the deployed infrastructure
3. **Service Connections** configured in Azure DevOps

## Project Structure

```
├── Backend/
│   └── azure-pipelines.yml    # Backend CI Pipeline
├── Fontend/
│   └── azure-pipelines.yml    # Frontend CI Pipeline
└── azure-pipelines-cd.yml     # CD Pipeline (root)
```

## Step 1: Create Azure DevOps Project

1. Go to https://dev.azure.com
2. Create a new project (e.g., "socialfeed-app")
3. Initialize with Git repository or import existing code

## Step 2: Create Service Connections

### Azure Container Registry Connection

1. Go to **Project Settings** > **Service connections**
2. Click **New service connection** > **Docker Registry**
3. Select **Azure Container Registry**
4. Configure:
   - **Connection name**: `acr-connection`
   - **Subscription**: Select your subscription
   - **Azure Container Registry**: `myappacrszy5`
5. Click **Save**

### Azure Resource Manager Connection

1. Click **New service connection** > **Azure Resource Manager**
2. Select **Service principal (automatic)**
3. Configure:
   - **Connection name**: `Azure-Service-Connection`
   - **Subscription**: Select your subscription
   - **Resource group**: `myapp-rg` (or leave blank for subscription scope)
4. Click **Save**

## Step 3: Create CI Pipelines

### Backend CI Pipeline

1. Go to **Pipelines** > **Create Pipeline**
2. Select your repository source (Azure Repos Git, GitHub, etc.)
3. Select **Existing Azure Pipelines YAML file**
4. Path: `/Backend/azure-pipelines.yml`
5. Click **Run** or **Save**
6. **Rename** the pipeline to `Backend-CI`

### Frontend CI Pipeline

1. Go to **Pipelines** > **Create Pipeline**
2. Select your repository source
3. Select **Existing Azure Pipelines YAML file**
4. Path: `/Fontend/azure-pipelines.yml`
5. Click **Run** or **Save**
6. **Rename** the pipeline to `Frontend-CI`

## Step 4: Create CD Pipeline

1. Go to **Pipelines** > **Create Pipeline**
2. Select your repository source
3. Select **Existing Azure Pipelines YAML file**
4. Path: `/azure-pipelines-cd.yml`
5. Click **Save** (don't run yet)
6. **Rename** the pipeline to `CD-Deploy`

## Step 5: Create Environment

1. Go to **Pipelines** > **Environments**
2. Click **New environment**
3. Name: `production`
4. Resource: `None` (or add approvals later)
5. Click **Create**

## Step 6: Configure Pipeline Triggers (Optional)

The CI pipelines automatically trigger on commits to `main` branch. The CD pipeline triggers automatically when CI pipelines complete successfully.

### Manual Triggers

To run pipelines manually:
1. Go to **Pipelines** > select pipeline
2. Click **Run pipeline**
3. Select branch and click **Run**

## Pipeline Flow

```
┌─────────────────┐     ┌─────────────────┐
│   Backend CI    │     │   Frontend CI   │
│  (on commit)    │     │   (on commit)   │
└────────┬────────┘     └────────┬────────┘
         │                       │
         │ Lint                  │ Lint
         │ Test                  │ Test
         │ Coverage              │ Coverage
         │ Build                 │ Build
         │ Trivy Scan            │ Trivy Scan
         │ Push to ACR           │ Push to ACR
         │                       │
         └──────────┬────────────┘
                    │
                    ▼
         ┌──────────────────────┐
         │      CD Pipeline     │
         │ (triggered by CI)    │
         ├──────────────────────┤
         │ Update Backend App   │
         │ Update Frontend App  │
         │ Health Check         │
         │ Summary              │
         └──────────────────────┘
```

## Image Tagging Strategy

Images are tagged with:
- **Build ID**: `$(Build.BuildId)` - Unique per build
- **Commit SHA**: `$(Build.SourceVersion)` - Full commit hash
- **latest**: Always points to most recent build

## Troubleshooting

### Common Issues

1. **"Service connection not found"**
   - Verify service connection names match exactly
   - Check permissions on the service connection

2. **"Docker build failed"**
   - Check Dockerfile path is correct
   - Verify build context contains all required files

3. **"Trivy scan failed"**
   - Critical vulnerabilities found - review and fix
   - Temporarily adjust `--exit-code` for non-blocking

4. **"Container App update failed"**
   - Verify resource group and app names
   - Check service connection has Contributor access

### Viewing Logs

1. Go to **Pipelines** > select pipeline run
2. Click on failed stage/job
3. Review step logs for error details

## Security Best Practices

1. **Secrets**: Use Azure Key Vault for sensitive values
2. **Approvals**: Add manual approval gates for production
3. **Branch policies**: Require PR reviews before merge to main
4. **Scans**: Review Trivy findings regularly

## Variables to Update

If you change infrastructure, update these variables in pipeline YAML files:

| Variable | Current Value | Location |
|----------|--------------|----------|
| containerRegistry | myappacrszy5.azurecr.io | CI pipelines |
| resourceGroup | myapp-rg | CD pipeline |
| backendAppName | myapp-backend | CD pipeline |
| frontendAppName | myapp-frontend | CD pipeline |

## Next Steps

1. Set up branch policies on `main` branch
2. Add approval gates for production deployments
3. Configure Slack/Teams notifications
4. Set up dashboards for monitoring
