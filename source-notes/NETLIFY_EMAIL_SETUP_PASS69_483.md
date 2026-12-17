# PASS69.483 — Netlify Contact Email setup

PASS69.483 does not change the PASS69.481 secure same-session email delivery boundary. The existing `netlify/functions/contact-email.js`, `emails/`, and `netlify.toml` are preserved byte-for-byte from PASS69.482.

Required Netlify environment configuration remains:
- `JAMOSXR_CONTACT_FROM`
- `JAMOSXR_CONTACT_RECIPIENT`
- `NETLIFY_EMAILS_PROVIDER`
- `NETLIFY_EMAILS_PROVIDER_API_KEY`
- `NETLIFY_EMAILS_SECRET`

The browser client still posts to `/api/contact-email`; it does not control recipient/provider secrets and does not leave immersive XR through `mailto:`.
