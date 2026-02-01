
import os
import sys
import requests
import json

def check_account(api_key):
    print(f"--- IBM Cloud Account Diagnostic ---")
    
    # 1. Get IAM Token
    print("Step 1: Authenticating with IAM...")
    iam_url = "https://iam.cloud.ibm.com/identity/token"
    iam_headers = {
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept": "application/json"
    }
    iam_data = {
        "grant_type": "urn:ibm:params:oauth:grant-type:apikey",
        "apikey": api_key
    }
    
    try:
        resp = requests.post(iam_url, headers=iam_headers, data=iam_data)
        if resp.status_code != 200:
            print(f"❌ IAM Authentication Failed: {resp.status_code}")
            print(resp.text)
            return
        
        token = resp.json().get("access_token")
        print("✅ Authentication Successful.")
    except Exception as e:
        print(f"❌ Error during authentication: {e}")
        return

    # 2. Check Account Status
    print("\nStep 2: Fetching Account Details...")
    accounts_url = "https://accounts.cloud.ibm.com/coe/v2/accounts"
    auth_headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/json"
    }
    
    try:
        resp = requests.get(accounts_url, headers=auth_headers)
        if resp.status_code != 200:
            print(f"❌ Failed to fetch accounts: {resp.status_code}")
            print(resp.text)
            return
        
        accounts = resp.json().get("resources", [])
        if not accounts:
            print("⚠️ No accounts found associated with this API key.")
            return

        for acc in accounts:
            acc_id = acc.get("metadata", {}).get("guid")
            acc_name = acc.get("entity", {}).get("name")
            acc_state = acc.get("entity", {}).get("state")
            acc_frozen = acc.get("entity", {}).get("frozen", False)
            
            print(f"\nAccount: {acc_name} ({acc_id})")
            print(f"State: {acc_state}")
            print(f"Frozen Status: {'❄️ FROZEN' if acc_frozen else '🔥 ACTIVE'}")
            
            if acc_frozen:
                print("⚠️  Warning: This account is currently frozen and will block Orchestrate/ML deployments.")
            else:
                print("✅ Account is ready for deployment.")
                
    except Exception as e:
        print(f"❌ Error fetching account details: {e}")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python3 scripts/diagnostic_account.py <YOUR_API_KEY>")
        sys.exit(1)
    
    check_account(sys.argv[1])
