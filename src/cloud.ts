// Accounts and cloud sync through Supabase. Everything here is a no-op when
// src/config.ts has no project configured.
import type { SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_ANON_KEY, SUPABASE_URL, USERNAME_EMAIL_DOMAIN } from './config'
import type { AppData } from './storage'
import { mergeData, sameData } from './storage'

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
  // The login address is the real identity; profile metadata can be edited by the user, so it comes second.
  const username = user.email?.split('@')[0] || (user.user_metadata?.username as string | undefined) || ''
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

/**
 * Brings this browser's copy and the account's copy together and returns the result.
 * Reads the saved copy, merges, then writes only if no other device saved in between;
 * if one did, it starts over with that newer copy. So two devices can't erase each other's work.
 */
export async function syncCloud(account: Account, local: AppData, opts: { firstLink?: boolean } = {}): Promise<AppData> {
  const c = await sb()
  for (let attempt = 0; attempt < 12; attempt++) {
    // After a clash, wait a short random time so devices don't keep colliding.
    if (attempt) await new Promise((r) => setTimeout(r, Math.random() * 150 * Math.min(attempt, 5)))
    const { data: row, error } = await c.from('user_data').select('data, updated_at').eq('user_id', account.id).maybeSingle()
    if (error) throw new Error(friendly(error.message))
    const saved = row?.data as AppData | undefined
    const usable = saved && Array.isArray(saved.sessions)
    const merged = usable ? mergeData(local, saved, opts) : local
    const payload: AppData = { ...merged }
    delete payload.owner // which browser owns a copy is local-only
    if (usable && sameData(payload, saved)) return merged // nothing new to save

    const updated_at = new Date().toISOString()
    if (!row) {
      const { error: e } = await c.from('user_data').insert({ user_id: account.id, username: account.username, data: payload, updated_at })
      if (!e) return merged
      if (e.code === '23505' && /user_data_pkey/.test(e.message)) continue // another device created it first
      throw new Error(friendly(e.message))
    }
    const { data: done, error: e } = await c
      .from('user_data')
      .update({ username: account.username, data: payload, updated_at })
      .eq('user_id', account.id)
      .eq('updated_at', row.updated_at)
      .select('user_id')
    if (e) throw new Error(friendly(e.message))
    if (done?.length) return merged
    // Another device saved in between: go round again with its copy.
  }
  throw new Error('Another device keeps saving at the same time. Try again in a moment.')
}
