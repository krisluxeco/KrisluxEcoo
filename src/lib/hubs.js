// Regional hubs used to name GPS scans and to place courier scans on the map.
const HUBS = [
  ["Begusarai", 25.4182, 86.1272], ["Patna", 25.5941, 85.1376], ["Ranchi", 23.3441, 85.3096], ["Kolkata", 22.5726, 88.3639],
  ["Siliguri", 26.7271, 88.3953], ["Guwahati", 26.1445, 91.7362], ["Bhubaneswar", 20.2961, 85.8245], ["Varanasi", 25.3176, 82.9739],
  ["Lucknow", 26.8467, 80.9462], ["Kanpur", 26.4499, 80.3319], ["Agra", 27.1767, 78.0081], ["Delhi", 28.6139, 77.209],
  ["Gurugram", 28.4595, 77.0266], ["Noida", 28.5355, 77.391], ["Chandigarh", 30.7333, 76.7794], ["Ludhiana", 30.901, 75.8573],
  ["Dehradun", 30.3165, 78.0322], ["Jaipur", 26.9124, 75.7873], ["Udaipur", 24.5854, 73.7125], ["Ahmedabad", 23.0225, 72.5714],
  ["Surat", 21.1702, 72.8311], ["Vadodara", 22.3072, 73.1812], ["Mundra Port", 22.839, 69.7219], ["Mumbai", 19.076, 72.8777],
  ["Bhiwandi", 19.2813, 73.0483], ["Pune", 18.5204, 73.8567], ["Nashik", 19.9975, 73.7898], ["Goa", 15.4909, 73.8278],
  ["Nagpur", 21.1458, 79.0882], ["Indore", 22.7196, 75.8577], ["Bhopal", 23.2599, 77.4126], ["Raipur", 21.2514, 81.6296],
  ["Hyderabad", 17.385, 78.4867], ["Vijayawada", 16.5062, 80.648], ["Visakhapatnam", 17.6868, 83.2185], ["Bengaluru", 12.9716, 77.5946],
  ["Chennai", 13.0827, 80.2707], ["Coimbatore", 11.0168, 76.9558], ["Kochi", 9.9312, 76.2673], ["Thiruvananthapuram", 8.5241, 76.9366],
].map(([name, lat, lng]) => ({ name, lat, lng }));

const ALIASES = { bangalore: "bengaluru", gurgaon: "gurugram", calcutta: "kolkata", bombay: "mumbai", madras: "chennai", cochin: "kochi", vizag: "visakhapatnam" };
const GEOFENCE_KM = 40;

const distanceKm = (a, b) => {
  const r = (d) => (d * Math.PI) / 180;
  const h =
    Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

/** Reads a coordinate pair; null when missing, out of range or 0,0. */
export const parseCoords = (lat, lng) => {
  if (lat === null || lat === undefined || lat === "" || lng === null || lng === undefined || lng === "") return null;
  const a = Number(lat);
  const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180 || (a === 0 && b === 0)) return null;
  return { lat: a, lng: b };
};

/** Geo-fence: the hub whose region contains this point. */
export const hubForCoords = (coords) => {
  if (!coords) return null;
  const near = HUBS.map((h) => ({ h, km: distanceKm(coords, h) })).sort((x, y) => x.km - y.km)[0];
  return near.km <= GEOFENCE_KM ? near.h : null;
};

/** Readable place for a point outside every hub region, e.g. "Near Patna". Empty when nothing is close. */
export const nearPlace = (coords) => {
  if (!coords) return "";
  const near = HUBS.map((h) => ({ h, km: distanceKm(coords, h) })).sort((x, y) => x.km - y.km)[0];
  return near.km <= 200 ? `Near ${near.h.name}` : "";
};

export const hubByName = (text) => {
  let t = String(text || "").toLowerCase();
  for (const [k, v] of Object.entries(ALIASES)) t = t.replace(new RegExp(`\\b${k}\\b`), v);
  return HUBS.find((h) => new RegExp(`\\b${h.name.toLowerCase()}\\b`).test(t)) || null;
};
