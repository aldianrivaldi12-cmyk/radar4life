// Mini radar for the Feed: where a nearby place is from you, and an honest walking-time estimate.
// Pure functions (no React): scripts/test-radar.ts. Estimates only: straight-line distance, scaled for streets, at an easy walking pace.

export const RADAR_MAX_MILES = 1.5;      // beyond ~30 minutes on foot a walking time stops being useful
export const RADAR_MIN_MILES = 0.05;     // closer than this there is no direction worth drawing
export const RADAR_SCALES = [0.25, 0.5, 1, 2] as const;
const STREET_FACTOR = 1.25;              // streets are longer than the straight line
const WALK_KMH = 4.8;                    // an easy pace, not a brisk one
const MAX_MISMATCH_MILES = 0.3;          // if our own distance disagrees with the server's, the saved location is stale: show nothing

export type LatLng = { lat: number; lng: number };
export type RadarPost = { online: boolean; lat: number; lng: number; distanceMiles: number | null };

export type Radar = {
  miles: number;
  minutes: number;
  /** "about 10 min walk" */
  walkText: string;
  /** "north-east" */
  dirText: string;
  /** degrees clockwise from north, 0..360 */
  bearing: number;
  /** ring scale in miles (outer ring) */
  scaleMiles: number;
  /** dot distance from the centre as a share of the outer ring, 0..1 */
  frac: number;
  label: string;
};

const rad = (d: number) => (d * Math.PI) / 180;
export function haversineMiles(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** Initial compass bearing from a to b, degrees clockwise from north. */
export function bearingDeg(a: LatLng, b: LatLng): number {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
const DIRS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
export const compassWord = (deg: number) => DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

export function walkMinutes(miles: number): number {
  const km = miles * 1.609344 * STREET_FACTOR;
  return Math.max(1, Math.round((km / WALK_KMH) * 60));
}
export function scaleFor(miles: number): number {
  return RADAR_SCALES.find(s => s >= miles * 1.15) ?? RADAR_SCALES[RADAR_SCALES.length - 1];
}
const milesText = (m: number) => (m < 0.1 ? "under 0.1" : m.toFixed(1)) + " mi";

export function radarFor(post: RadarPost, user: LatLng | null): Radar | null {
  if (!user || !Number.isFinite(user.lat) || !Number.isFinite(user.lng)) return null;
  if (post.online || post.distanceMiles == null || !Number.isFinite(post.distanceMiles)) return null;
  if (!Number.isFinite(post.lat) || !Number.isFinite(post.lng) || (post.lat === 0 && post.lng === 0)) return null;
  const mine = haversineMiles(user, post);
  if (Math.abs(mine - post.distanceMiles) > MAX_MISMATCH_MILES) return null; // stale location: do not draw a wrong arrow
  if (mine < RADAR_MIN_MILES || mine > RADAR_MAX_MILES) return null;
  const bearing = bearingDeg(user, post);
  const minutes = walkMinutes(mine);
  const scaleMiles = scaleFor(mine);
  const dirText = compassWord(bearing);
  const walkText = `about ${minutes} min walk`;
  return {
    miles: mine, minutes, walkText, dirText, bearing, scaleMiles,
    frac: Math.min(1, mine / scaleMiles),
    label: `${walkText}, ${milesText(mine)} ${dirText} of you. Estimate from straight-line distance.`,
  };
}
export { milesText };
