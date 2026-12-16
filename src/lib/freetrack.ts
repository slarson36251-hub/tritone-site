/**
 * /free-track sign-up, posting to the free-track Apps Script web app that the
 * Squarespace /free-track code block used (endpoint from the site archive, site-wide.md).
 *
 * The original block's script was not captured in the archive, so the exact body
 * format it used is not on record. To stay compatible with either common Apps Script
 * pattern, the request carries the fields twice, as a CORS "simple request" (no preflight):
 *   - in the query string, so a doPost reading e.parameter.firstName etc. sees them, and
 *   - as a JSON text/plain body, so a doPost doing JSON.parse(e.postData.contents) sees them.
 * Any 2xx answer that is not an explicit {ok:false} counts as success.
 * Fields: firstName, lastName, email (plus `name`, the two joined).
 */

import { track } from "./track";

export const ENDPOINT =
  "https://script.google.com/macros/s/AKfycby7DXnYPXt2odT9N5PLVtecmN9ZJNuJFt20iwsX8rMxPHS5TJu6g5QXnfWEO3U2ejI_eA/exec";

/**
 * Song gifts picked by a ?track= link (the gig QR signs). The visitor signs up as usual and goes
 * straight to the tip screen; the key is passed to the Apps Script as `gift` (plus a readable
 * `track`), and the script emails the matching branded download (see docs/free-track-mailer.md).
 */
export const GIFTS: Record<string, { title: string; band: string; src: string; file: string }> = {
  "mood-indigo": {
    title: "Mood Indigo",
    band: "Lucky 7",
    src: "/audio/lucky-7/mood-indigo.mp3",
    file: "lucky-7-mood-indigo-tritone-productions.mp3",
  },
};
/** Keys that give a band's whole set of recordings (the list rendered into #ft-album) instead of one song. */
const ALBUMS: Record<string, { band: string }> = {
  "lucky-7": { band: "Lucky 7" }, // printed on the Dec 2026 tip-the-band QR signs
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function initFreeTrack() {
  const root = document.getElementById("ft-root");
  if (!root || root.dataset.ready) return;
  root.dataset.ready = "1";
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;

  const screens = {
    choose: q("[data-screen=choose]"),
    form: q("[data-screen=form]"),
    tip: q("[data-screen=tip]"),
    thanks: q("[data-screen=thanks]"),
  };
  const go = (name: keyof typeof screens) => {
    (Object.keys(screens) as (keyof typeof screens)[]).forEach((k) => (screens[k].hidden = k !== name));
    const h = screens[name].querySelector<HTMLElement>("h1, h2");
    h?.setAttribute("tabindex", "-1");
    h?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  };

  const form = q<HTMLFormElement>("#ft-form");
  const first = q<HTMLInputElement>("#ft-first");
  const last = q<HTMLInputElement>("#ft-last");
  const email = q<HTMLInputElement>("#ft-email");
  const msg = q("#ft-msg");
  const btn = q<HTMLButtonElement>("#ft-submit");
  let busy = false;
  const openedAt = Date.now();
  const hp = q<HTMLInputElement>("#ft-company");

  const key = new URLSearchParams(location.search).get("track") || "";
  const gift = GIFTS[key];
  const albumEl = q("#ft-album");
  const album = ALBUMS[key] && Number(albumEl.dataset.count) > 0 ? ALBUMS[key] : null;
  if (album) {
    const n = albumEl.dataset.count;
    q("#ft-title").textContent = "A free album, on us";
    q("#ft-want").textContent = "Get the free album";
    q("#ft-lede").textContent = `Leave your name and email and we’ll send you all ${n} ${album.band} recordings to keep. Or just tip the band.`;
    q("#ft-form-lede").textContent = `Your name and email, and all ${n} ${album.band} recordings are on the way.`;
    q("#ft-inbox").textContent = `Your ${album.band} songs are on the way to your inbox. Check your email in a minute or two.`;
  }
  if (gift) {
    q("#ft-lede").textContent = `Leave your name and email and we’ll send you ${gift.band}'s “${gift.title}” to keep. Or just tip the band.`;
    q("#ft-inbox").textContent = `“${gift.title}” is on the way to your inbox. Check your email in a minute or two.`;
  }

  const rules: [HTMLInputElement, (v: string) => boolean][] = [
    [first, (v) => v.length > 0],
    [email, (v) => EMAIL_RE.test(v)],
  ];
  const check = (el: HTMLInputElement, test: (v: string) => boolean) => {
    const ok = test(el.value.trim());
    if (ok) el.removeAttribute("aria-invalid"); else el.setAttribute("aria-invalid", "true");
    return ok;
  };
  rules.forEach(([el, t]) => {
    el.addEventListener("blur", () => { if (el.value.trim()) check(el, t); });
    el.addEventListener("input", () => { if (el.getAttribute("aria-invalid")) check(el, t); });
  });

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (busy) return;
    msg.hidden = true;
    let bad: HTMLInputElement | null = null;
    for (const [el, t] of rules) if (!check(el, t) && !bad) bad = el;
    if (bad) { bad.focus(); return; }

    // Bot traps: filled honeypot or a sub-3-second fill. Show the normal next screen, send nothing.
    if (hp.value || Date.now() - openedAt < 3000) { go("tip"); return; }

    const data = {
      firstName: first.value.trim(),
      lastName: last.value.trim(),
      email: email.value.trim(),
      name: (first.value.trim() + " " + last.value.trim()).trim(),
      ...(gift ? { track: gift.title + " (" + gift.band + ")", gift: key } : album ? { track: "All " + album.band + " recordings", gift: key } : {}),
    };
    busy = true;
    btn.disabled = true;
    btn.textContent = "Sending…";

    fetch(ENDPOINT + "?" + new URLSearchParams(data).toString(), { method: "POST", body: JSON.stringify(data) })
      .then(async (r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        let body: any = null;
        try { body = await r.json(); } catch { /* a non-JSON 2xx still means the row went in */ }
        if (body && (body.ok === false || body.result === "error")) throw new Error(String(body.error || body.message || "rejected"));
        track("free_track", "signup"); // never the name or email

        go("tip");
      })
      .catch(() => {
        msg.hidden = false;
        msg.innerHTML = 'That didn’t go through. Try again in a moment, or write to <a href="mailto:scott@tritone-productions.com">scott@tritone-productions.com</a>.';
      })
      .finally(() => {
        busy = false;
        btn.disabled = false;
        btn.textContent = "Send it";
      });
  });

  root.querySelectorAll<HTMLAnchorElement>("[data-tip]").forEach((a) =>
    a.addEventListener("click", () => {
      track("free_track", "tip_" + (a.dataset.tip || "link").toLowerCase());
      if (screens.form.hidden) setTimeout(() => go("thanks"), 400);
    }),
  );
  q("[data-want]").addEventListener("click", () => { track("free_track", "want_music"); go("form"); first.focus(); });
  q("[data-back]").addEventListener("click", () => go("choose"));
  q("[data-skip]").addEventListener("click", () => go("thanks"));
  q("[data-restart]").addEventListener("click", () => { form.reset(); go("choose"); });
}
