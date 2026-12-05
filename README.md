# E-11 Health Facilities: Assignment 3

A dynamic WebGIS of hospitals and diagnostic laboratories in sector E-11, Islamabad. It was built for the Web GIS Application course.

- **Assignment:** Assignment 3, a dynamic WebGIS for mapping facilities and services in Islamabad
- **Study area:** Sector E-11
- **Feature dataset:** Hospitals and diagnostic laboratories
- **Student:** Muhammad Abdullah
- **Live site:** https://muhammad-abdullah-webgis-3.vercel.app
- **Stack:**
  - PostgreSQL + PostGIS 3.6
  - Node.js + Express 5
  - Leaflet 1.9.4
  - HTML, CSS and JavaScript
  - Hosted on Vercel, with a Neon PostgreSQL database

## What it does

- Stores 8 facilities in a PostGIS table (`geometry(Point, 4326)`, with a GiST index). The E-11 boundary is a `Polygon`.
- An Express API returns GeoJSON from parameterised SQL.
- The Leaflet map has:
  - light, dark, street and satellite basemaps
  - hospital, lab and boundary layers
  - zoom, a scale bar, zoom to E-11, locate me, a coordinate readout and a legend
- Each pop-up shows type, sub-sector, address, phone, timings, services, location accuracy, coordinates and source.
- You can search and filter by category.
- Right-clicking the map finds the nearest facilities. This uses PostGIS KNN (`<->`) ordering and geography `ST_Distance`.
- The numbers section is calculated in PostGIS: facilities per sub-sector, points inside the boundary (`ST_Contains`) and the average hospital-to-lab distance.
- Light and dark themes, a responsive layout, keyboard support and strict security headers.

## Project layout

```
database/01_create_database.sql   CREATE DATABASE e11_health
database/02_schema_and_data.sql   PostGIS, tables, index and data
database/03_verify.sql            spatial checks
database/setup.sql                runs the three files in psql
src/app.js                        Express API
src/db.js                         PostgreSQL connection pool
api/index.js                      Vercel serverless entry
server.js                         local server (API + website)
scripts/setup-db.js               loads the data into DATABASE_URL (used for Neon)
public/                           Leaflet website
```

## Run locally

1. Create and load the database:

   ```
   psql -U postgres -h localhost -f database/setup.sql
   ```

2. Copy `.env.example` to `.env` and set `DATABASE_URL`.
3. Run `npm install`, then `npm run dev`, and open http://localhost:3000.

## API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/facilities?category=&q=` | Facilities as a GeoJSON FeatureCollection |
| GET | `/api/facilities/:id` | One facility |
| GET | `/api/nearest?lat=&lng=&limit=&category=` | The nearest facilities, with distance in metres |
| GET | `/api/study-area` | The E-11 boundary and its area |
| GET | `/api/stats` | Counts, coverage and distances |
| GET | `/api/health` | Database and PostGIS version |

## Data

- **Facilities:** names, addresses and phone numbers come from public directories:
  - oladoc
  - Graana
  - Instacare
  - Healthwire
  - the Islamabad Healthcare Regulatory Authority list
  - insurer panel lists
- **Positions:** the directories give no coordinates, so most points were placed inside their listed sub-sector and are labelled `Approximate`.
- **Golra Hospital and the sub-sector reference points:** © OpenStreetMap contributors (ODbL).
