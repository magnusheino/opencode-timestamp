export interface Message {
  readonly type: string
  readonly time: { readonly created: number }
}

export interface Snapshot {
  readonly messages: readonly Message[]
}

export function statusLine(snapshot: Snapshot, now: number): string | undefined {
  const { messages } = snapshot
  // opencode appends an "idle" message at the instant a turn ends.
  const finishIndex = messages.findLastIndex((message) => message.type === "idle")
  if (finishIndex === -1) return undefined
  // A prompt after the latest finish means a new turn is in progress.
  if (messages.findLastIndex((message) => message.type === "user") > finishIndex) return undefined
  const previousFinishIndex = messages.findLastIndex(
    (message, index) => index < finishIndex && message.type === "idle",
  )
  const promptIndex = messages.findIndex(
    (message, index) => index > previousFinishIndex && index < finishIndex && message.type === "user",
  )
  if (promptIndex === -1) return undefined
  const finishTime = messages[finishIndex]!.time.created
  const duration = finishTime - messages[promptIndex]!.time.created
  return `done ${clockTime(finishTime)} · ${turnDuration(duration)} · idle ${idleTime(now - finishTime)}`
}

const pad = (value: number) => String(value).padStart(2, "0")

function clockTime(time: number) {
  const date = new Date(time)
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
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
