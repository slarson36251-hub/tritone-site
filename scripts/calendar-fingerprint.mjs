// Prints a short fingerprint of the Music calendar, so the scheduled workflow can
// rebuild the site as soon as Scott edits a show, without a full build every time.
//
// Reads the same source the build reads (src/lib/shows.ts): the Calendar API when
// GOOGLE_CALENDAR_API_KEY is set, else the calendar's public iCal feed.
// PRIVACY: the Actions log of this public repo is public, so this prints ONLY a hash,
// never a title, a time or a location. It never reads the Hummingbird Hut calendar.
//
// Output: "fingerprint=<16 hex>" appended to $GITHUB_OUTPUT (and echoed). On any
// failure it prints "fingerprint=unknown", which makes the workflow rebuild anyway.

import { createHash } from "node:crypto";
import { appendFileSync } from "node:fs";

const DEFAULT_ID = "226gr9pmhmg1mcrfmm1fre0nf4@group.calendar.google.com";
const id = process.env.MUSIC_CALENDAR_ID || DEFAULT_ID;
const key = process.env.GOOGLE_CALENDAR_API_KEY || "";

async function viaApi() {
  const parts = [];
  let pageToken;
  do {
    const params = new URLSearchParams({
      key,
      timeMin: new Date(Date.now() - 2 * 864e5).toISOString(),
      singleEvents: "false",
      showDeleted: "true",
      maxResults: "2500",
      ...(pageToken ? { pageToken } : {}),
    });
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(id)}/events?${params}`, {
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Calendar API ${res.status}`);
    const data = await res.json();
    for (const e of data.items ?? []) parts.push(`${e.id}|${e.updated}|${e.status}`);
    pageToken = data.nextPageToken;
  } while (pageToken);
  return parts.sort().join("\n");
}

async function viaIcs() {
  const res = await fetch(`https://calendar.google.com/calendar/ical/${encodeURIComponent(id)}/public/basic.ics`, {
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`iCal feed ${res.status}`);
  // DTSTAMP is the time of the download, so it changes on every fetch: drop it.
  return (await res.text())
    .replace(/\r?\n[ \t]/g, "")
    .split(/\r?\n/)
    .filter((l) => !/^DTSTAMP[:;]/.test(l))
    .join("\n");
}

let fingerprint = "unknown";
try {
  if (/hummingbird/i.test(id)) throw new Error("refusing to read the Hut calendar");
  const body = key ? await viaApi().catch(viaIcs) : await viaIcs();
  fingerprint = createHash("sha256").update(body).digest("hex").slice(0, 16);
} catch (err) {
  console.warn(`Calendar fingerprint failed (${err?.message ?? err}); the workflow will rebuild.`);
}
console.log(`fingerprint=${fingerprint}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `fingerprint=${fingerprint}\n`);
