import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2'

export interface AuthenticatedRequest {
  client: SupabaseClient
  user: User
}

export async function authenticatedRequest(request: Request): Promise<AuthenticatedRequest | null> {
  const authorization = request.headers.get('Authorization')
  const url = Deno.env.get('SUPABASE_URL')
  const publishableKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!authorization || !url || !publishableKey) return null

  const client = createClient(url, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await client.auth.getUser()
  if (error || !data.user) return null
  return { client, user: data.user }
}

export function serviceClient() {
  const url = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceRoleKey) throw new Error('Supabase function secrets are not configured.')
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
