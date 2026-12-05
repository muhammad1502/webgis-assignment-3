-- Assignment 3: Hospitals and diagnostic laboratories in E-11, Islamabad
-- Step 2: enable PostGIS, create tables and load data (run inside e11_health)

CREATE EXTENSION IF NOT EXISTS postgis;

DROP TABLE IF EXISTS health_facilities;
DROP TABLE IF EXISTS study_area;

-- Study area: approximate outline of sector E-11 (sub-sectors E-11/1 to E-11/4)
CREATE TABLE study_area (
    id    SERIAL PRIMARY KEY,
    name  VARCHAR(50) NOT NULL,
    geom  GEOMETRY(Polygon, 4326) NOT NULL
);

INSERT INTO study_area (name, geom) VALUES
('Sector E-11, Islamabad',
 ST_GeomFromText('POLYGON((72.9620 33.6905, 72.9920 33.6925, 72.9925 33.7090, 72.9640 33.7085, 72.9620 33.6905))', 4326));

-- Hospitals and diagnostic laboratories
CREATE TABLE health_facilities (
    id                 SERIAL PRIMARY KEY,
    name               VARCHAR(120) NOT NULL,
    category           VARCHAR(30)  NOT NULL CHECK (category IN ('Hospital', 'Diagnostic Laboratory')),
    facility_type      VARCHAR(60),           -- e.g. General hospital, Collection centre
    sub_sector         VARCHAR(20),           -- E-11/1 .. E-11/4
    address            VARCHAR(200),
    phone              VARCHAR(60),
    timings            VARCHAR(60),
    services           VARCHAR(200),
    location_accuracy  VARCHAR(20) NOT NULL DEFAULT 'Approximate',  -- 'Surveyed (OSM)' or 'Approximate'
    source             VARCHAR(120),
    geom               GEOMETRY(Point, 4326) NOT NULL
);

CREATE INDEX health_facilities_geom_idx ON health_facilities USING GIST (geom);

INSERT INTO health_facilities
    (name, category, facility_type, sub_sector, address, phone, timings, services, location_accuracy, source, geom)
VALUES
-- Hospitals
('Islamabad International Hospital', 'Hospital', 'General hospital', 'E-11/2',
 'Main Double Road, E-11/2, Islamabad', '051-2304941', NULL,
 'General medicine, surgery, gynaecology, emergency', 'Approximate', 'oladoc.com / graana.com',
 ST_SetSRID(ST_MakePoint(72.9745, 33.6985), 4326)),

('Islamabad Medicure Hospital', 'Hospital', 'General hospital', 'E-11/2',
 'Plot 15-16, E-11/2 Markaz, Islamabad', '051-8151800', '9:00 AM - 11:00 PM',
 'OPD consultations, minor procedures, inpatient care', 'Approximate', 'oladoc.com',
 ST_SetSRID(ST_MakePoint(72.9715, 33.7000), 4326)),

('SJ Dental & Skin Hospital', 'Hospital', 'Specialty hospital', 'E-11/4',
 'Main Service Road, E-11/4, Islamabad', NULL, NULL,
 'Dentistry, dermatology', 'Approximate', 'oladoc.com',
 ST_SetSRID(ST_MakePoint(72.9858, 33.6965), 4326)),

('Golra Hospital', 'Hospital', 'General hospital', 'E-11/1',
 'Golra Road, near E-11/1, Islamabad', NULL, NULL,
 'General medicine', 'Surveyed (OSM)', 'OpenStreetMap way 560495163',
 ST_SetSRID(ST_MakePoint(72.97557, 33.68970), 4326)),

('Shah Medical Care', 'Hospital', 'Medical centre', 'E-11/3',
 'Lower Ground, Usmania Towers, E-11/3 Markaz, Islamabad', NULL, NULL,
 'General practice, OPD', 'Approximate', 'oladoc.com',
 ST_SetSRID(ST_MakePoint(72.9800, 33.7045), 4326)),

-- Diagnostic laboratories
('Nayab Labs & Diagnostic Centre (E-11 branch)', 'Diagnostic Laboratory', 'Collection centre', 'E-11/3',
 'Shop 1, Areej Tower, E-11/3, near Tooba Masjid, Islamabad', '051-2222454', NULL,
 'Pathology sample collection, blood tests', 'Approximate', 'instacare.pk / Jubilee Life outlet list / IHRA',
 ST_SetSRID(ST_MakePoint(72.9790, 33.7038), 4326)),

('Islamabad Diagnostic Centre (IDC) - E-11', 'Diagnostic Laboratory', 'Collection centre', 'E-11/2',
 'Federation Plaza, E-11/2 (FECHS), Islamabad', '0300-0451632', NULL,
 'Pathology sample collection, blood tests', 'Approximate', 'Punjab Zameen panel list',
 ST_SetSRID(ST_MakePoint(72.9722, 33.7004), 4326)),

('Healthcare Lab & Diagnostic Center', 'Diagnostic Laboratory', 'Laboratory', 'E-11/2',
 'Hall 1, Office A3, Ground Floor, Magnum Arcade, Northern Strip, E-11/2, Islamabad', NULL, NULL,
 'Clinical pathology', 'Approximate', 'Islamabad Healthcare Regulatory Authority (IHRA)',
 ST_SetSRID(ST_MakePoint(72.9718, 33.7025), 4326));
