// Accounts and cloud sync through Supabase. Everything here is a no-op when
// src/config.ts has no project configured.
import type { SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_ANON_KEY, SUPABASE_URL, USERNAME_EMAIL_DOMAIN } from './config'
import type { AppData } from './storage'

export const cloudEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)

// Loaded on first use so people without accounts don't download the Supabase library.
let client: Promise<SupabaseClient> | null = null
function sb(): Promise<SupabaseClient> {
  if (!cloudEnabled) return Promise.reject(new Error('Accounts are not set up for this app yet.'))
  client ??= import('@supabase/supabase-js').then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_ANON_KEY))
  return client
}

export interface Account {
  id: string
  username: string
}

export const USERNAME_RULE = /^[a-z0-9_]{3,20}$/

export function cleanUsername(raw: string): string {
  return raw.trim().toLowerCase()
}

const emailFor = (username: string) => `${username}@${USERNAME_EMAIL_DOMAIN}`

function toAccount(user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null | undefined): Account | null {
  if (!user) return null
  const username = (user.user_metadata?.username as string | undefined) ?? user.email?.split('@')[0] ?? ''
  return { id: user.id, username }
}

/** Plain-language versions of the errors people actually hit. */
function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Wrong username or password.'
  if (/already registered|already exists|duplicate/i.test(message)) return 'That username is taken.'
  if (/password should be at least/i.test(message)) return 'Password must be at least 8 characters.'
  if (/email not confirmed/i.test(message)) return 'This account is waiting for email confirmation. Turn off "Confirm email" in Supabase (see README).'
  if (/failed to fetch|network/i.test(message)) return "Couldn't reach the server. Check your connection."
  return message
}

export async function signUp(username: string, password: string): Promise<Account> {
  if (!USERNAME_RULE.test(username)) throw new Error('Username: 3–20 lowercase letters, numbers or _.')
  if (password.length < 8) throw new Error('Password must be at least 8 characters.')
  const { data, error } = await (await sb()).auth.signUp({ email: emailFor(username), password, options: { data: { username } } })
  if (error) throw new Error(friendly(error.message))
  if (!data.session) throw new Error(friendly('email not confirmed'))
  return toAccount(data.user)!
}

export async function signIn(username: string, password: string): Promise<Account> {
  const { data, error } = await (await sb()).auth.signInWithPassword({ email: emailFor(username), password })
  if (error) throw new Error(friendly(error.message))
  return toAccount(data.user)!
}

export async function signOut(): Promise<void> {
  if (cloudEnabled) await (await sb()).auth.signOut()
}

/** Calls back with the signed-in account (or null) now and whenever it changes. */
export function watchAccount(cb: (a: Account | null) => void): () => void {
  if (!cloudEnabled) {
    cb(null)
    return () => {}
  }
  let unsubscribe = () => {}
  let stopped = false
  sb().then(async (c) => {
    if (stopped) return
    const { data } = c.auth.onAuthStateChange((_event, session) => cb(toAccount(session?.user)))
    unsubscribe = () => data.subscription.unsubscribe()
    cb(toAccount((await c.auth.getSession()).data.session?.user))
  })
  return () => {
    stopped = true
    unsubscribe()
  }
}

export async function loadCloud(account: Account): Promise<AppData | null> {
  const { data, error } = await (await sb()).from('user_data').select('data').eq('user_id', account.id).maybeSingle()
  if (error) throw new Error(friendly(error.message))
  const d = data?.data as AppData | undefined
  return d && Array.isArray(d.sessions) ? d : null
}

export async function saveCloud(account: Account, data: AppData): Promise<void> {
  const { error } = await (await sb())
    .from('user_data')
    .upsert({ user_id: account.id, username: account.username, data, updated_at: new Date().toISOString() })
  if (error) throw new Error(friendly(error.message))
}
