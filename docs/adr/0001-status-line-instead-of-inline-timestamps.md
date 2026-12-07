# Status line instead of inline timestamps

We show the latest finish time, turn duration and a live idle time in the TUI's `prompt.footer.status` slot. We do not stamp each message in the transcript. The opencode V2 plugin API (2.4.x) has no per-message TUI slot and no hook that rewrites assistant text. The V1 `experimental.text.complete` has no V2 equivalent. Inline timestamps would therefore need a fork of opencode or an upstream change.

## Considered Options

- **Stamp user prompts via the `prompt` hook.** Rejected because the edit becomes the persisted prompt and is sent to the model. That costs tokens and invites the model to comment on the times.
- **Upstream PR or fork adding per-message times.** Rejected for now as out of scope. Revisit this if opencode adds a per-message slot.

## Consequences

Only the latest turn of the open session is visible at a glance. Times of earlier turns are still available in opencode's own timeline dialog.

While a turn is waiting on the user, opencode replaces the composer and its footer with the permission or question dialog, which hides the status line. During that time the same line is also shown in the `session.composer.top` slot, just above the dialog. It is shown there only while something is pending, so the normal view keeps a single line.
