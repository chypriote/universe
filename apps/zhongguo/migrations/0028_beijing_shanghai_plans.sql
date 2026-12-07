-- Two 14-day city plans, so `npm run china` searches Beijing and Shanghai in their good months.
-- Seasons are per Province, so these also apply to other plans with Days there.
UPDATE provinces SET season = 280 WHERE name = 'Beijing'; -- Apr, May, Sep
UPDATE provinces SET season = 536 WHERE name = 'Shanghai'; -- Apr, May, Oct

INSERT INTO plans (slug, title, visible, search_flights) VALUES ('beijing', 'Beijing', 1, 1);
INSERT INTO plans (slug, title, visible, search_flights) VALUES ('shanghai', 'Shanghai', 1, 1);

WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 14)
INSERT INTO plan_days (plan_id, position, city_id, title, notes)
SELECT plans.id, n.i, cities.id, cities.name, ''
FROM n JOIN plans ON plans.slug = 'beijing' JOIN cities ON cities.name = 'Beijing';

WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 14)
INSERT INTO plan_days (plan_id, position, city_id, title, notes)
SELECT plans.id, n.i, cities.id, cities.name, ''
FROM n JOIN plans ON plans.slug = 'shanghai' JOIN cities ON cities.name = 'Shanghai';
