# Runbook: back up and restore the database

Supabase's free plan keeps no backups, so `.github/workflows/backup.yml` makes one every night at 07:17 UTC. It dumps the **data** in the `auth` (members and their Google sign-ins), `public` and `private` schemas, encrypts it with [age](https://age-encryption.org), and keeps the encrypted file as a workflow artifact for **30 days**. A run fails, rather than saving an empty backup, if the dump has no member profiles.

What a backup does not hold:

- **The schema.** It is rebuilt from `supabase/migrations`, which is also what gives a restored database its migration history.
- **Storage files** (avatars, workout photos), and Supabase's internal schemas (`storage`, `realtime`, ...). After a restore, photos that no longer exist show as blank images.

## One-time setup

1. Make a key pair on your own computer, and keep the private key somewhere safe, such as a password manager. Losing it makes every backup unreadable.

   ```bash
   age-keygen -o cilogrm-backup.key
   ```

2. In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables** and add `BACKUP_AGE_RECIPIENT` with the `age1...` public key that `age-keygen` printed. A public key can only encrypt, so a variable is fine.
3. The workflow reuses `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` and `SUPABASE_PROJECT_REF`, which `migrate.yml` already uses.
4. Run it once by hand (**Actions → Back up production database → Run workflow**), then do the restore drill below.

## Get a backup

Download the artifact from the run you want (**Actions → the run → Artifacts**). GitHub wraps it in a zip:

```bash
unzip cilogrm-*.zip
mkdir restore
age -d -i cilogrm-backup.key cilogrm-*.tar.gz.age | tar -xzf - -C restore/
```

`restore/data.sql` is the data. It starts with `SET session_replication_role = replica`, which turns off triggers and foreign-key checks while rows are loaded, so rate limits, quotas and the `profiles.invited_by` self-reference don't get in the way.

## Restore drill (local, every few months)

Proves a backup is usable without touching production. Needs Docker. Use the commit that was on `main` on the backup's date if migrations have changed since.

```bash
pnpm db:start
pnpm exec supabase db reset --no-seed
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" --variable ON_ERROR_STOP=1 \
  --command 'truncate public.exercises cascade'
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  --single-transaction --variable ON_ERROR_STOP=1 --file restore/data.sql
```

The migrations insert the built-in exercises, and the backup has them too (same ids), so the `truncate` clears them first. Then check counts such as `select count(*) from public.workouts;` against what the app showed on the backup's date.

## Restore production (real incident)

Only when production data is lost or corrupted. Read it all first; it is the drill above, pointed at a new project.

1. **Stop writes.** Pause the Vercel project, so nobody writes into a half-restored database.
2. **Pick the backup** from before the incident and decrypt it as above.
3. **Make a new Supabase project** (Dashboard → New project). Keep the broken one to inspect.
4. **Build the schema** from the commit that was on `main` on the backup's date:

   ```bash
   pnpm exec supabase link --project-ref "$NEW_PROJECT_REF"
   pnpm exec supabase db push --remote --yes
   ```

5. **Load the data** against the new project's direct connection string (Dashboard → Connect):

   ```bash
   psql "$TARGET_DB_URL" --variable ON_ERROR_STOP=1 --command 'truncate public.exercises cascade'
   psql "$TARGET_DB_URL" --single-transaction --variable ON_ERROR_STOP=1 --file restore/data.sql
   ```

6. **Point everything at the new project:** the Vercel environment variables (URL and keys), the `SUPABASE_PROJECT_REF` variable and `SUPABASE_DB_PASSWORD` secret in GitHub, and Google sign-in (the Google client ID and secret in the new project's Auth settings, and the new callback URL in Google Cloud).
7. **Check** that you can sign in and see a recent workout, then resume writes. Migrations newer than the backup apply on the next `migrate.yml` run (start it by hand from the Actions tab).

A member who deleted their account in the last 30 days comes back with an old backup. After a production restore, delete their `auth.users` row again from the SQL editor.
