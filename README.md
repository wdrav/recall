# Recall

A game for training memory techniques and tracking which ones actually work for you.

**Play it:** https://recall.dravenstott.com

Inspired by *Unlimited Memory* by Kevin Horsley. The techniques are explained in this app's own words; read the book for the full method.

## What's in it

| Drill | Technique | What it trains |
|---|---|---|
| **Names & faces** | Turn the name into a picture and attach it to a standout feature of the face | Remembering people, using 194 realistic faces |
| **Major system code** | Digits ↔ consonant sounds (0 = s/z, 1 = t/d, 2 = n …) in 3 levels | Making the number code automatic |
| **Numbers** | Major system pairs → pictures → story or palace | Phone numbers, PINs, dates |
| **Word lists** | Story link or memory palace, with a no-technique baseline | Lists, to-dos, speeches |
| **Dual n-back** | Match a square's position and a spoken letter to n turns back; the level adapts per block | Focus and working memory |
| **Palaces** | Build and edit your own routes | The places your palace drills use |

### How progress is tracked

- **Baseline vs. technique.** Run a drill with no technique once or twice, and the progress page shows how many points each technique adds.
- **1-day and 7-day memory checks.** Every session comes back later *without* a study phase. The 7-day number is the honest measure of what you remember.
- **Speed.** Study time per item, because techniques should get faster as they become automatic.
- Data stays in your browser (localStorage). Use **Progress → Export backup** to save or move it.

## Credits

Faces in the Names & faces drill are AI-generated people who don't exist, cut from the sample images of the [Synthetic Faces High Quality (SFHQ) dataset](https://github.com/SelfishGene/SFHQ-dataset) by David Beniaguev, MIT licence. They are packed into `public/faces.jpg`.

## Accounts (optional)

Without setup, progress is saved in the browser only. To turn on username + password accounts that sync across devices:

1. Create a free project at [supabase.com](https://supabase.com).
2. SQL Editor → paste `supabase/schema.sql` → Run. This makes one row per user, locked by Row Level Security so people can only read and write their own.
3. Authentication → Sign In / Providers → Email: turn **off** "Confirm email". Usernames are mapped to addresses on `users.recall.dravenstott.com`, and no email is ever sent.
4. Project Settings → API: copy the Project URL and the `anon` public key into `src/config.ts`. Never use the `service_role` key here.

Passwords are hashed and stored by Supabase Auth; the app never stores them. The Profile page shows a GitHub-style activity grid and streaks either way.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`. Turn this on once in the repository settings: **Settings → Pages → Source: GitHub Actions**.

## Roadmap

From the original plan (v1 → v2):

- [x] Names & faces, story link, memory palace, Major system, numbers
- [x] Delayed recall checks (1 day, 7 days) and a progress page
- [ ] First-day baseline test across every skill
- [ ] Mind maps as a guided, step-by-step exercise
- [ ] Speeches / key points (a talk as a palace)
- [ ] Vocabulary and foreign words (keyword method)
- [ ] Spaced repetition for the Major system pegs (00–99)
- [ ] Sync across devices (e.g. Supabase) instead of browser-only storage
- [ ] AI feedback on how vivid your images are

## Licence

The code is released under the [MIT licence](LICENSE). The face images keep their own licence (see Credits).
