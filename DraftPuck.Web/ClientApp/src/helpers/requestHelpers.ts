export function toQueryString<T extends object>(obj: T): string {
  const params = new URLSearchParams()

  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined && value !== null) {
      params.append(key, String(value))
    }
  }

  const query = params.toString()
  return query ? `?${query}` : ''
}

/** The server's explanation of a failed request (ProblemDetails detail or title), or the fallback when there isn't one. */
export function getErrorMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: { detail?: string; title?: string } } })?.response?.data
  return data?.detail ?? data?.title ?? fallback
}

/** Whether a failed request was refused with this HTTP status. */
export function hasStatus(error: unknown, status: number): boolean {
  return (error as { response?: { status?: number } })?.response?.status === status
}

/**
 * Wraps a fetch so overlapping calls don't pile up: a call while one is running waits for a single run after it (so it
 * sees whatever changed meanwhile), and every call made during that wait shares it.
 */
export function coalesced(run: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | undefined
  let next: Promise<void> | undefined

  return function call(): Promise<void> {
    if (!running) {
      running = run().finally(() => (running = undefined))
      return running
    }
    next ??= running
      .catch(() => {})
      .then(() => {
        next = undefined
        return call()
      })
    return next
  }
}
