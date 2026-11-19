# Runbook: back up and restore the database

Supabase's free plan keeps no backups, so `.github/workflows/backup.yml` makes one every night at 07:17 UTC. Each run dumps roles, schema and data, encrypts them with [age](https://age-encryption.org), and keeps the encrypted file as a workflow artifact for **30 days**.

Storage files (avatars, workout photos) are **not** backed up. After a restore, their rows still point at objects that may no longer exist; the app shows a blank image for those.

## One-time setup

1. Make a key pair on your own computer, and keep the private key somewhere safe, such as a password manager. Losing it means every backup is unreadable.

   ```bash
   age-keygen -o cilogrm-backup.key
   ```

2. In the GitHub repository, open **Settings → Secrets and variables → Actions → Variables** and add `BACKUP_AGE_RECIPIENT` with the `age1...` public key that `age-keygen` printed. The public key can only encrypt, so a variable is fine.
3. The workflow reuses `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD` and `SUPABASE_PROJECT_REF`, which `migrate.yml` already uses.
4. Run it once by hand (**Actions → Back up production database → Run workflow**), then do the restore drill below.

## Get a backup

Download the artifact from the workflow run you want (**Actions → the run → Artifacts**). GitHub wraps it in a zip:

```bash
unzip cilogrm-*.zip
age -d -i cilogrm-backup.key cilogrm-*.tar.gz.age | tar -xzf - -C restore/
```

`restore/` then holds `1-roles.sql`, `2-schema.sql` and `3-data.sql`.

## Restore drill (local, do this every few months)

Proves the backup is usable without touching production. Needs Docker.

The local database gets its schema from `supabase/migrations`, which already insert the built-in exercises and the storage buckets. Empty those two tables, then load only the data:

```bash
pnpm db:start
pnpm exec supabase db reset --no-seed
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" --variable ON_ERROR_STOP=1 \
  --command 'truncate public.exercises, storage.buckets cascade'
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  --single-transaction --variable ON_ERROR_STOP=1 --file restore/3-data.sql
```

The data file starts with `SET session_replication_role = replica`, which turns off triggers (rate limits, quotas, activity) while rows are copied in. Then check a few counts, for example `select count(*) from public.workouts;`, against what the app showed on the backup's date.

## Restore production (real incident)

Only when the production data is lost or corrupted. Read it through first.

1. **Stop writes.** Pause the Vercel project, so nobody writes into a half-restored database.
2. **Pick the backup** from before the incident and decrypt it as above.
3. **Make a new Supabase project** (Dashboard → New project). Restoring into a fresh project is safer than reusing the broken one, and you keep the broken one to inspect.
4. **Load all three files, in order**, against the new project's direct connection string (Dashboard → Connect):

   ```bash
   psql "$TARGET_DB_URL" --single-transaction --variable ON_ERROR_STOP=1 \
     --file restore/1-roles.sql \
     --file restore/2-schema.sql \
     --file restore/3-data.sql
   ```

5. **Restore the migration history.** The dumps leave it out, and without it the next `migrate.yml` run would try to re-apply every migration. Check out the commit that was on `main` on the backup's date, then mark each of its migrations as applied:

   ```bash
   pnpm exec supabase link --project-ref "$NEW_PROJECT_REF"
   pnpm exec supabase migration repair --remote --status applied \
     $(ls supabase/migrations | cut -d_ -f1)
   pnpm exec supabase migration list --remote   # every row should show local and remote
   ```

6. **Point everything at the new project:** the Vercel environment variables (URL and keys), the `SUPABASE_PROJECT_REF` variable and `SUPABASE_DB_PASSWORD` secret in GitHub, and the Google sign-in redirect URL in the Supabase Auth settings.
7. **Check** that you can sign in and see a recent workout, then resume writes. Newer migrations on `main` apply on the next `migrate.yml` run (start it by hand from the Actions tab).

A member who deleted their account in the last 30 days comes back with an old backup. After a production restore, remove their `auth.users` row from the SQL editor again.
