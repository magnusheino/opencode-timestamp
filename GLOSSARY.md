# opencode-timestamp

An opencode plugin that shows when the agent last produced output for the user, so the user can tell how long the agent has been waiting for the next prompt.

## Language

**Turn**:
Everything the agent does from the moment the user sends a prompt until the agent hands control back, whether it succeeded, failed or was interrupted.
_Avoid_: Run, execution, response

**Start time**:
The wall-clock time at which a turn started, when the user sent its first prompt.
_Avoid_: Begin time, created

**Finish time**:
The wall-clock time at which a turn ended.
_Avoid_: Timestamp (too vague), completed

**Turn duration**:
How long a turn took, from start to finish time.
_Avoid_: Runtime, elapsed

**Waiting**:
The state of a turn that is blocked on the user, for example on a permission request or a question from the agent, before the turn has ended.
_Avoid_: Paused, blocked, idle (idle is only after a turn ends)

**Idle time**:
The time elapsed since the latest finish time without the user sending a new prompt.
_Avoid_: Wait time, inactivity
