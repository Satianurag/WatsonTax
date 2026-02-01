#!/bin/bash
set -euo pipefail

echo "🔍 Searching for watsonx Orchestrate service instance..."

# List all service instances in loose json format to find relevant ones
# We look for 'orchestrate' in the name or service ID.
INSTANCES=$(ibmcloud resource service-instances --output json)

# Try to find an instance with "orchestrate" in the name or service plan
# Note: The service name for Orchestrate is often 'watsonx-orchestrate' or similar.
ORCH_GUID=$(echo "$INSTANCES" | jq -r '.[] | select(.name | test("orchestrate"; "i")) | .guid' | head -n 1)

if [ -z "$ORCH_GUID" ] || [ "$ORCH_GUID" == "null" ]; then
    echo "❌ No watsonx Orchestrate instance found."
    echo "dumping instances names:"
    echo "$INSTANCES" | jq -r '.[].name'
    exit 1
fi

echo "✅ Found Instance GUID: $ORCH_GUID"

# Extract Region
REGION=$(echo "$INSTANCES" | jq -r ".[] | select(.guid == \"$ORCH_GUID\") | .region_id")

# Public ADK API endpoint format: https://api.<region>.watson-orchestrate.cloud.ibm.com
NEW_URL="https://api.${REGION}.watson-orchestrate.cloud.ibm.com"

echo "🔗 Found API Endpoint: $NEW_URL"

# Update .env
ENV_FILE=".env"
if grep -q "WATSONX_ORCHESTRATE_URL=" "$ENV_FILE"; then
    sed -i "s|WATSONX_ORCHESTRATE_URL=.*|WATSONX_ORCHESTRATE_URL=\"$NEW_URL\"|" "$ENV_FILE"
else
    echo "WATSONX_ORCHESTRATE_URL=\"$NEW_URL\"" >> "$ENV_FILE"
fi

echo "📝 Updated .env with valid URL."
