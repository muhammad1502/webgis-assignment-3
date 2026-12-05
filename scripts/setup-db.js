// Loads the schema and data into the database in DATABASE_URL, then prints the checks.
// Used for the hosted Neon database, where psql may not be installed.
import { readFile } from "node:fs/promises";
import { pool } from "../src/db.js";

await pool.query(await readFile("database/02_schema_and_data.sql", "utf8"));
console.log("Ran database/02_schema_and_data.sql");

const checks = {
  "PostGIS": "SELECT PostGIS_Lib_Version() AS version",
  "Rows per category": "SELECT category, COUNT(*)::int AS n FROM health_facilities GROUP BY category ORDER BY category",
  "Invalid geometries (expect 0)": "SELECT COUNT(*)::int AS problems FROM health_facilities WHERE NOT ST_IsValid(geom) OR ST_SRID(geom) <> 4326",
  "Inside the E-11 boundary": "SELECT COUNT(*) FILTER (WHERE ST_Contains(a.geom, f.geom))::int AS inside, COUNT(*)::int AS total FROM health_facilities f, study_area a"
};
for (const [label, sql] of Object.entries(checks)) {
  const { rows } = await pool.query(sql);
  console.log(`${label}:`, JSON.stringify(rows));
}
await pool.end();
