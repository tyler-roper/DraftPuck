import { describe, expect, it, vi } from 'vitest'
import { coalesced, getErrorMessage, hasStatus } from '@/helpers/requestHelpers'

function deferred() {
  let resolve!: () => void
  let reject!: (error: unknown) => void
  const promise = new Promise<void>((res, rej) => ((resolve = res), (reject = rej)))
  return { promise, resolve, reject }
}

describe('coalesced', () => {
  it('runs once more after the current run for any number of calls made during it', async () => {
    const runs = [deferred(), deferred()]
    let count = 0
    const fetch = coalesced(vi.fn(() => runs[count++].promise))

    const first = fetch()
    const second = fetch()
    const third = fetch()
    expect(count).toBe(1)
    expect(second).toBe(third)

    runs[0].resolve()
    await first
    await vi.waitFor(() => expect(count).toBe(2))
    runs[1].resolve()
    await third
    expect(count).toBe(2)
  })

  it('still runs the next one when the current run fails, and passes the failure to its callers', async () => {
    const runs = [deferred(), deferred()]
    let count = 0
    const fetch = coalesced(() => runs[count++].promise)

    const first = fetch()
    const second = fetch()
    runs[0].reject(new Error('offline'))
    await expect(first).rejects.toThrow('offline')

    await vi.waitFor(() => expect(count).toBe(2))
    runs[1].resolve()
    await expect(second).resolves.toBeUndefined()
  })

  it('starts fresh once idle', async () => {
    const run = vi.fn(async () => {})
    const fetch = coalesced(run)

    await fetch()
    await fetch()

    expect(run).toHaveBeenCalledTimes(2)
  })
})

describe('hasStatus', () => {
  it("reads a failed request's status", () => {
    expect(hasStatus({ response: { status: 404 } }, 404)).toBe(true)
    expect(hasStatus({ response: { status: 500 } }, 404)).toBe(false)
    expect(hasStatus(new Error('Network Error'), 404)).toBe(false)
    expect(hasStatus(undefined, 404)).toBe(false)
  })
})

describe('getErrorMessage', () => {
  it("prefers the server's detail, then its title, then the fallback", () => {
    expect(getErrorMessage({ response: { data: { detail: 'Name taken', title: 'Bad' } } }, 'x')).toBe('Name taken')
    expect(getErrorMessage({ response: { data: { title: 'Bad' } } }, 'x')).toBe('Bad')
    expect(getErrorMessage(new Error('boom'), 'x')).toBe('x')
  })
})
