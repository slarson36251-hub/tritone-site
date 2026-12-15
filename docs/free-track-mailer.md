# Free-track mailer (Apps Script)

`/free-track` posts the sign-up to the **Tritone Free Track Portal** Apps Script web app
(Scott's Google account, script.google.com; endpoint in `src/lib/freetrack.ts`). The script:

1. appends a row to the "Tritone Free Track Signups" sheet (`Signups` tab; Source column = `track`), and
2. emails the fan. When the request carries `gift: <key>` (from a `?track=<key>` QR link) it sends the
   branded gift email for that key (`GIFTS` in the script); otherwise the original catalog free-track email.

Current gift keys (added 2026-12-15, deployment version 5):

| key | sends |
| --- | --- |
| `lucky-7` | all 9 Lucky 7 songs: "Download Album" (ZIP) button + one link per MP3, then Venmo / PayPal tip buttons |
| `mood-indigo` | Lucky 7 "Mood Indigo" only |

The email links to files on this site: `/audio/lucky-7/*.mp3`, the ZIP that `scripts/band-zips.mjs` builds
at deploy, and the logo at `/email/tritone-wordmark-white.png`. Keep those paths stable.

The script's Lucky 7 song list is a copy of `src/content/bands/lucky-7.md`: when a song is added there,
add it to `L7_` in the script too, then **Deploy > Manage deployments > edit > New version > Deploy**
(keeps the same /exec URL). Rolling back = pick the previous version there.
