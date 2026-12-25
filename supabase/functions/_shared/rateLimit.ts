import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

export type RateLimitedEndpoint = 'civic-chat' | 'similar-complaints' | 'delete-account'

export interface RateLimitResult {
  allowed: boolean
  unavailable: boolean
}

export async function enforceRateLimit(
  client: SupabaseClient,
  userId: string,
  endpoint: RateLimitedEndpoint,
  maxRequests: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const { data, error } = await client.rpc('consume_function_rate_limit', {
    target_user_id: userId,
    target_endpoint: endpoint,
    max_requests: maxRequests,
    window_seconds: windowSeconds,
  })
  if (error || typeof data !== 'boolean') {
    return { allowed: false, unavailable: true }
  }
  return { allowed: data, unavailable: false }
}
