// Fetch district boundary (Nominatim), water + tambons (Overpass), elevation tiles (AWS terrain tiles).
import fs from 'node:fs';
import path from 'node:path';

const out = 'data';
fs.mkdirSync(out, { recursive: true });
const UA = 'tour-the-wang-map/1.0 (local video project)';

/* ---------- district polygon from Nominatim ---------- */
{
  const r = await fetch('https://nominatim.openstreetmap.org/search?q=%E0%B8%AD%E0%B8%B3%E0%B9%80%E0%B8%A0%E0%B8%AD%E0%B8%A7%E0%B8%B1%E0%B8%87%E0%B8%AA%E0%B8%B2%E0%B8%A1%E0%B8%AB%E0%B8%A1%E0%B8%AD&format=json&polygon_geojson=1&limit=1', { headers: { 'User-Agent': UA } });
  const j = await r.json();
  fs.writeFileSync(path.join(out, 'district.json'), JSON.stringify(j[0]));
  console.log('district', j[0].osm_id, j[0].geojson.type, 'polys', j[0].geojson.type === 'MultiPolygon' ? j[0].geojson.coordinates.length : 1, j[0].boundingbox.join(','));
}

async function overpass(q) {
  for (const host of ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter']) {
    try {
      const r = await fetch(host, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(110000) });
      const t = await r.text();
      if (r.ok && t.trim().startsWith('{')) return JSON.parse(t);
      console.log(host, r.status, t.slice(0, 80).replace(/\n/g, ' '));
    } catch (e) { console.log(host, String(e).slice(0, 80)); }
  }
  throw new Error('overpass failed');
}

/* ---------- water inside bbox ---------- */
const bb = '16.78,103.26,17.25,103.72';
const wat = await overpass(`[out:json][timeout:90];(way["natural"="water"](${bb});rel["natural"="water"](${bb});way["waterway"~"river|stream|canal"](${bb});rel["waterway"~"river|stream|canal"](${bb}););out geom;`);
fs.writeFileSync(path.join(out, 'water_geom.json'), JSON.stringify(wat));
console.log('water elements', wat.elements.length, 'named:', wat.elements.filter(e => e.tags && e.tags.name).map(e => e.tags.name).slice(0, 25).join(' | '));

/* ---------- tambons in bbox ---------- */
const tam = await overpass(`[out:json][timeout:90];rel["boundary"="administrative"]["admin_level"="8"](${bb});out geom;`);
fs.writeFileSync(path.join(out, 'tambons_geom.json'), JSON.stringify(tam));
const names = tam.elements.map(e => e.tags && (e.tags['name:th'] || e.tags.name));
console.log('tambons', tam.elements.length, names.join(','));

/* ---------- elevation tiles z12 over bbox ---------- */
const z = 12;
const bbox = { north: 17.25, south: 16.78, west: 103.26, east: 103.72 };
const n = 2 ** z;
const lon2x = lon => (lon + 180) / 360 * n;
const lat2y = lat => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n;
const x0 = Math.floor(lon2x(bbox.west)), x1 = Math.floor(lon2x(bbox.east));
const y0 = Math.floor(lat2y(bbox.north)), y1 = Math.floor(lat2y(bbox.south));
fs.mkdirSync(path.join(out, 'tiles'), { recursive: true });
const jobs = [];
for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) jobs.push([x, y]);
let ok = 0;
for (let i = 0; i < jobs.length; i += 8) {
  await Promise.all(jobs.slice(i, i + 8).map(async ([x, y]) => {
    const f = path.join(out, 'tiles', `${z}_${x}_${y}.png`);
    if (fs.existsSync(f)) { ok++; return; }
    const r = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, { headers: { 'User-Agent': UA } });
    if (r.ok) { fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())); ok++; } else console.log('tile fail', x, y, r.status);
  }));
}
console.log('tiles', ok, '/', jobs.length, 'range', x0, x1, y0, y1);
fs.writeFileSync(path.join(out, 'tiles.json'), JSON.stringify({ z, x0, x1, y0, y1, ...bbox }));
