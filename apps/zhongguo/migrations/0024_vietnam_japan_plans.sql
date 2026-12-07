-- Vietnam and Japan plans, so `npm run china` searches their Fare windows. Defaults to edit in the admin:
-- 14 Days each, 7 per City, and a Season per country. Direct weekdays unknown (0): searches start on Friday.
INSERT INTO provinces (name, name_zh, season) VALUES ('Vietnam', '越南', 3087); -- Nov-Apr
INSERT INTO provinces (name, name_zh, season) VALUES ('Japan', '日本', 1564); -- Mar-May, Oct-Nov

INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Hanoi', '河内', id, 105.8342, 21.0278, 1 FROM provinces WHERE name = 'Vietnam';
INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Ho Chi Minh City', '胡志明市', id, 106.6297, 10.8231, 1 FROM provinces WHERE name = 'Vietnam';
INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Tokyo', '东京', id, 139.6917, 35.6895, 1 FROM provinces WHERE name = 'Japan';
INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Osaka', '大阪', id, 135.5023, 34.6937, 1 FROM provinces WHERE name = 'Japan';

INSERT INTO airports (code, city_id, direct_weekdays) SELECT 'HAN', id, 0 FROM cities WHERE name = 'Hanoi';
INSERT INTO airports (code, city_id, direct_weekdays) SELECT 'SGN', id, 0 FROM cities WHERE name = 'Ho Chi Minh City';
INSERT INTO airports (code, city_id, direct_weekdays) SELECT 'HND', id, 0 FROM cities WHERE name = 'Tokyo';
INSERT INTO airports (code, city_id, direct_weekdays) SELECT 'KIX', id, 0 FROM cities WHERE name = 'Osaka';

INSERT INTO plans (slug, title, visible, search_flights) VALUES ('vietnam', 'Vietnam', 1, 1);
INSERT INTO plans (slug, title, visible, search_flights) VALUES ('japan', 'Japan', 1, 1);

WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 14)
INSERT INTO plan_days (plan_id, position, city_id, title, notes)
SELECT plans.id, n.i, cities.id, cities.name, ''
FROM n JOIN plans ON plans.slug = 'vietnam'
JOIN cities ON cities.name = CASE WHEN n.i <= 7 THEN 'Hanoi' ELSE 'Ho Chi Minh City' END;

WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 14)
INSERT INTO plan_days (plan_id, position, city_id, title, notes)
SELECT plans.id, n.i, cities.id, cities.name, ''
FROM n JOIN plans ON plans.slug = 'japan'
JOIN cities ON cities.name = CASE WHEN n.i <= 7 THEN 'Tokyo' ELSE 'Osaka' END;
