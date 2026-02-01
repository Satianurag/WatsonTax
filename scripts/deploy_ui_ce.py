import subprocess
import os

def run_cmd(cmd):
    print(f"Executing: {' '.join(cmd)}")
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print(f"Error: {result.stderr}")
    return result.stdout

def deploy():
    # 1. Load env vars
    env_vars = []
    with open(".env", "r") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if "=" in line:
                key, value = line.split("=", 1)
                key = key.strip()
                if key == "PORT":
                    continue
                value = value.strip('"').strip("'")
                if key and value:
                    env_vars.extend(["--env", f"{key}={value}"])

    namespace = "watsontax-frontend-1769955725"
    image_name = f"us.icr.io/{namespace}/watsontax-app:latest"
    
    cmd = [
        "ibmcloud", "ce", "app", "create",
        "--name", "watsontax-frontend",
        "--image", image_name,
        "--build-source", ".",
        "--port", "3000",
        "--min", "0",
        "--max", "1",
        "--memory", "1G",
        "--cpu", "0.5",
        "--registry-secret", "icr-secret"
    ]
    cmd.extend(env_vars)
    
    print("Starting Code Engine deployment (this will take a few minutes for build)...")
    output = run_cmd(cmd)
    print(output)

if __name__ == "__main__":
    deploy()
