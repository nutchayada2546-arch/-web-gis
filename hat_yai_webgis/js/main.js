/* ===============================
   CREATE MAP
================================*/
const map = L.map('map').setView([7.008, 100.476], 11);

/* ===============================
   BASEMAP LAYERS
================================*/
const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors'
});

const satellite = L.tileLayer(
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  { attribution: 'Tiles &copy; Esri' }
);

const gray = L.tileLayer(
  'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
  { attribution: '&copy; CartoDB' }
);

osm.addTo(map);

/* ===============================
   HELPERS
================================*/
function getPlaceName(feature) {
  const p = feature.properties || {};
  return p["Name"] || p["Name "] || p["NAME"] || p["name"] || "ไม่ทราบชื่อสถานที่";
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

/* ===============================
   SYMBOL MARKERS (DIV ICON)
================================*/
function badgeIcon(text, className) {
  return L.divIcon({
    className: "",
    html: `<div class="marker-badge ${className}">${text}</div>`,
    iconSize: [34, 42],
    iconAnchor: [17, 40],
    popupAnchor: [0, -40]
  });
}

const iconGov = badgeIcon("GOV", "marker-gov");
const iconMall = badgeIcon("MALL", "marker-mall");
const iconHospital = badgeIcon("+", "marker-hospital");
const iconTemple = badgeIcon("TEM", "marker-temple");
const iconSearch = badgeIcon("🔎", "marker-search");

/* ===============================
   OVERLAY LAYERS (PLACES)
================================*/
const placesLayer = L.geoJSON(null, {
  pointToLayer: (f, latlng) => L.marker(latlng, { icon: iconGov }),
  onEachFeature: (f, layer) => layer.bindPopup(`<b>${getPlaceName(f)}</b>`)
});

const placesType2Layer = L.geoJSON(null, {
  pointToLayer: (f, latlng) => L.marker(latlng, { icon: iconMall }),
  onEachFeature: (f, layer) => layer.bindPopup(`<b>${getPlaceName(f)}</b>`)
});

const placesType3Layer = L.geoJSON(null, {
  pointToLayer: (f, latlng) => L.marker(latlng, { icon: iconHospital }),
  onEachFeature: (f, layer) => layer.bindPopup(`<b>${getPlaceName(f)}</b>`)
});

const placesType4Layer = L.geoJSON(null, {
  pointToLayer: (f, latlng) => L.marker(latlng, { icon: iconTemple }),
  onEachFeature: (f, layer) => layer.bindPopup(`<b>${getPlaceName(f)}</b>`)
});

/* ===============================
   BOUNDARY LAYERS
================================*/
const boundaryLayer = L.geoJSON(null, {
  style: { color: "#ff8800", weight: 2, fillOpacity: 0.15 },
  onEachFeature: (f, l) => {
    const p = f.properties || {};
    l.bindPopup(`<b>${p.NAME || p.NAME_TH || "ขอบเขตพื้นที่"}</b>`);
  }
});

const amphoeLayer = L.geoJSON(null, {
  style: { color: "#00aaff", weight: 2, fillOpacity: 0.10 },
  onEachFeature: (f, l) => {
    const p = f.properties || {};
    l.bindPopup(`<b>${p.NAME || p.NAME_TH || "อำเภอ"}</b>`);
  }
});

const provinceLayer = L.geoJSON(null, {
  style: { color: "#ff0000", weight: 3, fillOpacity: 0.08 },
  onEachFeature: (f, l) => {
    const p = f.properties || {};
    l.bindPopup(`<b>${p.NAME || p.NAME_TH || "จังหวัด"}</b>`);
  }
});

/* ===============================
   SEARCH RESULT + USER POINTS
================================*/
const searchResultLayer = L.layerGroup();
const userPointsLayer = L.layerGroup().addTo(map);

const STORAGE_KEY = "user_added_points_v1";
let userPoints = [];
let addMode = false;
let deleteMode = false;

/* ===============================
   LAYER CONTROL
================================*/
const baseMaps = {
  "แผนที่ถนน": osm,
  "ดาวเทียม": satellite,
  "ขาวเทา": gray
};

const overlays = {
  "สำนักงานราชการ": placesLayer,
  "ห้างสรรพสินค้า": placesType2Layer,
  "โรงพยาบาล": placesType3Layer,
  "วัด": placesType4Layer,
  "ขอบเขตตำบล": boundaryLayer,
  "ขอบเขตอำเภอ": amphoeLayer,
  "ขอบเขตจังหวัด": provinceLayer,
  "ตำแหน่งเพิ่มเติม": userPointsLayer,
  "ผลการสืบค้น": searchResultLayer
};

L.control.layers(baseMaps, overlays).addTo(map);

/* ===============================
   LOAD GEOJSON
================================*/
function loadGeojson(url, layer) {
  fetch(url)
    .then(r => r.json())
    .then(data => layer.addData(data))
    .catch(err => console.error(err));
}

loadGeojson('./data/places.geojson', placesLayer);
loadGeojson('./data/places_type2.geojson', placesType2Layer);
loadGeojson('./data/places_type3.geojson', placesType3Layer);
loadGeojson('./data/places_type4.geojson', placesType4Layer);

loadGeojson('./data/songkhla_district.geojson', boundaryLayer);
loadGeojson('./data/songkhla_amphoe.geojson', amphoeLayer);
loadGeojson('./data/songkhla_province.geojson', provinceLayer);

placesLayer.addTo(map);
boundaryLayer.addTo(map);

/* ===============================
   SEARCH
================================*/
let placeIndex = [];

fetch('./data/places.geojson')
  .then(r => r.json())
  .then(data => {
    placeIndex = data.features.map(f => ({
      name: getPlaceName(f),
      latlng: L.latLng(f.geometry.coordinates[1], f.geometry.coordinates[0])
    }));
  });

function searchPlace(q) {
  q = q.toLowerCase();
  const f1 = userPoints.find(p => p.name.toLowerCase().includes(q));
  const f2 = placeIndex.find(p => p.name.toLowerCase().includes(q));

  const found = f1
    ? { name: f1.name, latlng: L.latLng(f1.lat, f1.lng) }
    : f2;

  if (!found) return alert("ไม่พบสถานที่");

  searchResultLayer.clearLayers();
  L.marker(found.latlng, { icon: iconSearch })
    .bindPopup(found.name)
    .addTo(searchResultLayer)
    .openPopup();

  if (!map.hasLayer(searchResultLayer)) searchResultLayer.addTo(map);
  map.setView(found.latlng, 15);
}

/* ===============================
   USER POINTS
================================*/
function saveUserPoints() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(userPoints));
}

function loadUserPoints() {
  userPoints = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function renderUserPoints() {
  userPointsLayer.clearLayers();
  userPoints.forEach(p => {
    const mk = L.marker([p.lat, p.lng]);
    mk.bindPopup(p.name);
    mk.on("click", () => {
      if (!deleteMode) return;
      userPoints = userPoints.filter(x => x.id !== p.id);
      saveUserPoints();
      renderUserPoints();
    });
    userPointsLayer.addLayer(mk);
  });
}

function addPointAt(latlng, name) {
  userPoints.push({ id: uid(), name, lat: latlng.lat, lng: latlng.lng });
  saveUserPoints();
  renderUserPoints();
}

loadUserPoints();
renderUserPoints();

/* ===============================
   MAP CLICK (ADD POINT)
================================*/
map.on("click", e => {
  if (!addMode) return;
  const name = prompt("ชื่อสถานที่:");
  if (!name) return;
  addPointAt(e.latlng, name.trim());
});
