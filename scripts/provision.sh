#!/bin/bash

# =============================================================================
# WatsonTax - IBM Cloud Provisioning & Configuration Script (Robust Version)
# =============================================================================

set -euo pipefail

echo "🚀 Starting IBM Cloud resource provisioning..."

# 1. Ensure COS plugin is installed
if ! ibmcloud plugin list | grep -q "cloud-object-storage"; then
    echo "📦 Installing cloud-object-storage plugin..."
    ibmcloud plugin install cloud-object-storage -f
fi

# 2. Target Resource Group
echo "🎯 Targeting resource group 'Default'..."
ibmcloud target -g Default -r us-south

# 3. Get COS Details
echo "🔍 Discovering COS instance..."
COS_INSTANCE_NAME="watsonx-Hackathon COS"
# Using -o json and jq for reliability
COS_JSON=$(ibmcloud resource service-instance "$COS_INSTANCE_NAME" --output json)
COS_CRN=$(echo "$COS_JSON" | jq -r '.[0].id // .[0].crn')
COS_GUID=$(echo "$COS_JSON" | jq -r '.[0].guid')

if [ -z "$COS_CRN" ] || [ "$COS_CRN" == "null" ]; then
    echo "❌ COS instance '$COS_INSTANCE_NAME' not found."
    exit 1
fi

echo "✅ Found COS CRN: $COS_CRN"

# 4. Handle COS HMAC Credentials
echo "🔑 Checking for COS service key..."
KEY_NAME="watsontax-cos-key"
KEYS_JSON=$(ibmcloud resource service-keys --instance-id "$COS_CRN" --output json)

if ! echo "$KEYS_JSON" | jq -e ".[] | select(.name == \"$KEY_NAME\")" > /dev/null; then
    echo "➕ Creating COS service key with HMAC..."
    ibmcloud resource service-key-create "$KEY_NAME" Writer --instance-id "$COS_CRN" --parameters '{"HMAC":true}'
fi

CREDENTIAL_JSON=$(ibmcloud resource service-key "$KEY_NAME" --output json)
# Handle possible single object or array
if echo "$CREDENTIAL_JSON" | jq -e 'type == "array"' > /dev/null; then
    CREDENTIAL_JSON=$(echo "$CREDENTIAL_JSON" | jq '.[0]')
fi

COS_ACCESS_KEY=$(echo "$CREDENTIAL_JSON" | jq -r '.credentials.cos_hmac_keys.access_key_id')
COS_SECRET_KEY=$(echo "$CREDENTIAL_JSON" | jq -r '.credentials.cos_hmac_keys.secret_access_key')

if [ -z "$COS_ACCESS_KEY" ] || [ "$COS_ACCESS_KEY" == "null" ]; then
    echo "❌ Failed to retrieve COS HMAC credentials."
    exit 1
fi

# 5. Handle Buckets
echo "🪣 Configuring COS target..."
ibmcloud cos config crn --crn "$COS_CRN" --force
ibmcloud cos config region --region us-south

echo "🪣 Checking for bucket 'watsontax-uploads'..."
if ! ibmcloud cos buckets --output json | jq -e '.Buckets[] | select(.Name == "watsontax-uploads")' > /dev/null; then
    echo "➕ Creating bucket 'watsontax-uploads'..."
    ibmcloud cos bucket-create --bucket watsontax-uploads --region us-south
fi

# 6. Gather watsonx Project ID
echo "🧬 Discovering watsonx.ai project..."
TOKEN=$(ibmcloud iam oauth-tokens --output json | jq -r '.iam_token' | awk '{print $2}')
PROJECT_DATA=$(curl -s -X GET "https://api.dataplatform.cloud.ibm.com/v2/projects" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json")
PROJECT_ID=$(echo "$PROJECT_DATA" | jq -r '.resources[0].metadata.guid')

if [ -z "$PROJECT_ID" ] || [ "$PROJECT_ID" == "null" ]; then
    echo "❌ No watsonx.ai project found."
    exit 1
fi

echo "✅ Found Project ID: $PROJECT_ID"

# 7. Create/Get IBM API Key
echo "🔑 Ensuring IBM API Key exists..."
API_KEY_NAME="watsontax-api-key"
API_KEY_FILE=".ibm_api_key.json"

if [ ! -f "$API_KEY_FILE" ]; then
    echo "➕ Creating new API Key: $API_KEY_NAME"
    ibmcloud iam api-key-create "$API_KEY_NAME" -d "WatsonTax application key" --file "$API_KEY_FILE" --output json
fi

IBM_API_KEY=$(cat "$API_KEY_FILE" | jq -r '.apikey')

# 8. Update .env
echo "📝 Updating .env file..."
ENV_FILE=".env"
if [ ! -f "$ENV_FILE" ]; then
    echo "❌ .env file not found."
    exit 1
fi

cp "$ENV_FILE" "$ENV_FILE.bak"

# Function to update or append env var
update_env() {
    local key=$1
    local value=$2
    if grep -q "^$key=" "$ENV_FILE"; then
        sed -i "s|^$key=.*|$key=\"$value\"|" "$ENV_FILE"
    else
        echo "$key=\"$value\"" >> "$ENV_FILE"
    fi
}

update_env "WATSONX_API_KEY" "$IBM_API_KEY"
update_env "WATSONX_PROJECT_ID" "$PROJECT_ID"
update_env "IBM_COS_ACCESS_KEY" "$COS_ACCESS_KEY"
update_env "IBM_COS_SECRET_KEY" "$COS_SECRET_KEY"
update_env "IBM_COS_BUCKET" "watsontax-uploads"
update_env "WATSONX_ORCHESTRATE_URL" "https://api.jp-tok.watsonx-orchestrate.cloud.ibm.com"

echo "✨ Provisioning complete! Your .env has been updated."
