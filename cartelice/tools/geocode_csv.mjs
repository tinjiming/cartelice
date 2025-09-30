// server/geocode_csv.mjs
import fs from 'fs';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import fetch from 'node-fetch';
import 'dotenv/config';


const key = process.env.GOOGLE_MAPS_API_KEY;
if (!key) { console.error('請 export GOOGLE_MAPS_API_KEY'); process.exit(1); }

const inPath = process.argv[2];
const outPath = process.argv[3] || 'pending_geocoded.csv';
if (!inPath) { console.error('用法：node server/geocode_csv.mjs pending.csv [output.csv]'); process.exit(1); }

const raw  = fs.readFileSync(inPath, 'utf8');
const rows = parse(raw, { columns: true, trim: true, skip_empty_lines: true });

const results = [];
for (const r of rows) {
  const addr = r['地址'] || '';
  if (!addr) continue;

  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(addr)}&region=tw&key=${key}`;
  const res = await fetch(url);
  const data = await res.json();
  const first = data.results?.[0];
  const loc = first?.geometry?.location || {};

  results.push({
    restaurant_id: r['restaurant_id'],   // 保留原始 id，等等靠這個回寫 DB
    name:          r['餐廳'] || '',
    address:       addr,
    lat:           loc.lat ?? '',
    lng:           loc.lng ?? '',
  });

  await new Promise(r => setTimeout(r, 150)); // 放慢一點避免被限流
}

const csv = stringify(results, { header: true });
fs.writeFileSync(outPath, csv, 'utf8');
console.log(`OK → ${outPath}（${results.length} 筆）`);
