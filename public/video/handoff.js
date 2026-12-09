// Sends one of Tritone's own videos to the Instagram/Facebook tab that opened this window,
// so it can be attached to a post without a file picker. Only those two origins receive it.
(async () => {
  const s = document.getElementById('s');
  const q = new URLSearchParams(location.search);
  const name = (q.get('f') || '').replace(/[^a-z0-9.\-]/gi, '');
  const allowed = ['https://www.instagram.com', 'https://www.facebook.com', 'https://business.facebook.com'];
  const to = q.get('to');
  if (!name.endsWith('.mp4') || !allowed.includes(to) || !window.opener) { s.textContent = 'Nothing to hand off.'; return; }
  const b = await (await fetch('/video/' + name)).blob();
  window.opener.postMessage({ tritoneVideo: new File([b], name, { type: 'video/mp4' }) }, to);
  s.textContent = 'Sent ' + Math.round(b.size / 1024) + ' KB.';
})();
