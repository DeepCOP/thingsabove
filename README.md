# Devotional App

A Bible devotional mobile app built with React Native, Expo, and Supabase. It supports devotional plans, comments, reactions, reporting, group plans, and push notifications.

**Features**
- Devotional plans with daily content
- Reactions and reporting
- Comments in group plans
- Push notifications (occasional AI nudges)
- Supabase Auth, RLS, Storage

**Tech Stack**
- React Native (Expo)
- NativeWind
- React Query
- Supabase (Auth, DB, Storage, RLS)
- TypeScript
- Expo Notifications

**Requirements**
- Node.js 18+ and pnpm
- Supabase CLI
- Expo CLI (optional, but helpful)
- Android Studio or Xcode for simulators (optional)

**Environment Variables**
Create `.env` and set values shown in `.env.example`.

Required server-side values:
```
SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
SUPABASE_SECRET_KEY=YOUR_SUPABASE_SECRET_KEY
EXPO_ACCESS_TOKEN=YOUR_EXPO_ACCESS_TOKEN
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

Required public values (used by the app):
```
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
EXPO_PUBLIC_SUPABASE_PROJECT_URL=https://YOUR_PROJECT_ID.supabase.co
```

## App Setup

1. Install dependencies.
```
pnpm install
```

2. Start the app.
```
pnpm start
```

Follow the Expo prompts to run on a device or simulator. Push notifications require a physical device.

## App Language

Menus, screen labels, and buttons support English, Spanish, Portuguese, Simplified and Traditional Chinese, French, Indonesian, Korean, Filipino (Tagalog), Swahili, and Hindi. Choose **Settings > Language** or use the language selector on the signed-out **Profile** screen. The default follows the device's primary language; unsupported device languages use English. Hong Kong and Taiwan Chinese locales use Traditional Chinese; other Chinese locales use Simplified Chinese unless they explicitly request the Traditional script. Your preference is saved locally, and bundled translations work offline.

Devotionals, Bible text, user content, and received push notification bodies keep their source languages. Native system and authentication dialogs follow device settings.



## Push Notifications Setup

1. Ensure Expo Notifications is configured in `app.config.js` (the `expo-notifications` plugin and a valid `extra.eas.projectId` are required).
2. For Android, add your Firebase `google-services.json` to the project root and keep the path set in `app.config.js`.
3. Run the app on a physical device and grant notification permissions when prompted.
4. The app registers for push tokens in `src/hooks/usePushNotifications.tsx`; verify that the token logs in the console and can be sent via Expo.

## EAS Build (Development)

1. Install and log in to EAS:
```
pnpm add -g eas-cli
eas login
```
2. Configure EAS for the project (first time only):
```
eas build:configure
```
3. Build a development client:
```
eas build -p android --profile development
eas build -p ios --profile development
```
4. Install the build on a device and run with Expo:
```
pnpm start
```

## EAS Environment Variables (per build profile)

Set these in EAS for each environment you build (e.g. development, beta, production). You can do this in the Expo dashboard or via CLI.

Required app variables:
```
EXPO_PUBLIC_WEB_INTERFACE_URL
EXPO_PUBLIC_BASE_URL
EXPO_PUBLIC_SUPABASE_PROJECT_URL
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
```

Required file variable:
```
GOOGLE_SERVICES_JSON
```
Set `GOOGLE_SERVICES_JSON` to the **contents** of `google-services.json` (raw JSON or base64). This is required because `google-services.json` is not checked into git and EAS Build only uploads tracked files.

Example (CLI):
```
eas env:create --environment production --name EXPO_PUBLIC_WEB_INTERFACE_URL --value https://your-web-ui
eas env:create --environment production --name EXPO_PUBLIC_BASE_URL --value https://your-api
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_PROJECT_URL --value https://YOUR_PROJECT_ID.supabase.co
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value YOUR_KEY
eas env:create --environment production  --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json 
```

## EAS Build (Production)

1. Build release binaries:
```
eas build -p android --profile production
eas build -p ios --profile production
```
2. Submit to stores:
```
eas submit -p android --profile production
eas submit -p ios --profile production
```

## EAS Update (over-the-air)

JS-only changes ship to installed apps without a store build, including changes to
`EXPO_PUBLIC_*` values such as the Supabase publishable key (they are inlined into the
JS bundle). Apps check for an update on launch, download it in the background and apply
it on the next cold start, with no prompt.

Updates only reach builds with the same runtime version (`runtimeVersion.policy:
fingerprint`). Any native change (new native package, config plugin, app config or
`eas.json` change, Expo SDK upgrade) produces a new fingerprint and needs a new store
build. App version bumps don't (see `fingerprint.config.js`).

### Release process

1. **PR check (automatic).** Every PR runs
   [OTA Fingerprint Check](.github/workflows/ota-fingerprint.yml), which compares the
   PR's fingerprint with the latest `preview` builds. If it fails with "Fingerprint
   mismatch. This change is not eligible for OTA.", the change touches native code and
   needs a new build (see below) before it can reach testers.
2. **QA (automatic).** Every merge to `main` runs the `preview` job of
   [OTA Release](.github/workflows/ota-release.yml). It checks that the commit's
   fingerprint matches the latest finished `preview` build for both platforms (older
   builds don't count), then publishes the
   update to the `preview` channel (TestFlight / Play testing). The update message ends
   with the commit SHA.
   - If the fingerprint doesn't match, the run fails without publishing. The job summary
     shows what changed since the last build. Push a beta tag to make a new `preview`
     build; later merges then ship over the air again.
3. **Production (manual).** Once the changes are reviewed and QA'd on preview, run
   [OTA Release](.github/workflows/ota-release.yml) from the Actions tab (Run workflow)
   with the QA'd commit SHA. This runs its `production` job, which does the same fingerprint check against the latest
   `production` builds, then publishes to the `production` channel. The bundle is rebuilt with the
   production EAS environment, since preview uses a different Supabase project. Only
   commits on `main` are accepted.

To publish by hand instead (use `production` in place of `preview` for production):

```
eas update --channel preview --environment preview --platform android --message "Describe the change"
eas update --channel preview --environment preview --platform ios --message "Describe the change"
```

`--environment` makes the bundle use the EAS environment variables, the same values the
store build used. Without it, the local `.env` is used. Publish each platform separately:
`--platform all` (the default) also exports web, which fails.

### Rotating the Supabase publishable key

1. In Supabase (Settings -> API Keys), create a new publishable key. Keep the old one active.
2. Update `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the `preview` and `production` EAS
   environments (`eas env:update`) and in `.env` / the web host.
3. Publish an update to both channels: merge a commit to `main` (or re-run the latest
   preview workflow), then run the production workflow.
4. Wait until most users have relaunched the app (check adoption under Updates in the EAS
   dashboard), then revoke the old key. Users still on the old bundle lose access once it
   is revoked.

## Supabase Setup

1. Create a Supabase project.
Get the Project URL, anon key, and service role key from Settings -> API.

2. Log in and link the project.
```
pnpx supabase login
pnpx supabase link --project-ref YOUR_PROJECT_REF_ID
```

3. Run migrations.
```
pnpx supabase db push --linked
```
If you need a full reset (destructive), use `pnpx supabase db reset --linked`.

4. Set Edge Function secrets from `.env`.
```
pnpx supabase secrets set --env-file .env
```

5. Create Vault secrets for cron jobs.
Run in the Supabase SQL editor:
```
select vault.create_secret('project_url', 'https://YOUR_PROJECT_ID.supabase.co');
select vault.create_secret('service-role-key', 'YOUR_SUPABASE_SERVICE_ROLE_KEY');
```

6. Deploy Edge Functions.
```
pnpx supabase functions deploy
```

## Notification Pipeline Notes

Occasional AI notifications:
- `generate_ai_triggers` inserts AI triggers based on user behavior.
- `generate-ai-notifications` creates AI content.
- `send-occasional-notifications` sends via Expo.

