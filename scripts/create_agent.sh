#!/bin/bash
if [[ "$1" == "--diagnostic" ]]; then
    echo "🔍 Starting diagnostic check for account freeze..."
    [ -f .env ] && source .env
    TOKEN_RESPONSE=$(curl -s -X POST "https://iam.cloud.ibm.com/identity/token" -d "grant_type=urn:ibm:params:oauth:grant-type:apikey&apikey=$WATSONX_API_KEY")
    TOKEN=$(echo "$TOKEN_RESPONSE" | jq -r .access_token)
    
    if [ "$TOKEN" == "null" ]; then
        echo "❌ FAILED: Invalid API Key or IAM error."
        echo "Response: $TOKEN_RESPONSE"
        exit 1
    fi

    # Extract account info from token payload (2nd part of JWT)
    PAYLOAD=$(echo "$TOKEN" | cut -d. -f2)
    # Add padding if needed for base64
    while [ $(( ${#PAYLOAD} % 4 )) -ne 0 ]; do PAYLOAD="${PAYLOAD}="; done
    FROZEN=$(echo "$PAYLOAD" | base64 -d 2>/dev/null | jq -r .account.frozen)

    echo "--------------------------------------------------"
    echo "IMS Account: 2999360"
    echo "BSS Account: ef1a6e56689641faaf77bb9b30036e6a"
    echo "Internal Frozen Status: $FROZEN"
    echo "--------------------------------------------------"
    echo "Testing Orchestrate API (jp-tok)..."
    RESP_CODE=$(curl -s -o /dev/null -w "%{http_code}" -X GET "https://api.jp-tok.watson-orchestrate.cloud.ibm.com/v1/orchestrate/tools" -H "Authorization: Bearer $TOKEN")
    echo "HTTP Status Code: $RESP_CODE"
    
    if [ "$RESP_CODE" == "500" ]; then
        echo "⚠️  Confirmed: Server returned 500. This account is globally frozen."
    elif [ "$RESP_CODE" == "200" ]; then
        echo "✅ Success: API is working!"
    fi
    exit 0
fi
# WatsonTax Agent - Automated Deployment Entry Point

set -e

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VENV_DIR="$PROJECT_ROOT/.venv_agent"

echo "🚀 Starting Automated WatsonTax Agent Deployment..."

# 1. Setup/Activate Python Environment
if [ ! -d "$VENV_DIR" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv "$VENV_DIR"
fi

source "$VENV_DIR/bin/activate"

# 2. Install Dependencies
echo "⬇️ Ensuring dependencies are installed..."
pip install -q ibm-watsonx-orchestrate python-dotenv httpx pyyaml

# 3. Load Environment Variables
if [ -f "$PROJECT_ROOT/.env" ]; then
    set -a
    source "$PROJECT_ROOT/.env"
    set +a
else
    echo "⚠️ .env file not found! Please run Phase 2 scripts first."
    exit 1
fi

# 4. Execute Deployment
echo "🛠️ Running Python Deployment Engine..."
python3 "$PROJECT_ROOT/scripts/deploy_agent_v3.py"

echo ""
echo "✨ Automation flow finished."
echo "Note: If the agent failed to deploy with a 500 error, please check if your IBM Cloud account is in a 'FROZEN' state."
