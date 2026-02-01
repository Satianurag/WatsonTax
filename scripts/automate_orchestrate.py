import pexpect
import os
import sys

def run_command(command_args):
    api_key = os.getenv("WATSONX_API_KEY")
    venv_python = sys.executable
    venv_bin = os.path.dirname(venv_python)
    orchestrate_cmd = os.path.join(venv_bin, "orchestrate")
    
    full_cmd = f"{orchestrate_cmd} {' '.join(command_args)}"
    print(f"🤖 Executing: {full_cmd}")

    child = pexpect.spawn(full_cmd, encoding='utf-8')
    child.logfile = sys.stdout

    while True:
        index = child.expect(['Please enter WXO API key:', pexpect.EOF, pexpect.TIMEOUT], timeout=60)
        
        if index == 0:
            if api_key:
                child.sendline(api_key)
            else:
                print("\n❌ Error: API key requested but WATSONX_API_KEY not set.")
                sys.exit(1)
        elif index == 1:
            # EOF reached
            break
        else:
            print("\n❌ Command timed out.")
            child.terminate()
            sys.exit(1)

    child.close()
    if child.exitstatus != 0:
        print(f"\n❌ Command failed with exit status {child.exitstatus}")
        sys.exit(child.exitstatus)
    
    print("\n✅ Command completed successfully.")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python automate_orchestrate.py <subcommand> [args...]")
        sys.exit(1)
    
    run_command(sys.argv[1:])
