/** @jsxImportSource @opentui/solid */
import { Plugin } from "@opencode/plugin/tui"
import { createSignal, onCleanup, Show } from "solid-js"
import { statusLine, waitingLine, type Snapshot } from "./status"

// Thin adapter: all logic lives in the status module. This only reads the viewed session's stored
// messages and pending permission requests and questions, ticks once per second and renders the
// line. The line lives in the prompt footer; while the turn is waiting on the user it is also shown
// above the composer, because opencode hides the footer behind the permission or question dialog.
export default Plugin.define({
  id: "opencode-timestamp",
  setup(context) {
    const snapshot = (sessionID: string): Snapshot => {
      const session = context.data.session
      return {
        messages: session.message.list(sessionID),
        pending: [
          ...(session.permission.list(sessionID) ?? []).map((request) => ({ toolCallID: request.source?.id })),
          ...(session.form.list(sessionID) ?? []).map(() => ({})),
        ],
      }
    }

    const Line = (props: { sessionID: string | undefined; format: typeof statusLine }) => {
      const [now, setNow] = createSignal(Date.now())
      const timer = setInterval(() => setNow(Date.now()), 1000)
      onCleanup(() => clearInterval(timer))

      const line = () => {
        if (!props.sessionID) return undefined
        return props.format(snapshot(props.sessionID), now())
      }

      return (
        <Show when={line()}>
          {(text) => (
            <box flexShrink={0}>
              <text fg={context.theme.text.muted} wrapMode="none">
                {text()}
              </text>
            </box>
          )}
        </Show>
      )
    }

    context.ui.slot({
      append: "prompt.footer.status",
      render: (input) => <Line sessionID={input.sessionID} format={statusLine} />,
    })
    context.ui.slot({
      append: "session.composer.top",
      render: (input) => <Line sessionID={input.sessionID} format={waitingLine} />,
    })
  },
})
