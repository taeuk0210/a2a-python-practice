import os
import sys
import logging
from dotenv import load_dotenv

import click
import httpx
import uvicorn
from uvicorn.logging import DefaultFormatter
from fastapi import FastAPI
from a2a.server.routes import create_agent_card_routes, create_jsonrpc_routes
from a2a.server.request_handlers import DefaultRequestHandler
from a2a.server.tasks import (
    BasePushNotificationSender,
    InMemoryTaskStore,
    InMemoryPushNotificationConfigStore,
)

from doc_agent.agent import DocAgent
from doc_agent.executor import DocAgentExecutor
from doc_agent.routes import router

load_dotenv()

DOC_AGENT_HOST = os.environ["DOC_AGENT_HOST"]
DOC_AGENT_PORT = os.environ["DOC_AGENT_PORT"]
DOC_AGENT_A2A_ENDPOINT = os.environ["DOC_AGENT_A2A_ENDPOINT"]


handler = logging.StreamHandler()
handler.setFormatter(
    DefaultFormatter(fmt="%(levelprefix)s %(message)s", use_colors=True)
)

logger = logging.getLogger()
logger.setLevel(logging.INFO)
logger.addHandler(handler)


@click.command()
@click.option("--host", "host", default=DOC_AGENT_HOST)
@click.option("--port", "port", default=DOC_AGENT_PORT)
def main(host: str, port: str):
    try:
        doc_agent = DocAgent()
        doc_agent_executor = DocAgentExecutor(doc_agent)

        httpx_client = httpx.AsyncClient()

        task_store = InMemoryTaskStore()

        push_config_store = InMemoryPushNotificationConfigStore()

        push_sender = BasePushNotificationSender(
            httpx_client=httpx_client,
            config_store=push_config_store,
        )

        request_handler = DefaultRequestHandler(
            agent_executor=doc_agent_executor,
            agent_card=doc_agent.agent_card,
            task_store=task_store,
            push_config_store=push_config_store,
            push_sender=push_sender,
        )

        routes = []
        routes.extend(
            create_agent_card_routes(
                agent_card=doc_agent.agent_card,
            )
        )
        routes.extend(
            create_jsonrpc_routes(
                request_handler=request_handler,
                rpc_url=DOC_AGENT_A2A_ENDPOINT,
            )
        )

        app = FastAPI(routes=routes)

        app.state.doc_agent = doc_agent

        app.include_router(router)

        uvicorn.run(app=app, host=host, port=int(port))

    except Exception as e:
        logger.error(f"An error occurred during server startup: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
