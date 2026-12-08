import type { ErrorCode } from '../locales/en'
import type { Progress } from './net'
import type { Api } from './worker'

interface Job {
  resolve: (v: any) => void
  reject: (e: Error) => void
  progress?: Progress
}

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
const pending = new Map<number, Job>()
let counter = 0

export class Cancelled extends Error {}

worker.onmessage = ({ data }) => {
  const job = pending.get(data.id)
  if (!job) return
  if (data.progress) return job.progress?.(data.progress.label, data.progress.done, data.progress.total)
  pending.delete(data.id)
  if (data.error) job.reject(data.cancelled ? new Cancelled() : new Error(data.error))
  else job.resolve(data.result)
}
worker.onerror = (e) => {
  for (const job of pending.values()) job.reject(new Error(e.message || 'crashed' satisfies ErrorCode))
  pending.clear()
}

export function call<M extends keyof Api>(
  method: M, arg: Parameters<Api[M]>[0], progress?: Progress,
): Promise<Awaited<ReturnType<Api[M]>>> {
  return new Promise((resolve, reject) => {
    const id = ++counter
    pending.set(id, { resolve, reject, progress })
    worker.postMessage({ id, method, arg })
  })
}

export const cancel = () => worker.postMessage({ cancel: true })
