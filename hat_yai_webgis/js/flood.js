/* ===============================
   CREATE MAP
================================*/
const map = L.map("map").setView([7.008, 100.476], 11);

/* ===============================
   BASEMAPS
================================*/
const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "&copy; OpenStreetMap contributors"
}).addTo(map);

const satellite = L.tileLayer(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  { attribution: "Tiles &copy; Esri" }
);

const gray = L.tileLayer(
  "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
  { attribution: "&copy; CartoDB" }
);

/* ===============================
   HELPERS
================================*/
function toText(v) {
  if (v === null || v === undefined) return "";
  return String(v);
}

function getRidName(p) {
  return (
    p.name ||
    p.NAME ||
    p.station ||
    p.STATION ||
    p.STN_NAME ||
    p.stn_name ||
    "สถานี (RID)"
  );
}

// สถานะ/ระดับ (แล้วแต่ field ของข้อมูล)
function getRidStatus(p) {
  return (
    p.status ||
    p.STATUS ||
    p.level ||
    p.LEVEL ||
    p.warn ||
    p.WARN ||
    ""
  );
}

function getRidWaterLevel(p) {
  return (
    p.water_level ||
    p.WATER_LEVEL ||
    p.wl ||
    p.WL ||
    p.value ||
    p.VALUE ||
    ""
  );
}

function getRidDatetime(p) {
  return (
    p.datetime ||
    p.DATETIME ||
    p.date_time ||
    p.DATE_TIME ||
    p.date ||
    p.DATE ||
    ""
  );
}

/* ===============================
   STYLE BY STATUS
================================*/
function waterLevelStyle(statusText) {
  const s = toText(statusText).toLowerCase();

  // วิกฤต/สูง
  if (s.includes("วิกฤต") || s.includes("สูง") || s.includes("critical") || s.includes("danger")) {
    return { radius: 8, color: "#991b1b", fillColor: "#ef4444", fillOpacity: 0.9, weight: 2 };
  }

  // เฝ้าระวัง/กลาง
  if (s.includes("เฝ้าระวัง") || s.includes("กลาง") || s.includes("warning") || s.includes("watch")) {
    return { radius: 7, color: "#92400e", fillColor: "#f59e0b", fillOpacity: 0.9, weight: 2 };
  }

  // ปกติ/ต่ำ
  return { radius: 6, color: "#1d4ed8", fillColor: "#3b82f6", fillOpacity: 0.9, weight: 2 };
}

/* ===============================
   LAYERS
================================*/
// RID layer
const ridWaterLayer = L.geoJSON(null, {
  pointToLayer: (feature, latlng) => {
    const p = feature.properties || {};
    const status = getRidStatus(p);
    return L.circleMarker(latlng, waterLevelStyle(status));
  },
  onEachFeature: (feature, layer) => {
    const p = feature.properties || {};
    const name = getRidName(p);
    const status = getRidStatus(p) || "-";
    const wl = getRidWaterLevel(p) || "-";
    const dt = getRidDatetime(p) || "-";

    layer.bindPopup(
      `<b>${name}</b><br/>
       <small><b>สถานะ:</b> ${toText(status)}</small><br/>
       <small><b>ระดับน้ำ:</b> ${toText(wl)}</small><br/>
       <small><b>เวลา:</b> ${toText(dt)}</small><br/>
       <small>แหล่งข้อมูล: RID</small>`
    );
  }
});

// Search result layer
const searchResultLayer = L.layerGroup();

/* ===============================
   LAYER CONTROL
================================*/
L.control.layers(
  { "แผนที่ถนน": osm, "ดาวเทียม": satellite, "ขาวเทา": gray },
  {
    "สถานี/ข้อมูลระดับน้ำ (RID)": ridWaterLayer,
    "ผลการสืบค้น": searchResultLayer
  }
).addTo(map);

/* ===============================
   LOAD RID GEOJSON
================================*/
const RID_URL = "./data/rid_waterlevel_hatyai_20251213.geojson";
let ridIndex = []; // { name, latlng, props }

fetch(RID_URL)
  .then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status} - ${RID_URL}`);
    return r.json();
  })
  .then(data => {
    ridWaterLayer.addData(data).addTo(map);

    const feats = data.features || [];
    ridIndex = feats
      .filter(f => f.geometry && f.geometry.type === "Point")
      .map(f => {
        const [lng, lat] = f.geometry.coordinates;
        const p = f.properties || {};
        return {
          name: getRidName(p),
          latlng: L.latLng(lat, lng),
          props: p
        };
      });

    // สถิติ
    const el = document.getElementById("countRID");
    if (el) el.textContent = String(ridIndex.length);

    console.log("RID loaded:", ridIndex.length);
  })
  .catch(err => {
    console.error(err);
    alert("โหลดข้อมูล RID ไม่สำเร็จ: ตรวจสอบชื่อไฟล์/ที่อยู่ไฟล์ในโฟลเดอร์ data");
  });

/* ===============================
   SEARCH
================================*/
function clearSearch() {
  searchResultLayer.clearLayers();
  if (map.hasLayer(searchResultLayer)) map.removeLayer(searchResultLayer);
}

function searchRID(query) {
  const q = (query || "").trim().toLowerCase();
  if (!q) return;

  const found = ridIndex.find(x => (x.name || "").toLowerCase().includes(q));
  if (!found) {
    alert("ไม่พบชื่อสถานี/จุด ที่ค้นหา");
    return;
  }

  clearSearch();

  const mk = L.marker(found.latlng).addTo(searchResultLayer);
  const p = found.props || {};
  mk.bindPopup(
    `<b>${found.name}</b><br/>
     <small><b>สถานะ:</b> ${toText(getRidStatus(p) || "-")}</small><br/>
     <small><b>ระดับน้ำ:</b> ${toText(getRidWaterLevel(p) || "-")}</small>`
  ).openPopup();

  if (!map.hasLayer(searchResultLayer)) searchResultLayer.addTo(map);

  map.setView(found.latlng, 15);
}

/* ===============================
   UI EVENTS
================================*/
const searchInput = document.getElementById("searchInput");
const btnSearch = document.getElementById("btnSearch");
const btnClear = document.getElementById("btnClear");

if (btnSearch) btnSearch.addEventListener("click", () => searchRID(searchInput?.value || ""));
if (btnClear) btnClear.addEventListener("click", clearSearch);

if (searchInput) {
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") searchRID(searchInput.value);
  });
}
