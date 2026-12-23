// Build web/data/map.json from tiles + OSM geojson.
import fs from 'node:fs';
import { PNG } from './render/node_modules/pngjs/lib/png.js';

const D = 'data/';
const meta = JSON.parse(fs.readFileSync(D + 'tiles.json', 'utf8'));
const { z, x0, x1, y0, y1 } = meta;
const TW = (x1 - x0 + 1) * 256, TH = (y1 - y0 + 1) * 256;
const elev = new Float32Array(TW * TH);
for (let tx = x0; tx <= x1; tx++) for (let ty = y0; ty <= y1; ty++) {
  const png = PNG.sync.read(fs.readFileSync(`${D}tiles/${z}_${tx}_${ty}.png`));
  const ox = (tx - x0) * 256, oy = (ty - y0) * 256;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const i = (y * 256 + x) * 4;
    const v = png.data[i] * 256 + png.data[i + 1] + png.data[i + 2] / 256 - 32768;
    elev[(oy + y) * TW + ox + x] = v;
  }
}
const n = 2 ** z;
const px2lon = px => px / (n * 256) * 360 - 180;
const px2lat = py => { const yy = py / (n * 256); return Math.atan(Math.sinh(Math.PI * (1 - 2 * yy))) * 180 / Math.PI; };
const bounds = { west: px2lon(x0 * 256), east: px2lon((x1 + 1) * 256), north: px2lat(y0 * 256), south: px2lat((y1 + 1) * 256) };
const sample = (lon, lat) => {
  const px = (lon - bounds.west) / (bounds.east - bounds.west) * TW;
  const py = (bounds.north - lat) / (bounds.north - bounds.south) * TH;
  const ix = Math.max(0, Math.min(TW - 2, Math.floor(px))), iy = Math.max(0, Math.min(TH - 2, Math.floor(py)));
  const fx = Math.min(1, Math.max(0, px - ix)), fy = Math.min(1, Math.max(0, py - iy));
  const e = elev;
  return (e[iy * TW + ix] * (1 - fx) + e[iy * TW + ix + 1] * fx) * (1 - fy) + (e[(iy + 1) * TW + ix] * (1 - fx) + e[(iy + 1) * TW + ix + 1] * fx) * fy;
};

// grid for the mesh: GW x GH nodes across tile bounds
const GW = 360, GH = 360;
const grid = new Float32Array(GW * GH);
let gmin = 1e9, gmax = -1e9;
for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
  const lon = bounds.west + (bounds.east - bounds.west) * i / (GW - 1);
  const lat = bounds.north + (bounds.south - bounds.north) * j / (GH - 1);
  const v = Math.round(sample(lon, lat) * 10) / 10;
  grid[j * GW + i] = v; if (v < gmin) gmin = v; if (v > gmax) gmax = v;
}
console.log('elev range', gmin, gmax, 'bounds', bounds);

// district polygon
const dist = JSON.parse(fs.readFileSync(D + 'district.json', 'utf8'));
const geom = dist.geojson;
const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
const distRings = polys.map(p => p[0].map(([lon, lat]) => [Math.round(lon * 1e5) / 1e5, Math.round(lat * 1e5) / 1e5]));
// elevation stats inside district (coarse)
let dmin = 1e9, dmax = -1e9, dsum = 0, dcnt = 0;
for (let j = 0; j < 200; j++) for (let i = 0; i < 200; i++) {
  const lon = bounds.west + (bounds.east - bounds.west) * i / 199;
  const lat = bounds.north + (bounds.south - bounds.north) * j / 199;
  if (!inPoly(lon, lat, distRings[0])) continue;
  const v = sample(lon, lat); dmin = Math.min(dmin, v); dmax = Math.max(dmax, v); dsum += v; dcnt++;
}
console.log('district elev min/mean/max', dmin.toFixed(0), (dsum / dcnt).toFixed(0), dmax.toFixed(0));

function inPoly(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

// water
const wat = JSON.parse(fs.readFileSync(D + 'water_geom.json', 'utf8'));
const waterPolys = [], waterLines = [];
for (const e of wat.elements) {
  const tags = e.tags || {}; const name = tags.name || '';
  const isWater = tags.natural === 'water' || tags.water === 'reservoir';
  if (e.type === 'way' && e.geometry) {
    const pts = e.geometry.map(p => [+p.lon.toFixed(5), +p.lat.toFixed(5)]);
    if (isWater && pts.length >= 4) waterPolys.push({ name, pts });
    else if (tags.waterway) waterLines.push({ name, kind: tags.waterway, pts });
  } else if (e.type === 'relation' && e.members) {
    for (const m of e.members) {
      if (!m.geometry) continue;
      const pts = m.geometry.map(p => [+p.lon.toFixed(5), +p.lat.toFixed(5)]);
      if (isWater && pts.length >= 4) waterPolys.push({ name, pts });
      else if (tags.waterway) waterLines.push({ name, kind: tags.waterway, pts });
    }
  }
}
function centroid(pts) { let sx = 0, sy = 0; for (const p of pts) { sx += p[0]; sy += p[1]; } return [sx / pts.length, sy / pts.length]; }
function bbox(pts) { let a = [1e9, 1e9, -1e9, -1e9]; for (const p of pts) { a[0] = Math.min(a[0], p[0]); a[1] = Math.min(a[1], p[1]); a[2] = Math.max(a[2], p[0]); a[3] = Math.max(a[3], p[1]); } return a; }
const wpBig = waterPolys.map(p => ({ name: p.name, area: (bbox(p.pts)[2] - bbox(p.pts)[0]) * (bbox(p.pts)[3] - bbox(p.pts)[1]), c: centroid(p.pts), n: p.pts.length })).sort((a, b) => b.area - a.area).slice(0, 12);
console.log('water polys', waterPolys.length, 'lines', waterLines.length);
console.log(wpBig.map(w => `${w.name || '-'} ${w.area.toFixed(3)} @${w.c[0].toFixed(3)},${w.c[1].toFixed(3)} n${w.n}`).join('\n'));
const ln = waterLines.filter(l => l.name === 'ลำพันชาด');
console.log('lam phan chat lines', ln.length, ln.map(l => l.pts.length + ' ' + bbox(l.pts).map(v => v.toFixed(3)).join(',')).join(' | '));

fs.writeFileSync('web/data/map.json', JSON.stringify({
  bounds, grid: { w: GW, h: GH, values: Array.from(grid, v => Math.round(v)) }, elevMin: Math.round(gmin), elevMax: Math.round(gmax),
  district: distRings, waterPolys, waterLines,
}));
console.log('map.json', (fs.statSync('web/data/map.json').size / 1e6).toFixed(2), 'MB');
