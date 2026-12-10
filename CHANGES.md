# Changes

## v4: editable bonus offers, projector tiles, "AI-ready website"
- **/admin: Bonus offers editor.** Edit the wording of the Brar Mortgages and Goodwill Inspections offers: projector name, phone headline, phone details, sponsor line, and the name in leads/CSV. Each card has a live preview and a Restore default button. Changes reach phones and the projector within about 15 seconds, are kept across Resets, and need no redeploy.
- **Projector:** a "Plus 9 bonus gifts" row with one tile per offer and its sponsor, using the live wording.
- **Copy:** "Website" is now "AI-ready website" everywhere: prize names ("… FREE: AI-ready Website + AI Agent"), the reveal, form and confirmation pills, the closed screen, the projector sub-line, the dashboard and the CSV.

## v3: no emails, leads dashboard
- **Email removed.** No emails are sent. The email template, `lib/email.ts` and `/preview/email` are gone.
- **New `/admin` leads dashboard** (host-key protected): live totals, what's left of each prize and bonus, every lead with search, guests who unwrapped but didn't claim, and **Export CSV**. The list icon in the projector host bar opens it.
- Copy updated: the confirmation now says "Your gift is claimed!" and asks guests to screenshot their code. The form headline is "Let's get your gift set up", and the projector's closing message no longer mentions an inbox.
- The CSV opens cleanly in Excel (UTF-8 BOM), and values that could run as spreadsheet formulas are neutralised.

## v2: bonus gifts + fix for the drop starting or stopping by itself
- 3 × appraisal fee paid by Brar Mortgages, 3 × 50% off lawyer fees (courtesy of Brar Mortgages), and 3 × 50% off a home inspection with Goodwill Inspections, given on top of the Morus AI prize and spread over the night (`EXPECTED_GUESTS`).
- Shared atomic store on Upstash Redis. Connect it from Vercel → Storage → Upstash for Redis, then redeploy. Without it, Vercel's separate server instances each keep their own countdown.
- More robust polling, friendlier errors, and Reset archives claims instead of deleting them.
