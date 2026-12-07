-- Tibet plan grows from 12 to 21 Days (Nico, 2026-12-07): the 12 Days stay, Day 12 (Leave Lhasa) moves to the end,
-- and a Kailash trek (Lhasa, Shigatse, Saga, Darchen, back) and a Shannan day follow Day 11.
INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Saga', '萨嘎', id, 85.2327, 29.3300, 0 FROM provinces WHERE name = 'Tibet'
AND NOT EXISTS (SELECT 1 FROM cities WHERE name = 'Saga');
INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Darchen', '塔钦', id, 81.2880, 30.9990, 0 FROM provinces WHERE name = 'Tibet'
AND NOT EXISTS (SELECT 1 FROM cities WHERE name = 'Darchen');
INSERT INTO cities (name, name_zh, province_id, lng, lat, major)
SELECT 'Tsetang', '泽当', id, 91.7667, 29.2500, 0 FROM provinces WHERE name = 'Tibet'
AND NOT EXISTS (SELECT 1 FROM cities WHERE name = 'Tsetang');

-- Day 12 was "Leave Lhasa"; it becomes the first Kailash Day. Only while it is still unchanged.
UPDATE plan_days SET city_id = (SELECT id FROM cities WHERE name = 'Shigatse'), title = 'Lhasa to Shigatse'
WHERE position = 12 AND title = 'Leave Lhasa' AND plan_id = (SELECT id FROM plans WHERE slug = 'tibet');

WITH d (position, city, title) AS (VALUES
  (13, 'Saga', 'Shigatse to Saga'),
  (14, 'Darchen', 'Saga to Darchen, at the foot of Mount Kailash'),
  (15, 'Darchen', 'Kailash trek, day 1'),
  (16, 'Darchen', 'Kailash trek, day 2, and back to Darchen'),
  (17, 'Saga', 'Darchen to Saga'),
  (18, 'Shigatse', 'Saga to Shigatse'),
  (19, 'Lhasa', 'Shigatse to Lhasa'),
  (20, 'Tsetang', 'Lhasa to Samye monastery and Yumbulagang to Tsetang'),
  (21, 'Lhasa', 'Tsetang to Lhasa and leave'))
INSERT INTO plan_days (plan_id, position, city_id, title, notes)
SELECT plans.id, d.position, cities.id, d.title, ''
FROM d JOIN plans ON plans.slug = 'tibet' JOIN cities ON cities.name = d.city
WHERE NOT EXISTS (SELECT 1 FROM plan_days WHERE plan_id = plans.id AND position = d.position);
