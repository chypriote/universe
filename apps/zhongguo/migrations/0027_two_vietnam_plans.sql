-- Hanoi has its own Season: October to April. Ho Chi Minh City keeps November to April.
UPDATE provinces SET name = 'Northern Vietnam', name_zh = '越南北部', season = 3599 WHERE name = 'Vietnam'; -- Oct-Apr
INSERT INTO provinces (name, name_zh, season) VALUES ('Southern Vietnam', '越南南部', 3087); -- Nov-Apr
UPDATE cities SET province_id = (SELECT id FROM provinces WHERE name = 'Southern Vietnam') WHERE name = 'Ho Chi Minh City';

-- Two Vietnam plans, each a round trip from one City: 14 Days in Hanoi, 14 Days in Ho Chi Minh City.
UPDATE plans SET slug = 'vietnam-hanoi', title = 'Vietnam from Hanoi' WHERE slug = 'vietnam';
UPDATE plan_days SET city_id = (SELECT id FROM cities WHERE name = 'Hanoi'), title = 'Hanoi'
WHERE plan_id = (SELECT id FROM plans WHERE slug = 'vietnam-hanoi');
INSERT INTO plans (slug, title, visible, search_flights) VALUES ('vietnam-ho-chi-minh', 'Vietnam from Ho Chi Minh City', 1, 1);
WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 14)
INSERT INTO plan_days (plan_id, position, city_id, title, notes)
SELECT plans.id, n.i, cities.id, cities.name, ''
FROM n JOIN plans ON plans.slug = 'vietnam-ho-chi-minh' JOIN cities ON cities.name = 'Ho Chi Minh City';

-- Japan Season: April to June, September to October.
UPDATE provinces SET season = 824 WHERE name = 'Japan';
