// E-11 Health Facilities: Leaflet frontend for the Express/PostGIS API
const E11_CENTER = [33.6995, 72.9770];
const root = document.documentElement;
const cssVar = (name) => getComputedStyle(root).getPropertyValue(name).trim();

// ---------- Base maps ----------
const baseLayers = {
  'Streets': L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: '&copy; OpenStreetMap contributors',
  }),
  'Light': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, maxNativeZoom: 16, attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
  }),
  'Dark': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, maxNativeZoom: 16, attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors',
  }),
  'Satellite': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, attribution: 'Tiles &copy; Esri',
  }),
};

const isDark = () => root.getAttribute('data-theme') === 'dark';
const map = L.map('map', { center: E11_CENTER, zoom: 15, layers: [baseLayers[isDark() ? 'Dark' : 'Light']] });

// The base map follows the theme until the visitor picks one from the layer control
let baseChosenByUser = false;
let switchingBase = false;
map.on('baselayerchange', () => { if (!switchingBase) baseChosenByUser = true; });

// ---------- Overlays ----------
const areaStyle = () => ({
  color: cssVar('--area'), weight: 2.5, dashArray: '6 5',
  fillColor: cssVar('--blue'), fillOpacity: isDark() ? 0.1 : 0.07,
});
const studyAreaLayer = L.geoJSON(null, {
  style: areaStyle,
  onEachFeature: (f, layer) => layer.bindTooltip(`${f.properties.name}, ${f.properties.area_km2} km²`, { sticky: true }),
});
const hospitalLayer = L.layerGroup();
const labLayer = L.layerGroup();
const nearestLayer = L.layerGroup().addTo(map);

studyAreaLayer.addTo(map);
hospitalLayer.addTo(map);
labLayer.addTo(map);

// ---------- Controls ----------
L.control.layers(baseLayers, {
  'E-11 boundary': studyAreaLayer,
  'Hospitals': hospitalLayer,
  'Diagnostic laboratories': labLayer,
}, { collapsed: true }).addTo(map);

L.control.scale({ imperial: false }).addTo(map);

function iconButton({ title, svg, onClick }) {
  const Control = L.Control.extend({
    options: { position: 'topleft' },
    onAdd() {
      const bar = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
      const btn = L.DomUtil.create('a', '', bar);
      btn.href = '#';
      btn.title = title;
      btn.setAttribute('role', 'button');
      btn.setAttribute('aria-label', title);
      btn.innerHTML = svg;
      L.DomEvent.on(btn, 'click', (e) => { L.DomEvent.preventDefault(e); onClick(); });
      L.DomEvent.disableClickPropagation(bar);
      return bar;
    },
  });
  return new Control();
}

iconButton({
  title: 'Zoom to E-11',
  svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  onClick: () => zoomToStudyArea(),
}).addTo(map);

iconButton({
  title: 'Show my location',
  svg: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7"/></svg>',
  onClick: () => map.locate({ setView: true, maxZoom: 16 }),
}).addTo(map);

map.on('locationfound', (e) => findNearest(e.latlng));
map.on('locationerror', () => alert('Could not get your location.'));

const coords = L.control({ position: 'bottomright' });
coords.onAdd = () => {
  const div = L.DomUtil.create('div', 'map-panel coords');
  div.textContent = 'Move over the map';
  map.on('mousemove', (e) => { div.textContent = `${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`; });
  return div;
};
coords.addTo(map);

const legend = L.control({ position: 'bottomleft' });
legend.onAdd = () => {
  const div = L.DomUtil.create('div', 'map-panel');
  div.innerHTML = `
    <h4>Legend</h4>
    <div class="row"><span class="dot hospital"></span>Hospital</div>
    <div class="row"><span class="dot lab"></span>Diagnostic laboratory</div>
    <div class="row"><span class="swatch"></span>E-11 boundary</div>`;
  return div;
};
legend.addTo(map);

// ---------- Theme ----------
const themeToggle = document.getElementById('themeToggle');

function applyTheme(mode, { remember } = { remember: false }) {
  root.setAttribute('data-theme', mode);
  root.style.background = mode === 'dark' ? '#000000' : '#ffffff';
  document.querySelector('meta[name="theme-color"]').setAttribute('content', mode === 'dark' ? '#161617' : '#fafafc');
  themeToggle.setAttribute('aria-label', mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
  if (remember) { try { localStorage.setItem('theme-mode', mode); } catch (e) { /* storage blocked */ } }

  if (!baseChosenByUser) {
    switchingBase = true;
    const want = baseLayers[mode === 'dark' ? 'Dark' : 'Light'];
    Object.values(baseLayers).forEach((layer) => { if (layer !== want && map.hasLayer(layer)) map.removeLayer(layer); });
    if (!map.hasLayer(want)) map.addLayer(want);
    switchingBase = false;
  }
  studyAreaLayer.setStyle(areaStyle());
  restyleNearest();
}

themeToggle.addEventListener('click', () => applyTheme(isDark() ? 'light' : 'dark', { remember: true }));

// Follow the OS setting until the visitor makes a choice
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  let stored = null;
  try { stored = localStorage.getItem('theme-mode'); } catch (err) { /* storage blocked */ }
  if (!stored) applyTheme(e.matches ? 'dark' : 'light');
});

// ---------- Helpers ----------
const isHospital = (p) => p.category === 'Hospital';
const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const formatDistance = (m) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m} m`);

function markerIcon(p) {
  const cls = isHospital(p) ? 'hospital' : 'lab';
  const letter = isHospital(p) ? 'H' : 'L';
  return L.divIcon({
    className: '',
    html: `<div class="facility-marker ${cls}"><span>${letter}</span></div>`,
    iconSize: [32, 32], iconAnchor: [16, 32], popupAnchor: [0, -30],
  });
}

function popupHtml(p) {
  const row = (label, value) => (value ? `<dt>${label}</dt><dd>${escapeHtml(value)}</dd>` : '');
  const accuracy = p.location_accuracy === 'Approximate'
    ? '<span class="approx">Approximate, placed by sub-sector</span>'
    : `<span class="exact">${escapeHtml(p.location_accuracy)}</span>`;
  const [lng, lat] = p._coords;
  return `
    <div class="popup">
      <p class="eyebrow">${escapeHtml(p.category)}</p>
      <h3>${escapeHtml(p.name)}</h3>
      <dl>
        ${row('Type', p.facility_type)}
        ${row('Sub-sector', p.sub_sector)}
        ${row('Address', p.address)}
        ${row('Phone', p.phone)}
        ${row('Timings', p.timings)}
        ${row('Services', p.services)}
        <dt>Location</dt><dd>${accuracy}</dd>
        <dt>Coordinates</dt><dd>${lat.toFixed(5)}, ${lng.toFixed(5)}</dd>
        ${row('Source', p.source)}
      </dl>
    </div>`;
}

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

// ---------- State ----------
let allFeatures = [];
const markersById = new Map();
let activeCategory = '';
let selectedId = null;

function zoomToStudyArea() {
  const b = studyAreaLayer.getBounds();
  if (b.isValid()) map.fitBounds(b, { padding: [24, 24] });
  else map.setView(E11_CENTER, 15);
}

function filteredFeatures() {
  const q = document.getElementById('search').value.trim().toLowerCase();
  return allFeatures.filter(({ properties: p }) => {
    if (activeCategory && p.category !== activeCategory) return false;
    if (!q) return true;
    return [p.name, p.address, p.services, p.sub_sector, p.facility_type].some((v) => (v || '').toLowerCase().includes(q));
  });
}

function render() {
  const visible = filteredFeatures();
  const visibleIds = new Set(visible.map((f) => f.properties.id));

  hospitalLayer.clearLayers();
  labLayer.clearLayers();
  for (const [id, marker] of markersById) {
    if (!visibleIds.has(id)) continue;
    (isHospital(marker.feature.properties) ? hospitalLayer : labLayer).addLayer(marker);
  }

  const list = document.getElementById('facilityList');
  list.innerHTML = '';
  document.getElementById('resultCount').textContent =
    `Showing ${visible.length} of ${allFeatures.length} facilities`;
  if (!visible.length) {
    list.innerHTML = '<li class="empty">No facilities match that search.</li>';
    return;
  }
  for (const { properties: p } of visible) {
    const li = document.createElement('li');
    li.tabIndex = 0;
    li.dataset.id = p.id;
    if (p.id === selectedId) li.classList.add('selected');
    li.innerHTML = `
      <span class="dot ${isHospital(p) ? 'hospital' : 'lab'}" aria-hidden="true"></span>
      <div>
        <div class="name">${escapeHtml(p.name)}</div>
        <div class="meta">${escapeHtml(p.facility_type)} · ${escapeHtml(p.sub_sector)}</div>
      </div>`;
    li.addEventListener('click', () => focusFacility(p.id));
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focusFacility(p.id); } });
    list.appendChild(li);
  }
}

function focusFacility(id) {
  const marker = markersById.get(id);
  if (!marker) return;
  selectedId = id;
  const layer = isHospital(marker.feature.properties) ? hospitalLayer : labLayer;
  if (!map.hasLayer(layer)) map.addLayer(layer);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) map.setView(marker.getLatLng(), 17);
  else map.flyTo(marker.getLatLng(), 17, { duration: 0.6 });
  marker.openPopup();
  document.querySelectorAll('#facilityList li').forEach((li) => li.classList.toggle('selected', Number(li.dataset.id) === id));
}

// ---------- Nearest facility (PostGIS KNN) ----------
let nearestPoint = null;
const nearestLines = [];

function restyleNearest() {
  const color = cssVar('--accent');
  nearestLines.forEach((line) => line.setStyle({ color }));
  if (nearestPoint) nearestPoint.setStyle({ color, fillColor: cssVar('--sun') });
}

async function findNearest(latlng) {
  try {
    const params = new URLSearchParams({ lat: latlng.lat, lng: latlng.lng, limit: 3 });
    if (activeCategory) params.set('category', activeCategory);
    const data = await getJSON(`/api/nearest?${params}`);

    nearestLayer.clearLayers();
    nearestLines.length = 0;
    const color = cssVar('--accent');
    nearestPoint = L.circleMarker(latlng, { radius: 8, color, weight: 3, fillColor: cssVar('--sun'), fillOpacity: 1 })
      .bindTooltip('Your point').addTo(nearestLayer);

    const ol = document.getElementById('nearestList');
    ol.innerHTML = '';
    for (const f of data.features) {
      const [lng, lat] = f.geometry.coordinates;
      nearestLines.push(L.polyline([latlng, [lat, lng]], { color, weight: 2, dashArray: '4 6' }).addTo(nearestLayer));
      const li = document.createElement('li');
      li.tabIndex = 0;
      li.innerHTML = `<span class="label">${escapeHtml(f.properties.name)}</span><span class="km">${formatDistance(f.properties.distance_m)}</span>`;
      li.addEventListener('click', () => focusFacility(f.properties.id));
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter') focusFacility(f.properties.id); });
      ol.appendChild(li);
    }
    document.getElementById('nearestPanel').hidden = false;
  } catch (err) {
    console.error(err);
    alert('Could not load nearest facilities.');
  }
}

// ---------- UI wiring ----------
document.getElementById('search').addEventListener('input', render);

document.querySelectorAll('.segment').forEach((seg) => {
  seg.addEventListener('click', () => {
    document.querySelectorAll('.segment').forEach((s) => {
      s.classList.toggle('active', s === seg);
      s.setAttribute('aria-checked', String(s === seg));
    });
    activeCategory = seg.dataset.category;
    render();
  });
});

// The map sits inside a scrolling page, so wheel zoom waits until the visitor clicks the map.
map.scrollWheelZoom.disable();
map.on('click focus', () => map.scrollWheelZoom.enable());
map.getContainer().addEventListener('mouseleave', () => map.scrollWheelZoom.disable());

document.getElementById('clearNearest').addEventListener('click', () => {
  nearestLayer.clearLayers();
  nearestLines.length = 0;
  nearestPoint = null;
  document.getElementById('nearestPanel').hidden = true;
});

map.on('contextmenu', (e) => findNearest(e.latlng));

// ---------- Numbers ----------
function setText(selector, value) {
  document.querySelectorAll(selector).forEach((el) => { el.textContent = value; });
}

function renderStats(stats) {
  const count = (cat) => (stats.categories.find((c) => c.category === cat) || { count: 0 }).count;
  setText('[data-stat="hospitals"]', count('Hospital'));
  setText('[data-stat="labs"]', count('Diagnostic Laboratory'));
  setText('[data-stat="area"]', stats.area_km2);
  setText('[data-stat="avg"]', stats.avg_hospital_to_lab_m);
  setText('#insideCount', stats.inside);
  setText('#totalCount', stats.total);
  setText('#avgDistance', formatDistance(stats.avg_hospital_to_lab_m));

  const max = Math.max(...stats.sub_sectors.map((s) => s.count));
  document.getElementById('subSectorBars').innerHTML = stats.sub_sectors.map((s) => `
    <li><span>${escapeHtml(s.sub_sector)}</span>
      <span class="bar" role="img" aria-label="${s.count} facilities"><span data-w="${(s.count / max) * 100}"></span></span>
      <span class="n">${s.count}</span></li>`).join('');
  // Widths are set through the CSSOM because the CSP forbids inline style attributes.
  document.querySelectorAll('#subSectorBars [data-w]').forEach((el) => { el.style.width = `${el.dataset.w}%`; });
}

// ---------- Load data from the API ----------
async function init() {
  applyTheme(isDark() ? 'dark' : 'light');
  try {
    const [area, facilities, stats] = await Promise.all([
      getJSON('/api/study-area'),
      getJSON('/api/facilities'),
      getJSON('/api/stats'),
    ]);

    studyAreaLayer.addData(area);
    zoomToStudyArea();

    allFeatures = facilities.features;
    for (const f of allFeatures) {
      const [lng, lat] = f.geometry.coordinates;
      f.properties._coords = [lng, lat];
      const marker = L.marker([lat, lng], { icon: markerIcon(f.properties), title: f.properties.name, alt: f.properties.name });
      marker.feature = f;
      marker.bindPopup(popupHtml(f.properties), { maxWidth: 340 });
      markersById.set(f.properties.id, marker);
    }

    renderStats(stats);
    render();
  } catch (err) {
    console.error(err);
    document.getElementById('facilityList').innerHTML =
      '<li class="empty">Could not load data. Check that the Express server is running and the database is set up.</li>';
  }
}

init();
