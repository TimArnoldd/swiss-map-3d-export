import type { ProgressLabel } from '../locales/en'

export type Progress = (label: ProgressLabel, done: number, total: number) => void

export async function fetchOk(url: string, signal: AbortSignal): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted()
    try {
      const res = await fetch(url, { signal })
      if (res.ok || (res.status < 500 && res.status !== 429)) return res
      throw new Error(`${res.status} from ${new URL(url).host}`)
    } catch (e) {
      if (signal.aborted || attempt >= 3) throw e
      await new Promise((r) => setTimeout(r, 400 * 2 ** attempt))
    }
  }
}

export async function pool<T>(items: T[], size: number, run: (item: T) => Promise<void>, onDone?: (n: number) => void) {
  let next = 0
  let done = 0
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        await run(items[next++])
        onDone?.(++done)
      }
    }),
  )
}

/** Waits until fewer than `count` calls were made within the last `period` milliseconds. */
export function rateLimit(count: number, period: number) {
  const times: number[] = []
  return async (signal: AbortSignal) => {
    for (;;) {
      signal.throwIfAborted()
      const now = Date.now()
      while (times.length && times[0] <= now - period) times.shift()
      if (times.length < count) return void times.push(now)
      await new Promise((r) => setTimeout(r, Math.min(500, times[0] + period - now)))
    }
  }
}
