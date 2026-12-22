// Run: node scripts/test-twins.ts
import assert from "node:assert/strict";
import { twinIds } from "../worker/twins.ts";
const r = (id: number, source: string, title: string, lat: number, lng: number) => ({ id, source, title, lat, lng, hidden: 0 });
const M = "British Museum: free entry", B = "Free book swap";
assert.deepEqual([...twinIds([r(586, "osm", M, 51.5194, -0.127), r(12581, "curated", M, 51.51945, -0.12697)])], [586]); // our checked copy stays
assert.deepEqual([...twinIds([r(3, "osm", M, 55.947, -3.19), r(2, "osm", M, 55.947, -3.19001)])], [3]); // the older map point stays
assert.deepEqual([...twinIds([r(1, "osm", B, 51.5, 0), r(2, "osm", B, 51.5005, 0)])], []); // two boxes 55 m apart are two boxes
assert.deepEqual([...twinIds([r(1, "osm", B, 51.5, 0), r(2, "osm", B, 51.50001, 0)])], [2]); // the same spot twice
assert.deepEqual([...twinIds([r(1, "osm", "Town Museum: free entry", 51.5, 0), r(2, "osm", "Town Museum: free entry", 53, 0)])], []); // same name, other town
assert.deepEqual([...twinIds([r(1, "curated", "10% off for students", 51.5, 0), r(2, "curated", "10% off for students", 51.5, 0)])], []); // two shops, one mall
assert.deepEqual([...twinIds([r(1, "osm", "Leeds City Museum: free entry", 53.8, -1.54), r(2, "curated", "Leeds City Museum: free entry, no ticket needed", 53.8, -1.5401)])], [1]);
assert.deepEqual([...twinIds([r(1, "osm", "National Gallery: free entry", 55.95, -3.19), r(2, "curated", "Scottish National Gallery: free admission", 55.95, -3.1901)])], [1]);
assert.deepEqual([...twinIds([r(1, "osm", "Henry Moore Institute: free entry", 53.8, -1.54), r(2, "curated", "Reservoir (free exhibition to 10 Jan)", 53.8, -1.54)])], []); // a show inside a museum is its own item
console.log("twins: all ok");
