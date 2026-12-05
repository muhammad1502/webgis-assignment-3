-- Step 3: verify the spatial data
\echo '== PostGIS version'
SELECT PostGIS_Version();

\echo '== Registered geometry columns'
SELECT f_table_name, f_geometry_column, type, srid FROM geometry_columns ORDER BY f_table_name;

\echo '== Facilities per category'
SELECT category, COUNT(*) FROM health_facilities GROUP BY category ORDER BY category;

\echo '== Facilities with coordinates'
SELECT id, name, category, sub_sector,
       ROUND(ST_X(geom)::numeric, 5) AS lon, ROUND(ST_Y(geom)::numeric, 5) AS lat
FROM health_facilities ORDER BY id;

\echo '== Invalid or wrong-SRID geometries (expect 0)'
SELECT COUNT(*) AS problems FROM health_facilities
WHERE NOT ST_IsValid(geom) OR ST_SRID(geom) <> 4326 OR GeometryType(geom) <> 'POINT';

\echo '== Facilities inside the E-11 study area (expect all, Golra Hospital lies just outside on Golra Road)'
SELECT f.name, ST_Contains(a.geom, f.geom) AS inside_e11
FROM health_facilities f, study_area a ORDER BY inside_e11 DESC, f.name;

\echo '== Study area size'
SELECT name, ROUND((ST_Area(geom::geography) / 1e6)::numeric, 2) AS area_km2 FROM study_area;

\echo '== Nearest lab to each hospital (metres)'
SELECT h.name AS hospital, l.name AS nearest_lab,
       ROUND(ST_Distance(h.geom::geography, l.geom::geography)::numeric) AS distance_m
FROM health_facilities h
CROSS JOIN LATERAL (
    SELECT name, geom FROM health_facilities
    WHERE category = 'Diagnostic Laboratory'
    ORDER BY geom <-> h.geom LIMIT 1
) l
WHERE h.category = 'Hospital' ORDER BY distance_m;
