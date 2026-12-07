/** @jsxImportSource @opentui/solid */
import { Plugin } from "@opencode/plugin/tui"
import { createSignal, onCleanup, Show } from "solid-js"
import { statusLine } from "./status"

// Thin adapter: all logic lives in the status module. This only reads the viewed session's stored
// messages, ticks once per second and renders the line into the prompt footer.
export default Plugin.define({
  id: "opencode-timestamp",
  setup(context) {
    context.ui.slot({
      append: "prompt.footer.status",
      render: (input) => {
        const [now, setNow] = createSignal(Date.now())
        const timer = setInterval(() => setNow(Date.now()), 1000)
        onCleanup(() => clearInterval(timer))

        const line = () => {
          const sessionID = input.sessionID
          if (!sessionID) return undefined
          return statusLine({ messages: context.data.session.message.list(sessionID) }, now())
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
      },
    })
  },
})
