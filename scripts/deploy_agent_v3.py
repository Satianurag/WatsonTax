import os
import yaml
import json
import asyncio
import zipfile
import tempfile
import logging
import httpx
from pathlib import Path
from ibm_cloud_sdk_core.authenticators import IAMAuthenticator
from ibm_watsonx_orchestrate.client.tools.tool_client import ToolClient
from ibm_watsonx_orchestrate.client.agents.agent_client import AgentClient
from ibm_watsonx_orchestrate.agent_builder.tools.openapi_tool import create_openapi_json_tools_from_uri
from ibm_watsonx_orchestrate.agent_builder.agents import Agent
from ibm_watsonx_orchestrate.utils.utils import yaml_safe_load

# Setup logging
logging.basicConfig(level=logging.INFO, format='%(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

async def get_token(api_key):
    logger.info("Retrieving IAM Token...")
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

def create_tool_artifact(openapi_path):
    logger.info(f"Creating tool artifact zip from {openapi_path}...")
    tmp_dir = tempfile.mkdtemp()
    zip_path = os.path.join(tmp_dir, "artifact.zip")
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zipf:
        zipf.write(openapi_path, arcname=os.path.basename(openapi_path))
        zipf.writestr("bundle-format", "2.0.0\n")
    return zip_path

def get_attr_or_item(obj, key):
    if isinstance(obj, dict):
        return obj.get(key)
    return getattr(obj, key, None)

async def main():
    # 1. Load Environment
    dotenv_path = Path(__file__).parent.parent / ".env"
    if dotenv_path.exists():
        from dotenv import load_dotenv
        load_dotenv(dotenv_path)
    
    api_key = os.getenv("WATSONX_API_KEY")
    base_url = os.getenv("WATSONX_ORCHESTRATE_URL")
    
    if not api_key:
        logger.error("WATSONX_API_KEY not found in environment.")
        return
    if not base_url:
        logger.error("WATSONX_ORCHESTRATE_URL not found in environment.")
        return

    # 2. Handle Auth & Initialize Clients
    if "instances/" in base_url or api_key.startswith("azE"):
        logger.info("Detected MCSP V1/Trial credentials. Authenticating via legacy IAM...")
        from ibm_cloud_sdk_core.authenticators import MCSPAuthenticator
        # V1 URL for trial/SAAS accounts
        url = "https://iam.platform.saas.ibm.com"
        authenticator = MCSPAuthenticator(
            apikey=api_key,
            url=url
        )
        token = authenticator.token_manager.get_token()
    else:
        logger.info("Using standard IAM authentication...")
        token = await get_token(api_key)
        
    tool_client = ToolClient(base_url=base_url, api_key=token)
    agent_client = AgentClient(base_url=base_url, api_key=token)

    # 3. Import Tools from OpenAPI
    openapi_file = str(Path(__file__).parent.parent / "watsontax-api.yaml")
    logger.info(f"Importing tools from {openapi_file}...")
    tools = await create_openapi_json_tools_from_uri(openapi_file)
    
    tool_name_to_id = {}
    
    artifact_zip = create_tool_artifact(openapi_file)

    for tool_obj in tools:
        spec = tool_obj.__tool_spec__
        name = spec.name
        logger.info(f"Processing tool: {name}")
        
        # Check if exists
        existing = tool_client.get_draft_by_name(name)
        tool_spec_dict = spec.model_dump(mode='json', exclude_unset=True, exclude_none=True, by_alias=True)
        
        if existing:
            tool_id = get_attr_or_item(existing[0], "id")
            logger.info(f"Updating existing tool {name} (ID: {tool_id})...")
            tool_client.update(tool_id, tool_spec_dict)
        else:
            logger.info(f"Creating new tool {name}...")
            resp = tool_client.create(tool_spec_dict)
            tool_id = get_attr_or_item(resp, "id")
        
        # Upload artifact
        logger.info(f"Uploading artifact for tool {name}...")
        tool_client.upload_tools_artifact(tool_id, artifact_zip)
        tool_name_to_id[name] = tool_id

    # 4. Import/Update Agent
    agent_def_path = str(Path(__file__).parent.parent / "agent_definition.yaml")
    logger.info(f"Loading agent definition from {agent_def_path}...")
    agent_obj = Agent.from_spec(agent_def_path)
    
    # Resolve tool names to IDs
    logger.info("Resolving tool names to IDs in agent spec...")
    resolved_tools = []
    for tname in agent_obj.tools:
        if tname in tool_name_to_id:
            resolved_tools.append(tool_name_to_id[tname])
        else:
            # Try to fetch from server if not in current import
            logger.info(f"Searching for existing tool {tname} on server...")
            server_tools = tool_client.get_draft_by_name(tname)
            if server_tools:
                resolved_tools.append(get_attr_or_item(server_tools[0], "id"))
            else:
                logger.error(f"Could not resolve tool: {tname}")
                return
    
    agent_obj.tools = resolved_tools
    agent_spec_dict = agent_obj.model_dump(mode='json', exclude_unset=True, exclude_none=True, by_alias=True)
    
    # Check if agent exists
    existing_agents = agent_client.get_draft_by_name(agent_obj.name)
    if existing_agents:
        agent_id = get_attr_or_item(existing_agents[0], "id")
        logger.info(f"Updating existing agent {agent_obj.name} (ID: {agent_id})...")
        agent_client.update(agent_id, agent_spec_dict)
    else:
        logger.info(f"Creating new agent {agent_obj.name}...")
        resp = agent_client.create(agent_spec_dict)
        agent_id = get_attr_or_item(resp, "id")

    # 5. Deploy Agent
    logger.info(f"Retrieving environments for agent {agent_id}...")
    envs = agent_client.get_environments_for_agent(agent_id)
    live_env = next((e for e in envs if get_attr_or_item(e, "name") == "live"), None)
    
    if not live_env:
        logger.error("Live environment not found for this tenant.")
        return
    
    live_env_id = get_attr_or_item(live_env, "id")
    logger.info(f"Deploying agent to live environment (ID: {live_env_id})...")
    status = agent_client.deploy(agent_id, live_env_id)
    
    if status:
        logger.info("✅ Agent successfully deployed to LIVE!")
    else:
        logger.error("❌ Agent deployment failed.")

if __name__ == "__main__":
    asyncio.run(main())
