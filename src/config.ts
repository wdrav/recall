// Supabase project for accounts and cloud sync. Leave empty to run without accounts
// (everything still works, saved only in this browser).
//
// Both values are safe to publish: the anon key only allows what the database's
// Row Level Security policies allow (see supabase/schema.sql).
// Find them in Supabase: Project Settings → API.
export const SUPABASE_URL = 'https://bkzlcblrevapeybzihmf.supabase.co'
export const SUPABASE_ANON_KEY = 'sb_publishable_QQySs9embQSNFuU98yol2w_kWEHYEct'

/**
 * Supabase Auth signs people in by email, so a username becomes an address on this domain.
 * No email is ever sent (turn off "Confirm email" in Supabase → Authentication → Providers → Email).
 */
export const USERNAME_EMAIL_DOMAIN = 'users.recall.dravenstott.com'
