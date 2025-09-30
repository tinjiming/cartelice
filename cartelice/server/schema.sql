-- server/schema.sql
DROP TABLE IF EXISTS restaurants;
CREATE TABLE restaurants (
  id INTEGER PRIMARY KEY,
  name    TEXT,
  region  TEXT,
  cuisine TEXT,
  stars   TEXT,
  address TEXT,
  phone   TEXT,
  website TEXT,
  booking TEXT,
  social  TEXT,
  lat REAL,
  lng REAL
);
CREATE INDEX idx_restaurants_latlng ON restaurants(lat, lng);
