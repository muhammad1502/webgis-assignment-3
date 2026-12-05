import express from "express";
import { query } from "./db.js";

const app = express();
app.disable("x-powered-by");

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

const CATEGORIES = ["Hospital", "Diagnostic Laboratory"];

// One SELECT list, so every endpoint returns the same properties.
const FEATURE_SQL = `
  json_build_object(
    'type', 'Feature',
    'id', f.id,
    'geometry', ST_AsGeoJSON(f.geom, 6)::json,
    'properties', json_build_object(
      'id', f.id, 'name', f.name, 'category', f.category, 'facility_type', f.facility_type,
      'sub_sector', f.sub_sector, 'address', f.address, 'phone', f.phone, 'timings', f.timings,
      'services', f.services, 'location_accuracy', f.location_accuracy, 'source', f.source
    )
  )`;

const collection = features => ({ type: "FeatureCollection", features });

function badCategory(category) {
  return category !== undefined && category !== "" && !CATEGORIES.includes(category);
}

app.get("/api/health", async (req, res) => {
  const { rows } = await query(
    "SELECT PostGIS_Lib_Version() AS postgis, COUNT(*)::int AS facilities FROM health_facilities");
  res.json({ ok: true, database: "PostgreSQL + PostGIS", ...rows[0] });
});

// GET /api/facilities?category=Hospital&q=lab
app.get("/api/facilities", async (req, res) => {
  const { category, q } = req.query;
  if (badCategory(category)) return res.status(400).json({ error: `category must be one of: ${CATEGORIES.join(", ")}` });

  const where = [];
  const params = [];
  if (category) {
    params.push(category);
    where.push(`f.category = $${params.length}`);
  }
  if (typeof q === "string" && q.trim() !== "") {
    if (q.length > 80) return res.status(400).json({ error: "Search text is too long." });
    // Escape LIKE wildcards so a search for "%" means a literal percent sign.
    params.push(`%${q.trim().replace(/[\\%_]/g, "\\$&")}%`);
    const p = `$${params.length}`;
    where.push(`(f.name ILIKE ${p} OR f.address ILIKE ${p} OR f.services ILIKE ${p})`);
  }

  const { rows } = await query(
    `SELECT ${FEATURE_SQL} AS feature FROM health_facilities f
     ${where.length ? "WHERE " + where.join(" AND ") : ""}
     ORDER BY f.category, f.name`, params);
  res.json(collection(rows.map(r => r.feature)));
});

app.get("/api/facilities/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "id must be a positive integer." });
  const { rows } = await query(`SELECT ${FEATURE_SQL} AS feature FROM health_facilities f WHERE f.id = $1`, [id]);
  if (!rows.length) return res.status(404).json({ error: "Facility not found." });
  res.json(rows[0].feature);
});

// GET /api/nearest?lat=33.70&lng=72.975&limit=3&category=Hospital
// KNN ordering with <-> uses the GiST index; ST_Distance on geography gives metres.
app.get("/api/nearest", async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 3, 1), 10);
  const { category } = req.query;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return res.status(400).json({ error: "lat and lng must be valid coordinates." });
  }
  if (badCategory(category)) return res.status(400).json({ error: `category must be one of: ${CATEGORIES.join(", ")}` });

  const params = [lng, lat, limit];
  if (category) params.push(category);
  const { rows } = await query(`
    WITH p AS (SELECT ST_SetSRID(ST_MakePoint($1, $2), 4326) AS g)
    SELECT ${FEATURE_SQL} AS feature,
           ROUND(ST_Distance(f.geom::geography, p.g::geography))::int AS distance_m
    FROM health_facilities f, p
    ${category ? "WHERE f.category = $4" : ""}
    ORDER BY f.geom <-> p.g
    LIMIT $3`, params);
  res.json(collection(rows.map(r => ({ ...r.feature, properties: { ...r.feature.properties, distance_m: r.distance_m } }))));
});

app.get("/api/study-area", async (req, res) => {
  const { rows } = await query(`
    SELECT json_build_object(
      'type', 'Feature', 'id', id,
      'geometry', ST_AsGeoJSON(geom, 6)::json,
      'properties', json_build_object(
        'id', id, 'name', name,
        'area_km2', ROUND((ST_Area(geom::geography) / 1e6)::numeric, 2)
      )
    ) AS feature FROM study_area`);
  res.json(collection(rows.map(r => r.feature)));
});

// Summary numbers for the page, all calculated in PostGIS.
app.get("/api/stats", async (req, res) => {
  const [categories, subSectors, area, nearest] = await Promise.all([
    query("SELECT category, COUNT(*)::int AS count FROM health_facilities GROUP BY category ORDER BY category"),
    query("SELECT sub_sector, COUNT(*)::int AS count FROM health_facilities GROUP BY sub_sector ORDER BY sub_sector"),
    query(`SELECT ROUND((ST_Area(a.geom::geography) / 1e6)::numeric, 2)::float AS area_km2,
                  COUNT(f.id) FILTER (WHERE ST_Contains(a.geom, f.geom))::int AS inside,
                  COUNT(f.id)::int AS total
           FROM study_area a CROSS JOIN health_facilities f GROUP BY a.geom`),
    query(`SELECT ROUND(AVG(d))::int AS avg_hospital_to_lab_m FROM (
             SELECT (SELECT ST_Distance(h.geom::geography, l.geom::geography)
                     FROM health_facilities l WHERE l.category = 'Diagnostic Laboratory'
                     ORDER BY l.geom <-> h.geom LIMIT 1) AS d
             FROM health_facilities h WHERE h.category = 'Hospital') t`)
  ]);
  res.json({
    categories: categories.rows,
    sub_sectors: subSectors.rows,
    ...area.rows[0],
    ...nearest.rows[0]
  });
});

app.use("/api", (req, res) => res.status(404).json({ error: "Unknown API route." }));

// Express 5 passes rejected promises from async handlers here.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Database error." });
});

export default app;
