import requests
import json

api_key = "84kkrcsaKGsPKJtMp82vDryYfEtdYCOUWDRXoRlY2-8g"

def get_token(api_key):
    resp = requests.post(
        "https://iam.cloud.ibm.com/identity/token",
        data={"grant_type": "urn:ibm:params:oauth:grant-type:apikey", "apikey": api_key}
    )
    return resp.json().get("access_token")

token = get_token(api_key)
if not token:
    print("Failed to get token")
    exit(1)

# List projects
resp = requests.get(
    "https://api.dataplatform.cloud.ibm.com/v2/projects",
    headers={"Authorization": f"Bearer {token}", "Accept": "application/json"}
)

if resp.status_code == 200:
    projects = resp.json().get("resources", [])
    print(f"Found {len(projects)} projects:")
    for p in projects:
        print(f"- {p['entity']['name']} ({p['metadata']['guid']})")
else:
    print(f"Failed to list projects: {resp.status_code}")
    print(resp.text)
