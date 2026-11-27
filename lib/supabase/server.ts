import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './types'

export async function createServerSupabase(): Promise<SupabaseClient<Database>> {
  const cookieStore = await cookies()
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(toSet) {
          try {
            toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
          } catch {
            // Called from a Server Component; middleware refreshes the session.
          }
        },
      },
    },
  )
}

export async function getCurrentUser(): Promise<{
  id: string
  email: string
  handle: string
  displayName: string
} | null> {
  const supabase = await createServerSupabase()
  const { data } = await supabase.auth.getUser()
  const user = data.user
  if (!user) return null
  const { data: profile } = await supabase
    .from('profiles')
    .select('handle, display_name')
    .eq('id', user.id)
    .maybeSingle()
  if (!profile) return null
  return {
    id: user.id,
    email: user.email ?? '',
    handle: profile.handle,
    displayName: profile.display_name,
  }
}
