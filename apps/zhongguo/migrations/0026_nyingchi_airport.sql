-- Nyingchi Mainling airport, so `npm run china` also searches flights to Nyingchi. Direct weekdays unknown (0).
INSERT OR IGNORE INTO airports (code, city_id, direct_weekdays) SELECT 'LZY', id, 0 FROM cities WHERE name = 'Nyingchi';
