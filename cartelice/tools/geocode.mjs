// server/geocode_csv.mjs  —— 穩定版（根目錄 .env 為主，找不到再用 api/.env）
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import fetch from 'node-fetch';

// 解析目錄
const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);
const CWD        = process.cwd();

// 優先讀「目前工作目錄」的 .env（應該是專案根目錄），讀不到再讀 api/.env
let envPathTried = [];
function loadEnv() {
  const candidates = [
    path.resolve(CWD, '.env'),
    path.resolve(CWD, 'api/.env'),
    path.resolve(__dirname, '../.env'),   // 保險：server/ 的上一層
    path.resolve(__dirname, '../api/.env')
  ];
  for (const p of candidates) {
    envPathTried.push(p);
    if (fs.existsSync(p)) {
      dotenv.config({ path: p });
      return p;
    }
  }
  return null;
}
const usedEnv = loadEnv();

// 允許兩種變數名
const KEY =
  (process.env.GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_KEY || '').trim();

// 除錯輸出
console.log('[geocode_csv] cwd =', CWD);
console.log('[geocode_csv] .env candidates =', envPathTried);
console.log('[geocode_csv] .env used =', usedEnv || '(not found)');
console.log('[geocode_csv] KEY length =', KEY.length);

if (!KEY) {
  console.error(
    '❌ 讀不到 API key。\n' +
    '請檢查：\n' +
    '  1) 專案根目錄有 .env，內容例如：\n' +
    '     GOOGLE_MAPS_API_KEY=你的金鑰\n' +
    '     （或 GOOGLE_MAPS_KEY=你的金鑰）\n' +
    '  2) 從專案根目錄執行：node server/geocode_csv.mjs pending.csv pending_geocoded.csv\n'
  );
  process.exit(1);
}

// 讀入參數與檔案
const inPath  = process.argv[2];
const outPath = process.argv[3] || 'pending_geocoded.csv';
if (!inPath) {
  console.error('用法：node server/geocode_csv.mjs pending.csv [output.csv]');
  process.exit(1);
}
const absIn = path.resolve(CWD, inPath);
if (!fs.existsSync(absIn)) {
  console.error('❌ 找不到檔案：', absIn);
  process.exit(1);
}

// 讀 CSV（支援 UTF-8 BOM）
const raw  = fs.readFileSync(absIn, 'utf8');
const rows = parse(raw, { columns: true, bom: true, trim: true, skip_empty_lines: true });
console.log(`[geocode_csv] 讀到 ${rows.length} 筆 from ${absIn}`);

if (!rows.length) {
  console.error('❗ 檔案為空或欄位名不符，需要包含：restaurant_id, 餐廳, 地址');
  process.exit(1);
}

const results = [];
let ok = 0, skip = 0, err = 0;

for (const r of rows) {
  const rid  = r['restaurant_id'] ?? r['id'] ?? '';
  const name = r['餐廳'] ?? r['name'] ?? '';
  const addr = (r['地址'] ?? r['address'] ?? '').trim();

  if (!addr) { skip++; console.log(`SKIP #${rid} ${name}: 無地址`); continue; }

  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(addr)}&region=tw&key=${KEY}`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    const loc = data?.results?.[0]?.geometry?.location;

    if (data.status === 'OK' && loc) {
      results.push({ restaurant_id: rid, name, address: addr, lat: loc.lat, lng: loc.lng });
      ok++;
      console.log(`OK   #${rid} ${name} → ${loc.lat}, ${loc.lng}`);
    } else {
      skip++;
      console.log(`SKIP #${rid} ${name}: ${data.status}`);
    }
  } catch (e) {
    err++;
    console.log(`ERR  #${rid} ${name}: ${e.message}`);
  }
  // 降低 QPS，避免限流
  await new Promise(r => setTimeout(r, 150));
}

// 輸出 CSV
const absOut = path.resolve(CWD, outPath);
const csv = stringify(results, { header: true });
fs.writeFileSync(absOut, csv, 'utf8');
console.log(`\n✅ 完成：OK=${ok}, SKIP=${skip}, ERR=${err}`);
console.log(`➡️  輸出：${absOut}（${results.length} 筆）`);
