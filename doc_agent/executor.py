from a2a.server.agent_execution import AgentExecutor
from a2a.server.agent_execution.context import RequestContext
from a2a.server.events.event_queue_v2 import EventQueue
from a2a.server.tasks import TaskUpdater
from a2a.types import Part, Task, TaskState, InternalError
from a2a.helpers import new_data_part

from doc_agent.agent import DocAgent
from doc_agent.types import DocAgentRequest

STATUS = {
    "AUTH_REQUIRED": TaskState.TASK_STATE_AUTH_REQUIRED,
    "CANCELED": TaskState.TASK_STATE_CANCELED,
    "COMPLETED": TaskState.TASK_STATE_COMPLETED,
    "FAILED": TaskState.TASK_STATE_FAILED,
    "INPUT_REQUIRED": TaskState.TASK_STATE_INPUT_REQUIRED,
    "REJECTED": TaskState.TASK_STATE_REJECTED,
    "SUBMITTED": TaskState.TASK_STATE_SUBMITTED,
    "UNSPECIFIED": TaskState.TASK_STATE_UNSPECIFIED,
    "WORKING": TaskState.TASK_STATE_WORKING,
}


class DocAgentExecutor(AgentExecutor):
    def __init__(self, agent: DocAgent):
        self.agent = agent

    async def execute(self, context: RequestContext, event_queue: EventQueue):
        if not context.current_task:
            await event_queue.enqueue_event(
                Task(
                    id=context.task_id,
                    context_id=context.context_id,
                    status={"state": TaskState.TASK_STATE_SUBMITTED},
                    history=[context.message],
                )
            )

        updater = TaskUpdater(
            event_queue=event_queue,
            task_id=context.task_id,
            context_id=context.context_id,
        )

        request = DocAgentRequest(
            context_id=context.context_id, user_input=context.get_user_input()
        )
        try:
            async for res in self.agent.astream(request):
                status = STATUS[res["status"]]
                if status == TaskState.TASK_STATE_WORKING:
                    await updater.update_status(
                        status,
                        updater.new_agent_message([new_data_part(res)]),
                    )
                    continue

                elif status == TaskState.TASK_STATE_COMPLETED:
                    await updater.add_artifact([new_data_part(res)])
                    await updater.complete()

                else:
                    await updater.update_status(
                        status,
                        updater.new_agent_message([new_data_part(res)]),
                    )

                break

        except Exception as e:
            raise InternalError() from e
        return

    async def cancel(self, context: RequestContext, event_queue: EventQueue) -> None:
        try:
            updater = TaskUpdater(
                event_queue=event_queue,
                task_id=context.task_id,
                context_id=context.context_id,
            )
            await updater.cancel()

        except Exception as e:
            raise InternalError() from e
