import { describe, expect, test } from "bun:test"
import { statusLine, type Message, type Outcome } from "./status"

// bunfig.toml preloads TZ=Europe/Stockholm, so local times below are CET (UTC+1) in December.
const today = "2026-12-07"
const yesterday = "2026-12-06"
const at = (local: string, day = today) => new Date(`${day}T${local}+01:00`).getTime()

const user = (local: string, day?: string): Message => ({ type: "user", time: { created: at(local, day) } })
const assistant = (local: string): Message => ({ type: "assistant", time: { created: at(local) } })
const idle = (local: string, outcome: Outcome = "succeeded", day?: string): Message => ({
  type: "idle",
  outcome,
  time: { created: at(local, day) },
})

describe("statusLine", () => {
  test("a brand-new session with no turns shows nothing", () => {
    expect(statusLine({ messages: [] }, at("14:00:00"))).toBeUndefined()
  })

  test("after a successful turn shows finish time, turn duration and idle time", () => {
    const messages = [user("13:59:58"), assistant("13:59:59"), idle("14:02:11")]
    expect(statusLine({ messages }, at("14:40:11"))).toBe("done 14:02:11 · 2m13s · idle 38m")
  })

  test("an interrupted turn says it was interrupted", () => {
    const messages = [user("13:59:58"), assistant("13:59:59"), idle("14:02:11", "interrupted")]
    expect(statusLine({ messages }, at("14:40:11"))).toBe("interrupted 14:02:11 · 2m13s · idle 38m")
  })

  test("a failed turn says it failed", () => {
    const messages = [user("13:59:58"), assistant("13:59:59"), idle("14:02:11", "failed")]
    expect(statusLine({ messages }, at("14:40:11"))).toBe("failed 14:02:11 · 2m13s · idle 38m")
  })

  test("only the latest turn counts", () => {
    const messages = [
      user("09:00:00"),
      assistant("09:00:01"),
      idle("09:30:00"),
      user("14:00:00"),
      assistant("14:00:01"),
      idle("14:00:42"),
    ]
    expect(statusLine({ messages }, at("14:01:00"))).toBe("done 14:00:42 · 42s · idle 18s")
  })

  describe("idle time", () => {
    const messages = [user("14:00:00"), idle("14:00:10")]
    const finish = at("14:00:10")
    const second = 1000
    const minute = 60 * second
    const hour = 60 * minute
    const day = 24 * hour

    test.each([
      [0, "14:00:10", "0s"],
      [59 * second, "14:00:10", "59s"],
      [60 * second, "14:00:10", "1m"],
      [59 * minute + 59 * second, "14:00:10", "59m"],
      [hour, "14:00:10", "1h0m"],
      [hour + 12 * minute, "14:00:10", "1h12m"],
      [23 * hour + 59 * minute + 59 * second, "Dec 7 14:00:10", "23h59m"],
      [day, "Dec 7 14:00:10", "1d0h"],
      [2 * day + 3 * hour + 59 * minute, "Dec 7 14:00:10", "2d3h"],
    ])("%p ms after the finish time shows %p and reads %p", (elapsed, shownFinish, expected) => {
      expect(statusLine({ messages }, finish + elapsed)).toBe(`done ${shownFinish} · 10s · idle ${expected}`)
    })
  })

  describe("turn duration", () => {
    test.each([
      ["13:00:00", "13:00:00", "0s"],
      ["13:00:00", "13:00:59", "59s"],
      ["13:00:00", "13:01:00", "1m00s"],
      ["13:00:00", "13:02:13", "2m13s"],
      ["13:00:00", "13:59:59", "59m59s"],
      ["13:00:00", "14:00:00", "1h00m00s"],
      ["13:00:00", "14:03:12", "1h03m12s"],
      ["09:00:00", "21:05:09", "12h05m09s"],
    ])("from a prompt at %s to a finish at %s reads %s", (start, finish, expected) => {
      const messages = [user(start), assistant(start), idle(finish)]
      expect(statusLine({ messages }, at(finish))).toBe(`done ${finish} · ${expected} · idle 0s`)
    })
  })

  test("a turn with several prompts spans from the first prompt", () => {
    const messages = [user("14:00:00"), assistant("14:00:01"), user("14:00:30"), assistant("14:00:31"), idle("14:01:05")]
    expect(statusLine({ messages }, at("14:01:05"))).toBe("done 14:01:05 · 1m05s · idle 0s")
  })

  describe("running turn", () => {
    test("shows the start time and the turn duration so far", () => {
      const messages = [user("14:00:00"), assistant("14:00:01"), idle("14:01:05"), user("14:05:00"), assistant("14:05:01")]
      expect(statusLine({ messages }, at("14:06:02"))).toBe("started 14:05:00 · 1m02s")
    })

    test("switches to done when the turn ends", () => {
      const running = [user("14:00:03"), assistant("14:00:04")]
      expect(statusLine({ messages: running }, at("14:00:20"))).toBe("started 14:00:03 · 17s")
      const finished = [...running, idle("14:00:21")]
      expect(statusLine({ messages: finished }, at("14:00:21"))).toBe("done 14:00:21 · 18s · idle 0s")
    })

    test("the first turn of a session is shown as running", () => {
      const messages = [user("14:00:03")]
      expect(statusLine({ messages }, at("14:00:03"))).toBe("started 14:00:03 · 0s")
    })

    test("a running turn with several prompts counts from the first prompt", () => {
      const messages = [idle("13:00:00"), user("14:00:03"), assistant("14:00:04"), user("14:00:30")]
      expect(statusLine({ messages }, at("14:01:05"))).toBe("started 14:00:03 · 1m02s")
    })

    test.each([
      ["14:00:59", "56s"],
      ["14:01:03", "1m00s"],
      ["15:00:02", "59m59s"],
      ["15:00:03", "1h00m00s"],
      ["15:03:15", "1h03m12s"],
    ])("at %s the turn duration so far reads %s", (now, expected) => {
      const messages = [user("14:00:03"), assistant("14:00:04")]
      expect(statusLine({ messages }, at(now))).toBe(`started 14:00:03 · ${expected}`)
    })
  })

  describe("times not today", () => {
    test("a finish time yesterday includes the date", () => {
      const messages = [
        user("13:59:58", yesterday),
        idle("14:02:11", "succeeded", yesterday),
      ]
      expect(statusLine({ messages }, at("09:00:00"))).toBe("done Dec 6 14:02:11 · 2m13s · idle 18h57m")
    })

    test("a start time yesterday includes the date", () => {
      const messages = [user("23:58:00", yesterday)]
      expect(statusLine({ messages }, at("00:01:00"))).toBe("started Dec 6 23:58:00 · 3m00s")
    })

    test("passing midnight adds the date to a running turn's start time", () => {
      const snapshot = { messages: [user("23:58:00", yesterday)] }
      expect(statusLine(snapshot, at("23:59:59", yesterday))).toBe("started 23:58:00 · 1m59s")
      expect(statusLine(snapshot, at("00:00:00"))).toBe("started Dec 6 23:58:00 · 2m00s")
    })

    test("passing midnight adds the date without a new snapshot", () => {
      const messages = [user("23:50:00", yesterday), idle("23:52:00", "succeeded", yesterday)]
      const snapshot = { messages }
      expect(statusLine(snapshot, at("23:59:59", yesterday))).toBe("done 23:52:00 · 2m00s · idle 7m")
      expect(statusLine(snapshot, at("00:00:00"))).toBe("done Dec 6 23:52:00 · 2m00s · idle 8m")
    })
  })
})
