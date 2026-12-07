-- Tibet plan, 12 Days (Lhasa, Nyingchi, Shigatse, Everest base camp, Namtso), so `npm run china` searches its Fare windows.
-- Season of Tibet is May to September (Nico, 2026-12-07). Bit 0 = January.
UPDATE provinces SET season = 496 WHERE name = 'Tibet';

INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Lhasa', '拉萨', id, 91.1145, 29.6442, 1 FROM provinces WHERE name = 'Tibet'
AND NOT EXISTS (SELECT 1 FROM cities WHERE name = 'Lhasa');
INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Nyingchi', '林芝', id, 94.3624, 29.6491, 1 FROM provinces WHERE name = 'Tibet'
AND NOT EXISTS (SELECT 1 FROM cities WHERE name = 'Nyingchi');
INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Basum Tso', '巴松措', id, 93.9190, 30.0010, 0 FROM provinces WHERE name = 'Tibet'
AND NOT EXISTS (SELECT 1 FROM cities WHERE name = 'Basum Tso');
INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Shigatse', '日喀则', id, 88.8808, 29.2669, 1 FROM provinces WHERE name = 'Tibet'
AND NOT EXISTS (SELECT 1 FROM cities WHERE name = 'Shigatse');
INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Tingri', '定日', id, 87.1236, 28.6564, 0 FROM provinces WHERE name = 'Tibet'
AND NOT EXISTS (SELECT 1 FROM cities WHERE name = 'Tingri');
INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Namtso', '纳木错', id, 90.5500, 30.7200, 0 FROM provinces WHERE name = 'Tibet'
AND NOT EXISTS (SELECT 1 FROM cities WHERE name = 'Namtso');

INSERT OR IGNORE INTO airports (code, city_id, direct_weekdays) SELECT 'LXA', id, 0 FROM cities WHERE name = 'Lhasa';

-- A Tibet plan may already exist (moved from the old Trip, with no Days).
INSERT OR IGNORE INTO plans (slug, title, visible, search_flights) VALUES ('tibet', 'Tibet', 1, 1);

WITH d (position, city, title) AS (VALUES
  (1, 'Lhasa', 'Arrive in Lhasa'),
  (2, 'Nyingchi', 'Lhasa to Kading Valley to Nyingchi'),
  (3, 'Basum Tso', 'Nyingchi to Sejila Pass, Lulang forest and Bero Tso to Basum Tso'),
  (4, 'Basum Tso', 'Basum Tso (island, Tsozong monastery, Jieba village) and back to Lhasa'),
  (5, 'Lhasa', 'Lhasa: Tibetan culture and Sera monastery'),
  (6, 'Lhasa', 'Potala Palace, Jokhang Temple and Barkhor Street'),
  (7, 'Shigatse', 'Lhasa to Yamdrok Lake and Karola Glacier to Shigatse'),
  (8, 'Tingri', 'Shigatse to Gyawu La Pass and Rongbuk monastery to Everest base camp'),
  (9, 'Shigatse', 'Everest base camp to Gyatso La Pass viewpoint to Shigatse'),
  (10, 'Lhasa', 'Shigatse to Tashilhunpo monastery to Lhasa'),
  (11, 'Namtso', 'Lhasa to Namtso (Tashi peninsula) and back to Lhasa'),
  (12, 'Lhasa', 'Leave Lhasa'))
INSERT INTO plan_days (plan_id, position, city_id, title, notes)
SELECT plans.id, d.position, cities.id, d.title, ''
FROM d JOIN plans ON plans.slug = 'tibet' JOIN cities ON cities.name = d.city
WHERE NOT EXISTS (SELECT 1 FROM plan_days WHERE plan_id = plans.id);
