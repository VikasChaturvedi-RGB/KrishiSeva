# Mridak: DPDP compliance (owner's checklist)

The Digital Personal Data Protection Act 2023 and the DPDP Rules 2025 (notified 14 November 2025).
Most duties apply from **13 May 2027**. Mridak is the "Data Fiduciary"; Vikas Chaturvedi handles complaints.

## What the app does

| Duty | Where |
|---|---|
| Notice in plain language, itemised data and purposes | `web_simulator/privacy.html` (version 2026-12-28) |
| Consent before an account: 18+ tick box | Sign-up screen (`authSignupConsent`), recorded by `privacy-set` in `mandi-api/api/auth.js` with time and notice version |
| Consent asked only while registering | Sign-up tick box; a new account made with Google or an email code gets the same question once. Ordinary sign-ins are never asked |
| Usage statistics only after "yes"; switch off any time | First-run question and "गोपनीयता विकल्प"; Google consent mode is `denied` until then on every page |
| Right of access | "खाते का पूरा डेटा" → `account-data`; phone data → "डेटा डाउनलोड" |
| Correction | "खेत बदलें"; diary entries can be edited or deleted |
| Erasure and withdrawal of consent | "खाता हमेशा के लिए हटाएं" → `account-delete` (also deletes `privacy/{uid}`) |
| Nominee | "नॉमिनी" → `privacy-set` |
| Sharing with an FPO | Separate consent when joining ("मेरा FPO"), item by item; time and notice version kept in the member record; un-ticking or leaving erases it. Rules in `mandi-api/lib/fpo-core.js`, tested by `scripts/test_fpo.mjs` |
| Grievance, reply within 90 days | Feedback type `privacy` ("शिकायत / मेरा डेटा"); reference number shown; must include contact |

## What only you can do

1. **Answer every complaint within 90 days.** In Firebase console → Firestore → `feedback`, filter `type == privacy`. Reply to the contact given; set `status` to `done`.
2. **Nominee requests:** if someone says they are a farmer's nominee, check their mobile matches `privacy/{uid}.nominee.mobile` before acting.
3. **If data leaks (breach):**
   - Within hours: stop the leak (rotate the key that leaked in Vercel / Firebase; lock the database rule).
   - **Without delay:** tell affected farmers in the app and by email: what happened, when, likely effect, what you did, what they should do, and how to contact you.
   - **Within 72 hours:** send the Data Protection Board of India a full report: facts, cause, effect, steps taken, people told.
   - Keep notes of every step.
4. **Change the notice?** Update `privacy.html` and its version, and set the same date in `VERSION` in `privacy-center.js`. Existing users are not asked again in the app, so tell them about a big change another way (an in-app news item or email).
5. **Keep a named contact.** The Rules ask for contact details of a person who can answer data questions. Today that is the in-app form. An email address you read (for example on mridak.com) would be better.

## Not legal advice

This was set up from the Act and published summaries of the Rules. A lawyer's review is worth doing before May 2027.
