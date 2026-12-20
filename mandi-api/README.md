# mandi-api — live mandi prices for Mridak (Vercel, Mumbai)

`GET https://mandi-api-black.vercel.app/api/mandi?state=Uttar%20Pradesh`

- Runs as a Vercel function in **bom1 (Mumbai)**: data.gov.in refuses US servers (e.g. GitHub Actions) but answers from India.
- Fetches that state's Agmarknet records from data.gov.in and returns the app's daily-price format
  (`meta`, `crops.<CODE>.markets[]`). CDN-cached 6 h, stale-while-revalidate 24 h.
- Key: Vercel env `DATA_GOV_IN_API_KEY` (project `tech-wise/mandi-api`, Production).
- `GET /api/probe` — reachability check (uses data.gov.in's public sample key).

Deploys automatically from this folder on push to `main` (Vercel project root directory = `mandi-api`;
builds are skipped when nothing in this folder changed).

## Sign-in helper — `POST /api/auth?a=<action>`

`api/auth.js` does the sign-in steps that need a server (the Firebase Spark plan has none) and returns a
Firebase **custom token** the app exchanges with `signInWithCustomToken`:

| Action | What it does |
|---|---|
| `status` (GET) | Which methods are configured |
| `email-send`, `email-verify` | 6-digit email code (10 min, 5 tries, 1 per 30 s, 5 per hour) |
| `reset-send`, `reset-verify` | Forgotten MPIN: 6-digit code to the account's own email, then a new 4-digit MPIN. Needs the email keys below |
| `mail-add-send`, `mail-add-verify` | Add an email to an account made with a mobile number only (needs a Firebase ID token) |
| `mpin-has`, `mpin-set` | Check / set the farmer's 4-digit MPIN (needs a Firebase ID token). Stored as scrypt hash |
| `mpin-signup` | New account from mobile + email + MPIN, no code (email not verified) |
| `mpin-login` | Mobile number or email + MPIN. 5 wrong tries → 15-minute lock |
| `passkey-reg-options`, `passkey-reg-verify` | Add a passkey (needs a Firebase ID token) |
| `passkey-login-options`, `passkey-login-verify` | Sign in with a passkey |

Environment variables (Vercel → Settings → Environment Variables, Production):

- `FIREBASE_SERVICE_ACCOUNT` — whole JSON key from Firebase console → Project settings → Service accounts → Generate new private key
- `AUTH_SECRET` — random string, at least 32 characters (`openssl rand -hex 32`)
- `BREVO_API_KEY` **or** `RESEND_API_KEY` — optional, needed for the forgotten-MPIN code by email (also switches on login by email code)
- `EMAIL_FROM` — sender, e.g. `Mridak <otp@mridak.com>` (must be a verified sender at the provider)

Firestore collections `authMpin`, `authIds`, `authPasskeys`, `authEmailOtps` are written only by this
function (admin SDK); `firestore.rules` denies all client access to them.

## Owner's user report — `GET /api/report`

Page: https://kris-seva.firebaseapp.com/owner-report. Registered, active and not active users by state and by
sign-up month; totals only, no names, numbers or emails. It opens only with a Google sign-in (last 12 hours) whose
verified email equals the `OWNER_EMAIL` env variable. MPIN and passkey sessions are always refused. The Google
provider must be switched on in Firebase → Authentication → Sign-in method.
