// server/server.js
const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
const db = new Database(path.join(__dirname, 'restaurants.db'));
const PORT = process.env.BACKEND_PORT || 3001;

// /api/nearby?lat=..&lng=..&radius=..(m)
app.get('/api/nearby', (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);
  const radius = parseInt(req.query.radius || '800', 10);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: 'lat/lng required' });
  }

  const metersToDegLat = m => m / 111320;
  const metersToDegLng = (m, lat) => m / (111320 * Math.cos(lat * Math.PI/180));
  const dLat = metersToDegLat(radius);
  const dLng = metersToDegLng(radius, lat);

  const minLat = lat - dLat, maxLat = lat + dLat;
  const minLng = lng - dLng, maxLng = lng + dLng;

  const rows = db.prepare(`
    SELECT id,name,region,cuisine,stars,address,phone,website,booking,social,lat,lng
    FROM restaurants
    WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?
  `).all(minLat, maxLat, minLng, maxLng);

  const R=6371000, toRad=d=>d*Math.PI/180;
  const hav=(a,b,c,d)=>{
    const dLat=toRad(c-a), dLng=toRad(d-b);
    const A=Math.sin(dLat/2)**2 + Math.cos(toRad(a))*Math.cos(toRad(c))*Math.sin(dLng/2)**2;
    return 2*R*Math.asin(Math.sqrt(A));
  };

  const results = rows.map(r => ({...r, distance: hav(lat,lng,r.lat,r.lng)}))
                      .filter(r => r.distance <= radius)
                      .sort((a,b)=>a.distance-b.distance);

  res.json({ center:{lat,lng}, radius, results });
});

app.listen(PORT, ()=> console.log(`Backend on http://localhost:3306`));
