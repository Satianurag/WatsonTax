import os
import asyncio
import httpx
import logging
from pathlib import Path
from dotenv import load_dotenv
from ibm_watsonx_orchestrate.client.agents.agent_client import AgentClient
from ibm_watsonx_orchestrate.client.chat.run_client import RunClient
from ibm_watsonx_orchestrate.client.threads.threads_client import ThreadsClient

# Setup logging
logging.basicConfig(level=logging.INFO, format='%(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

async def get_token(api_key):
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            "https://iam.cloud.ibm.com/identity/token",
            data={
                "grant_type": "urn:ibm:params:oauth:grant-type:apikey",
                "apikey": api_key
            }
        )
        resp.raise_for_status()
        return resp.json()["access_token"]

async def main():
    # 1. Load Environment
    dotenv_path = Path(__file__).parent.parent / ".env"
    load_dotenv(dotenv_path)
    
    api_key = os.getenv("WATSONX_API_KEY")
    base_url = "https://api.jp-tok.watson-orchestrate.cloud.ibm.com"
    agent_name = "WatsonTax Agent"

    if not api_key:
        logger.error("WATSONX_API_KEY not found.")
        return

    # 2. Authenticate
    try:
        token = await get_token(api_key)
    except Exception as e:
        logger.error(f"Authentication failed: {e}")
        return

    # 3. Initialize Clients
    agent_client = AgentClient(base_url=base_url, api_key=token)
    run_client = RunClient(base_url=base_url, api_key=token)
    threads_client = ThreadsClient(base_url=base_url, api_key=token)

    # 4. Find Agent
    logger.info(f"Looking for agent: {agent_name}")
    agents = agent_client.get_draft_by_name(agent_name)
    if not agents:
        logger.error(f"Agent '{agent_name}' not found. Did you run create_agent.sh?")
        return
    
    agent_id = agents[0]["id"]
    logger.info(f"Found Agent ID: {agent_id}")

    # 5. Start Conversation
    logger.info("Sending test message to agent...")
    try:
        run_response = run_client.create_run(
            message="Hello! Can you help me with my taxes?",
            agent_id=agent_id
        )
        thread_id = run_response.get("thread_id")
        run_id = run_response.get("run_id")
        logger.info(f"Run started. Thread: {thread_id}, Run: {run_id}")

        # 6. Wait for completion
        logger.info("Waiting for agent to respond...")
        final_status = run_client.wait_for_run_completion(run_id)
        
        if final_status.get("status") == "completed":
            # 7. Fetch messages
            messages = threads_client.get_thread_messages(thread_id)
            # Handle list or dict response
            msgs = messages if isinstance(messages, list) else messages.get("messages", [])
            
            for msg in reversed(msgs):
                if msg.get("role") == "assistant":
                    content = msg.get("content", [])
                    print("\n--- Agent Response ---")
                    if isinstance(content, list):
                        for item in content:
                            if item.get("type") == "text":
                                print(item.get("text", {}).get("value", ""))
                    else:
                        print(content)
                    print("----------------------\n")
                    break
        else:
            logger.error(f"Run failed with status: {final_status.get('status')}")
            if "error" in final_status:
                logger.error(f"Error detail: {final_status['error']}")

    except Exception as e:
        logger.error(f"Failed to interact with agent: {e}")
        logger.info("Note: This is expected if the account is still FROZEN.")

if __name__ == "__main__":
    asyncio.run(main())
