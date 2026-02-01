import os
import sys
from ibm_cloud_sdk_core.authenticators import MCSPAuthenticator, MCSPV2Authenticator, IAMAuthenticator

# Read credentials from .env
apikey = None
wxo_url = None
try:
    with open(".env", "r") as f:
        for line in f:
            if "WATSONX_API_KEY=" in line:
                apikey = line.split("=")[1].strip().strip('"')
            if "WATSONX_ORCHESTRATE_URL=" in line:
                wxo_url = line.split("=")[1].strip().strip('"')
except Exception as e:
    print(f"Error reading .env: {e}")
    sys.exit(1)

if not apikey or not wxo_url:
    print("Missing credentials in .env")
    sys.exit(1)

instance_id = wxo_url.split("instances/")[1]
print(f"Testing with Instance ID: {instance_id}")

def test_auth(name, authenticator):
    print(f"--- Testing {name} ---")
    try:
        token = authenticator.token_manager.get_token()
        print(f"✅ {name} Success! Token (prefix): {token[:20]}...")
        return True
    except Exception as e:
        print(f"❌ {name} Failed: {e}")
        return False

# 1. MCSP V1 (Legacy Saas IAM)
test_auth("MCSP V1", MCSPAuthenticator(apikey=apikey, url="https://iam.platform.saas.ibm.com"))

# 2. MCSP V2 (Services scope - what SDK usually does)
test_auth("MCSP V2 (services)", MCSPV2Authenticator(apikey=apikey, url="https://account-iam.platform.saas.ibm.com", scope_collection_type="services", scope_id=instance_id))

# 3. MCSP V2 (Instances scope)
test_auth("MCSP V2 (instances)", MCSPV2Authenticator(apikey=apikey, url="https://account-iam.platform.saas.ibm.com", scope_collection_type="instances", scope_id=instance_id))

# 4. Global IAM (Just in case)
test_auth("Global IAM", IAMAuthenticator(apikey=apikey))
