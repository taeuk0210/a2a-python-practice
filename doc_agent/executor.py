from a2a.server.agent_execution import AgentExecutor
from a2a.server.agent_execution.context import RequestContext
from a2a.server.events.event_queue_v2 import EventQueue
from a2a.server.tasks import TaskUpdater
from a2a.types import Part, Task, TaskState, InternalError

from doc_agent.types import DocAgentRequest
from doc_agent.agent import DocAgent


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
                if res.status == "WORKING":
                    await updater.update_status(
                        TaskState.TASK_STATE_WORKING,
                        updater.new_agent_message([Part(text=res.message)]),
                    )
                    continue

                elif res.status == "INPUT_REQUIRED":
                    await updater.update_status(
                        TaskState.TASK_STATE_INPUT_REQUIRED,
                        updater.new_agent_message([Part(text=res.message)]),
                    )

                elif res.status == "FAILED":
                    await updater.update_status(
                        TaskState.TASK_STATE_FAILED,
                        updater.new_agent_message([Part(text=res.message)]),
                    )

                else:
                    await updater.add_artifact([Part(text=res.message)])
                    await updater.complete()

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
