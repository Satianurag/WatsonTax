import os
import requests
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv("WATSONX_API_KEY")
project_id = os.getenv("WATSONX_PROJECT_ID")
url = os.getenv("WATSONX_URL")

def get_token(api_key):
    resp = requests.post(
        "https://iam.cloud.ibm.com/identity/token",
        data={
            "grant_type": "urn:ibm:params:oauth:grant-type:apikey",
            "apikey": api_key
        }
    )
    resp.raise_for_status()
    return resp.json()["access_token"]

try:
    token = get_token(api_key)
    # The models endpoint
    api_url = f"{url}/ml/v1/foundation_model_specs?version=2024-05-01"
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/json"
    }
    resp = requests.get(api_url, headers=headers)
    resp.raise_for_status()
    models = resp.json().get("resources", [])
    print(f"Found {len(models)} models.")
    for m in models:
        print(f"- {m.get('model_id')} ({m.get('short_description')})")
except Exception as e:
    print(f"Error: {e}")

