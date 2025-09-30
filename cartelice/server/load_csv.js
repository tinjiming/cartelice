// server/load_csv.js
const fs = require('fs');
const parse = require('csv-parse').parse;
const Database = require('better-sqlite3');

const input = process.argv[2];
if (!input) { console.error('用法：node load_csv.js ./restaurants_with_coords.csv'); process.exit(1); }

const db = new Database('restaurants.db');
db.exec(fs.readFileSync('schema.sql', 'utf8'));

const insert = db.prepare(`
  INSERT INTO restaurants (name, region, cuisine, stars, address, phone, website, booking, social, lat, lng)
  VALUES (@name, @region, @cuisine, @stars, @address, @phone, @website, @booking, @social, @lat, @lng)
`);

const csvText = fs.readFileSync(input, 'utf8');
parse(csvText, { columns: true, trim: true, skip_empty_lines: true }, (err, rows) => {
  if (err) throw err;
  const cleaned = rows.map(r => ({
    name: r.name || r['餐廳'] || '',
    region: r.region || r['地區'] || '',
    cuisine: r.cuisine || r['菜系'] || '',
    stars: r.stars || r['星級'] || '',
    address: r.address || r['地址'] || '',
    phone: r.phone || r['電話'] || '',
    website: r.website || r['官方網站'] || '',
    booking: r.booking || r['訂位網站'] || '',
    social: r.social || r['社群'] || '',
    lat: parseFloat(r.lat || r['緯度']),
    lng: parseFloat(r.lng || r['經度']),
  })).filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lng));

  const tx = db.transaction((items)=>items.forEach(i=>insert.run(i)));
  tx(cleaned);
  console.log(`Inserted ${cleaned.length} rows into restaurants.db`);
});
