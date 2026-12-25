export interface StorageEntry {
  id: string | null | undefined
  name: string
}

export interface StorageBucketLike {
  list(
    path?: string,
    options?: { limit?: number; offset?: number },
  ): Promise<{ data: StorageEntry[] | null; error: { message?: string } | null }>
  remove(paths: string[]): Promise<{ data: unknown; error: { message?: string } | null }>
}

export interface RemoveAllResult {
  ok: boolean
  removedCount: number
  error?: string
}

const DEFAULT_PAGE_SIZE = 100
const DEFAULT_MAX_PREFIXES = 500
const DEFAULT_MAX_OBJECTS = 5000

export async function removeAllUserObjects(
  bucket: StorageBucketLike,
  userId: string,
  options?: { pageSize?: number; maxPrefixes?: number; maxObjects?: number },
): Promise<RemoveAllResult> {
  const pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE
  const maxPrefixes = options?.maxPrefixes ?? DEFAULT_MAX_PREFIXES
  const maxObjects = options?.maxObjects ?? DEFAULT_MAX_OBJECTS

  const queue: string[] = [userId]
  const visited = new Set<string>()
  const filePaths: string[] = []
  let removedCount = 0

  while (queue.length > 0) {
    if (visited.size >= maxPrefixes) {
      return { ok: false, removedCount, error: 'Too many photo folders to safely complete deletion. Your account was not deleted.' }
    }
    const prefix = queue.shift()!
    if (visited.has(prefix)) continue
    visited.add(prefix)

    for (let offset = 0; ; offset += pageSize) {
      const { data: entries, error: listError } = await bucket.list(prefix, { limit: pageSize, offset })
      if (listError) {
        return { ok: false, removedCount, error: 'Could not list your photos for deletion. Your account was not deleted — try again.' }
      }
      if (!entries || entries.length === 0) break

      for (const entry of entries) {
        if (!entry.name || entry.name === '.' || entry.name === '..' || entry.name.includes('/')) {
          return { ok: false, removedCount, error: 'Unexpected storage entry encountered. Your account was not deleted.' }
        }
        const fullPath = `${prefix}/${entry.name}`
        if (entry.id === null || entry.id === undefined) {
          queue.push(fullPath)
        } else {
          filePaths.push(fullPath)
          if (filePaths.length > maxObjects) {
            return { ok: false, removedCount, error: 'Too many photos to delete in a single request. Your account was not deleted.' }
          }
        }
      }

      if (entries.length < pageSize) break
    }
  }

  for (let index = 0; index < filePaths.length; index += pageSize) {
    const batch = filePaths.slice(index, index + pageSize)
    const { error: removeError } = await bucket.remove(batch)
    if (removeError) {
      return { ok: false, removedCount, error: 'Could not remove your photos. Your account was not deleted — try again.' }
    }
    removedCount += batch.length
  }

  // Final verification pass: never delete the auth user while any file or nested folder remains.
  const { data: remaining, error: verifyError } = await bucket.list(userId, { limit: pageSize, offset: 0 })
  if (verifyError) {
    return { ok: false, removedCount, error: 'Could not verify photo removal. Your account was not deleted — try again.' }
  }
  if (remaining && remaining.length > 0) {
    return { ok: false, removedCount, error: 'Some uploaded photos could not be removed. Your account was not deleted — try again.' }
  }

  return { ok: true, removedCount }
}
