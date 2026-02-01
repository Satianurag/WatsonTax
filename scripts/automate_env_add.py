import pexpect
import os
import sys

def automate_env_add():
    api_key = os.getenv("WATSONX_API_KEY")
    url = os.getenv("WATSONX_ORCHESTRATE_URL")
    venv_python = sys.executable
    venv_bin = os.path.dirname(venv_python)
    orchestrate_cmd = os.path.join(venv_bin, "orchestrate")

    if not api_key or not url:
        print("❌ Error: WATSONX_API_KEY or WATSONX_ORCHESTRATE_URL not set in environment.")
        sys.exit(1)

    print(f"⚙️ Running: {orchestrate_cmd} env add --name saas --url {url} --type ibm_iam --activate")
    
    # Spawn the command
    child = pexpect.spawn(f"{orchestrate_cmd} env add --name saas --url {url} --type ibm_iam --activate", encoding='utf-8')
    child.logfile = sys.stdout

    try:
        # Wait for the API key prompt
        index = child.expect(['Please enter WXO API key:', pexpect.EOF, pexpect.TIMEOUT], timeout=30)
        
        if index == 0:
            child.sendline(api_key)
            child.expect(pexpect.EOF)
        elif index == 1:
            print("\n✅ Command finished early (maybe env was already configured).")
        else:
            print("\n❌ Timeout waiting for API key prompt.")
            sys.exit(1)
            
    except Exception as e:
        print(f"\n❌ Automation failed: {e}")
        sys.exit(1)

    print("\n✅ Environment configured successfully.")

if __name__ == "__main__":
    automate_env_add()
