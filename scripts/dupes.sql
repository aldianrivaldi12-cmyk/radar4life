-- Read-only duplicate audit. Run with the Cloudflare D1 tool or: npx wrangler d1 execute radar4life --remote --file scripts/dupes.sql
-- 1) Live items that share title + venue + start time (same real-world item listed more than once)
SELECT source, lower(title) t, lower(place_name) p, start_at, COUNT(*) n, group_concat(id) ids
FROM items WHERE hidden=0 AND end_at>strftime('%s','now')
GROUP BY source, t, p, start_at HAVING n>1 ORDER BY n DESC LIMIT 50;
-- 2) Same title + venue across different sources
SELECT lower(title) t, lower(place_name) p, COUNT(DISTINCT source) sources, group_concat(DISTINCT source) src, group_concat(id) ids
FROM items WHERE hidden=0 AND end_at>strftime('%s','now')
GROUP BY t, p HAVING sources>1 ORDER BY sources DESC LIMIT 50;
