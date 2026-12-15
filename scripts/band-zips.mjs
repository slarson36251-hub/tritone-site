// After `astro build`: bundle a band's MP3s (in band-page order) into one ZIP in dist/,
// for the "download everything" button on /free-track?track=<band>. Stored, not deflated:
// MP3s don't compress, and stored entries keep this dependency-free (Node 22 zlib.crc32).
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { crc32 } from "node:zlib";

const BANDS = ["lucky-7"];

function tracksOf(band) {
  const md = readFileSync(`src/content/bands/${band}.md`, "utf8");
  return [...md.matchAll(/src:\s*"(\/audio\/[^"]+\.mp3)"/g)].map((m) => m[1]);
}

function zip(files) {
  const locals = [], centrals = [];
  let offset = 0;
  // Fixed DOS date (2026-12-01) so rebuilds give identical bytes.
  const time = 0, date = ((2026 - 1980) << 9) | (12 << 5) | 1;
  for (const { name, data } of files) {
    const n = Buffer.from(name), crc = crc32(data), size = data.length;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(0, 8);
    lh.writeUInt16LE(time, 10); lh.writeUInt16LE(date, 12); lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(size, 18); lh.writeUInt32LE(size, 22); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(time, 12); ch.writeUInt16LE(date, 14); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(size, 20); ch.writeUInt32LE(size, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, n, data); centrals.push(ch, n);
    offset += 30 + n.length + size;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

for (const band of BANDS) {
  const files = tracksOf(band)
    .filter((src) => existsSync("public" + src))
    .map((src, i) => ({ name: `${band}-tritone-productions/${String(i + 1).padStart(2, "0")} ${src.split("/").pop()}`, data: readFileSync("public" + src) }));
  if (!files.length) continue;
  const out = `dist/audio/${band}/${band}-tritone-productions.zip`;
  writeFileSync(out, zip(files));
  console.log(`band-zips: ${out} (${files.length} songs)`);
}
