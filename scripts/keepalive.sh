#!/bin/bash
# Makes one small database request so the free Supabase project doesn't pause from inactivity.
# Signed-out visitors may not read user_data, so the expected answer is Postgres's own
# "permission denied" (42501) or an empty list. Anything else fails the job, and GitHub sends an email.
set -euo pipefail
cd "$(dirname "$0")/.."
value() { sed -n "s/^export const $1 = '\(.*\)'.*/\1/p" src/config.ts; }
url=$(value SUPABASE_URL); key=$(value SUPABASE_ANON_KEY)
body=$(curl -sS --max-time 20 --retry 4 --retry-delay 15 --retry-all-errors \
  "$url/rest/v1/user_data?select=user_id&limit=1" -H "apikey: $key")
if [ "$body" = "[]" ] || grep -q '"42501"' <<<"$body"; then
  echo "Database answered."
else
  echo "Unexpected answer: ${body:0:200}"; exit 1
fi
