// How a turn ended, as opencode stores it on the "idle" message.
export type Outcome = "succeeded" | "failed" | "interrupted"

export interface Message {
  readonly type: string
  // Only "idle" messages carry an outcome.
  readonly outcome?: Outcome
  readonly time: { readonly created: number }
}

export interface Snapshot {
  readonly messages: readonly Message[]
}

export function statusLine(snapshot: Snapshot, now: number): string | undefined {
  const { messages } = snapshot
  // opencode appends an "idle" message at the instant a turn ends.
  const finishIndex = messages.findLastIndex((message) => message.type === "idle")
  // A prompt after the latest finish means a new turn is in progress.
  const runningStartTime = startTime(messages, finishIndex, messages.length)
  if (runningStartTime !== undefined) {
    return `started ${displayTime(runningStartTime, now)} · ${turnDuration(now - runningStartTime)}`
  }
  if (finishIndex === -1) return undefined
  const previousFinishIndex = messages.findLastIndex(
    (message, index) => index < finishIndex && message.type === "idle",
  )
  const finishedStartTime = startTime(messages, previousFinishIndex, finishIndex)
  if (finishedStartTime === undefined) return undefined
  const finish = messages[finishIndex]!
  const finishTime = finish.time.created
  return `${outcomeLabel[finish.outcome ?? "succeeded"]} ${displayTime(finishTime, now)} · ${turnDuration(finishTime - finishedStartTime)} · idle ${idleTime(now - finishTime)}`
}

const outcomeLabel: Record<Outcome, string> = { succeeded: "done", failed: "failed", interrupted: "interrupted" }

// A turn starts at its first prompt; later prompts in the same turn do not restart it.
function startTime(messages: readonly Message[], afterIndex: number, beforeIndex: number) {
  const index = messages.findIndex(
    (message, index) => index > afterIndex && index < beforeIndex && message.type === "user",
  )
  return index === -1 ? undefined : messages[index]!.time.created
}

const pad = (value: number) => String(value).padStart(2, "0")

// Fixed English names, so the line looks the same whatever the user's locale.
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// A time of day, prefixed with a short date when it is not today.
function displayTime(time: number, now: number) {
  const date = new Date(time)
  const clock = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  if (date.toDateString() === new Date(now).toDateString()) return clock
  return `${months[date.getMonth()]} ${date.getDate()} ${clock}`
}

function turnDuration(ms: number) {
  const seconds = Math.floor(Math.max(0, ms) / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  if (hours > 0) return `${hours}h${pad(minutes % 60)}m${pad(seconds % 60)}s`
  if (minutes > 0) return `${minutes}m${pad(seconds % 60)}s`
  return `${seconds}s`
}

function idleTime(ms: number) {
  const seconds = Math.floor(Math.max(0, ms) / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  if (seconds < 60) return `${seconds}s`
  if (minutes < 60) return `${minutes}m`
  if (hours < 24) return `${hours}h${minutes % 60}m`
  return `${days}d${hours % 24}h`
}
