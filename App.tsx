import React, { useState, useEffect, useRef } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import * as Location from 'expo-location';
import { WebView } from 'react-native-webview';

const BIN_ID = '6b12fbac9ae09061bb980550';
const ACCESS_KEY = '$2a$10$I2meNTCR9jf3zXZ3A7fpGOMD6tU8qzx.dHrroPRfYtUDNujQ2EUvO';
const BIN_URL = `https://api.jsonbin.io/v3/b/${BIN_ID}/latest`;

const MOGADISHU_DISTRICTS = [
  'Hodan', 'Yaaqshiid', 'Heliwa', 'Wadajir', 'Dayniile', 'Dharkenley',
  'Boondheere', 'Cabdicasiis', 'Xamar Weyne', 'Xamar Jajab', 'Shibis',
  'Shangaani', 'Waaberi', 'Kaaraan', 'Wardhiigley', 'Howlwadaag',
  'Kaxda', 'Daarusalaam',
];

function getDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDist(km) {
  if (km < 1) return `${Math.max(5, Math.round(km * 1000))} m`;
  return `${km.toFixed(2)} km`;
}

function formatMin(min) {
  const m = Math.max(1, Math.round(min));
  return `${m} daq`;
}

function buildMapHtml(userLoc, house) {
  const payload = JSON.stringify({
    uLat: Number(userLoc.lat),
    uLng: Number(userLoc.lng),
    hLat: Number(house.lat),
    hLng: Number(house.lng),
    guriNum: String(house.guri_num || 'Guri'),
    degmo: String(house.degmo || ''),
    ownerName: String(house.owner_name || ''),
    roadName: String(house.road_name || ''),
    landmark1: String(house.landmark_1 || ''),
    landmark2: String(house.landmark_2 || ''),
  });

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    html, body, #map { width: 100%; height: 100%; background: #e5e3df; overflow: hidden; }
    .topBar {
      position: absolute; top: 8px; left: 8px; right: 8px; z-index: 950;
      background: #0f172a; border: 1.5px solid #334155; border-radius: 14px;
      padding: 8px 10px; display: flex; align-items: center; justify-content: space-between; gap: 6px;
      box-shadow: 0 6px 16px rgba(0,0,0,0.35);
    }
    .distPill { background: #16a34a; color: #fff; font-weight: 900; font-size: 12.5px; padding: 6px 10px; border-radius: 10px; }
    .chips { display: flex; gap: 6px; }
    .chip { background: #1e293b; border: 1px solid #475569; color: #f8fafc; font-size: 11.5px; font-weight: 700; padding: 6px 8px; border-radius: 10px; }
    .satBtn {
      position: absolute; top: 64px; left: 10px; z-index: 950;
      background: #16a34a; color: #fff; border: 2px solid #fff; border-radius: 999px;
      padding: 7px 13px; font-size: 12px; font-weight: 800; cursor: pointer;
    }
    .gpsBtn {
      position: absolute; bottom: 14px; right: 10px; z-index: 960;
      background: #2563eb; color: #fff; border: 2px solid #fff; border-radius: 999px;
      padding: 8px 12px; font-size: 12px; font-weight: 800; cursor: pointer;
    }
    .infoCard {
      position: absolute; bottom: 14px; left: 10px; right: 125px; z-index: 955;
      background: #0f172a; color: #fff; border: 1.5px solid #334155; border-radius: 14px;
      padding: 10px 12px; font-size: 12px; line-height: 1.45;
    }
    .infoTitle { color: #4ade80; font-weight: 900; font-size: 12.5px; margin-bottom: 3px; }
    .bluePin { display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -50%); }
    .blueDot { width: 20px; height: 20px; border-radius: 50%; background: #2563eb; border: 3px solid #fff; box-shadow: 0 0 0 5px rgba(37,99,235,0.35); }
    .blueBadge { margin-top: 3px; background: #2563eb; color: #fff; font-size: 10.5px; font-weight: 800; padding: 2px 6px; border-radius: 999px; border: 1.5px solid #fff; }
    .redPin { display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -100%); }
    .redBadge { margin-bottom: 2px; background: #dc2626; color: #fff; font-size: 11px; font-weight: 900; padding: 2px 7px; border-radius: 8px; border: 1.5px solid #fff; }
  </style>
</head>
<body>
  <div id="map"></div>
  <div class="topBar">
    <div class="distPill" id="distText">—</div>
    <div class="chips">
      <div class="chip" id="walkText">Lug: —</div>
      <div class="chip" id="driveText">Gaari: —</div>
    </div>
  </div>
  <button class="satBtn" id="satBtn" onclick="toggleSat()">Map</button>
  <div class="infoCard" id="infoCard"></div>
  <button class="gpsBtn" onclick="requestNativeGps()">GPS Buluug</button>

  <script>
    const cfg = ${payload};
    let isSat = true;
    let map, tileLayer, routeLine;

    function getTileUrl() {
      const lyrs = isSat ? 'y' : 'm';
      return 'https://mt{s}.google.com/vt/lyrs=' + lyrs + '&hl=so&x={x}&y={y}&z={z}';
    }

    function toggleSat() {
      isSat = !isSat;
      document.getElementById('satBtn').textContent = isSat ? 'Map' : 'Satellite';
      if (map && tileLayer) {
        map.removeLayer(tileLayer);
        tileLayer = L.tileLayer(getTileUrl(), { subdomains: ['0','1','2','3'], maxZoom: 21 }).addTo(map);
      }
    }

    function requestNativeGps() {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'REFRESH_GPS' }));
      }
    }

    function renderInfo() {
      const parts = [];
      if (cfg.ownerName) parts.push('<div><strong>Mulkiilaha:</strong> ' + cfg.ownerName + '</div>');
      if (cfg.roadName) parts.push('<div><strong>Waddada:</strong> ' + cfg.roadName + '</div>');
      const lm = [cfg.landmark1, cfg.landmark2].filter(Boolean);
      if (lm.length) parts.push('<div><strong>Goobaha caanka ah:</strong> ' + lm.join(' • ') + '</div>');
      const card = document.getElementById('infoCard');
      if (!parts.length) {
        card.style.display = 'none';
      } else {
        card.innerHTML = '<div class="infoTitle">' + cfg.guriNum + ' — ' + cfg.degmo + '</div>' + parts.join('');
      }
    }

    function setStats(km, driveMin) {
      const distStr = km < 1 ? Math.max(5, Math.round(km * 1000)) + ' m' : km.toFixed(2) + ' km';
      const walkStr = Math.max(1, Math.round((km / 5) * 60)) + ' daq';
      const driveStr = Math.max(1, Math.round(driveMin || (km / 28) * 60)) + ' daq';
      document.getElementById('distText').textContent = distStr;
      document.getElementById('walkText').textContent = 'Lug: ' + walkStr;
      document.getElementById('driveText').textContent = 'Gaari: ' + driveStr;
    }

    async function drawRoad() {
      const fallback = [[cfg.uLat, cfg.uLng], [cfg.hLat, cfg.hLng]];
      routeLine = L.polyline(fallback, { color: '#2563eb', weight: 5, opacity: 0.95 }).addTo(map);

      try {
        const url = 'https://router.project-osrm.org/route/v1/driving/' + cfg.uLng + ',' + cfg.uLat + ';' + cfg.hLng + ',' + cfg.hLat + '?overview=full&geometries=geojson';
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          const r = data && data.routes && data.routes[0];
          if (r && r.geometry && Array.isArray(r.geometry.coordinates) && r.geometry.coordinates.length > 1) {
            const latlngs = r.geometry.coordinates.map(c => [c[1], c[0]]);
            routeLine.setLatLngs(latlngs);
            if (typeof r.distance === 'number' && r.distance > 0) {
              setStats(r.distance / 1000, typeof r.duration === 'number' ? r.duration / 60 : null);
              return;
            }
          }
        }
      } catch (e) {}

      const R = 6371;
      const toRad = d => (d * Math.PI) / 180;
      const dLat = toRad(cfg.hLat - cfg.uLat);
      const dLon = toRad(cfg.hLng - cfg.uLng);
      const a = Math.sin(dLat/2)**2 + Math.cos(toRad(cfg.uLat)) * Math.cos(toRad(cfg.hLat)) * Math.sin(dLon/2)**2;
      const straightKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      setStats(straightKm * 1.25, null);
    }

    map = L.map('map', { center: [cfg.hLat, cfg.hLng], zoom: 17, zoomControl: false, attributionControl: false });
    tileLayer = L.tileLayer(getTileUrl(), { subdomains: ['0','1','2','3'], maxZoom: 21 }).addTo(map);

    const blueIcon = L.divIcon({
      className: '',
      html: '<div class="bluePin"><div class="blueDot"></div><div class="blueBadge">Adiga</div></div>',
      iconSize: [0, 0], iconAnchor: [0, 0]
    });

    const redIcon = L.divIcon({
      className: '',
      html: '<div class="redPin"><div class="redBadge">' + cfg.guriNum + '</div><svg width="32" height="40" viewBox="0 0 36 44" fill="none"><path d="M18 1C9.16 1 2 8.16 2 17c0 11.2 16 26 16 26s16-14.8 16-26C34 8.16 26.84 1 18 1z" fill="#dc2626" stroke="#ffffff" stroke-width="2.5"/><circle cx="18" cy="17" r="6" fill="#ffffff"/></svg></div>',
      iconSize: [0, 0], iconAnchor: [0, 0]
    });

    L.marker([cfg.uLat, cfg.uLng], { icon: blueIcon, zIndexOffset: 500 }).addTo(map);
    L.marker([cfg.hLat, cfg.hLng], { icon: redIcon, zIndexOffset: 400 }).addTo(map);

    renderInfo();
    drawRoad();

    const bounds = L.latLngBounds([[cfg.uLat, cfg.uLng], [cfg.hLat, cfg.hLng]]);
    map.fitBounds(bounds, { paddingTopLeft: [40, 90], paddingBottomRight: [40, 120], maxZoom: 18 });
  </script>
</body>
</html>`;
}

export default function App() {
  const [houses, setHouses] = useState([]);
  const [selectedDegmo, setSelectedDegmo] = useState('');
  const [guriNum, setGuriNum] = useState('');
  const [districtModalVisible, setDistrictModalVisible] = useState(false);
  const [menuModalVisible, setMenuModalVisible] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [loadingGps, setLoadingGps] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [matchedHouse, setMatchedHouse] = useState(null);
  const [showMap, setShowMap] = useState(false);
  const webViewRef = useRef(null);

  useEffect(() => {
    loadHouses();
  }, []);

  async function loadHouses() {
    try {
      const res = await fetch(BIN_URL, {
        headers: { 'X-Access-Key': ACCESS_KEY },
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data?.record?.houses)
          ? data.record.houses
          : Array.isArray(data?.record)
          ? data.record
          : [];
        setHouses(list);
      }
    } catch (e) {
      setStatusMsg('Xogta guryaha lama soo rari karin.');
    }
  }

  async function handleGetGps() {
    setLoadingGps(true);
    setStatusMsg('GPS-ka telefoonka ayaa la raadinayaa...');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setStatusMsg('Fadlan oggolow GPS-ka telefoonka.');
        setLoadingGps(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      setUserLocation({
        lat: loc.coords.latitude,
        lng: loc.coords.longitude,
        accuracy: Math.round(loc.coords.accuracy || 0),
      });
      setStatusMsg(
        `GPS waa la helay: ${loc.coords.latitude.toFixed(5)}, ${loc.coords.longitude.toFixed(5)}`
      );
    } catch (e) {
      setStatusMsg('Khalad ayaa dhacay markii GPS-ka la raadinayay.');
    } finally {
      setLoadingGps(false);
    }
  }

  async function handleSearch() {
    const cleanNum = guriNum.trim().toLowerCase();
    if (!selectedDegmo || !cleanNum) return;

    if (!userLocation) {
      setStatusMsg('Marka hore taabo "Hel GPS-kayga".');
      return;
    }

    let list = houses;
    if (list.length === 0) {
      await loadHouses();
      list = houses;
    }

    const found =
      list.find(
        (h) =>
          (h.degmo || '').toLowerCase().trim() === selectedDegmo.toLowerCase().trim() &&
          (h.guri_num || '').toLowerCase().trim() === cleanNum
      ) ||
      list.find(
        (h) =>
          (h.degmo || '').toLowerCase().trim() === selectedDegmo.toLowerCase().trim() &&
          (h.guri_num || '').toLowerCase().trim().includes(cleanNum)
      );

    if (!found) {
      setMatchedHouse(null);
      setShowMap(false);
      setStatusMsg(`Laguma helin "${guriNum.toUpperCase()}" degmada ${selectedDegmo}.`);
      return;
    }

    setStatusMsg('');
    setMatchedHouse(found);
    setShowMap(true);
  }

  function handleWebViewMessage(event) {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg && msg.type === 'REFRESH_GPS') {
        handleGetGps();
      }
    } catch (e) {}
  }

  const canUseActions = Boolean(selectedDegmo) && guriNum.trim().length > 0;
  const distanceKm =
    userLocation && matchedHouse
      ? getDistanceKm(
          userLocation.lat,
          userLocation.lng,
          Number(matchedHouse.lat),
          Number(matchedHouse.lng)
        ) * 1.25
      : null;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => setMenuModalVisible(true)}
          accessibilityLabel="Menu"
        >
          <View style={styles.burgerLine} />
          <View style={styles.burgerLine} />
          <View style={styles.burgerLine} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>GuriPin</Text>

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => setShowMap(false)}
          accessibilityLabel="Raadi"
        >
          <Text style={styles.searchIcon}>🔍</Text>
        </TouchableOpacity>
      </View>

      {showMap && userLocation && matchedHouse ? (
        <View style={styles.mapWrapper}>
          <WebView
            ref={webViewRef}
            source={{ html: buildMapHtml(userLocation, matchedHouse) }}
            style={styles.webview}
            javaScriptEnabled
            domStorageEnabled
            onMessage={handleWebViewMessage}
          />
        </View>
      ) : (
        <View style={styles.content}>
          <Text style={styles.label}>Dooro Degmada (18-ka Degmo)</Text>
          <TouchableOpacity
            style={styles.dropdown}
            onPress={() => setDistrictModalVisible(true)}
          >
            <Text style={[styles.dropdownText, selectedDegmo && styles.dropdownSelected]}>
              {selectedDegmo || 'Dooro Degmada...'}
            </Text>
            <Text>▾</Text>
          </TouchableOpacity>

          <Text style={styles.label}>Guri-Num (Tusaale: A-101)</Text>
          <TextInput
            style={styles.input}
            placeholder="Ku qor lambarka guriga..."
            value={guriNum}
            onChangeText={setGuriNum}
            autoCapitalize="characters"
          />

          {statusMsg ? <Text style={styles.statusText}>{statusMsg}</Text> : null}

          <TouchableOpacity
            style={[styles.btn, styles.btnBlue, !canUseActions && styles.btnDisabled]}
            disabled={!canUseActions || loadingGps}
            onPress={handleGetGps}
          >
            {loadingGps ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>Hel GPS-kayga</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.btn,
              styles.btnGreen,
              (!canUseActions || !userLocation) && styles.btnDisabled,
            ]}
            disabled={!canUseActions || !userLocation}
            onPress={handleSearch}
          >
            <Text style={styles.btnText}>Raadi Guriga</Text>
          </TouchableOpacity>

          {matchedHouse && (
            <TouchableOpacity
              style={styles.resultBox}
              onPress={() => setShowMap(true)}
            >
              <Text style={styles.resultTitle}>
                {matchedHouse.guri_num} — {matchedHouse.degmo}
              </Text>
              {distanceKm !== null && (
                <Text style={styles.resultRow}>
                  Masaafada: {formatDist(distanceKm)} • Waqtiga: {formatMin((distanceKm / 28) * 60)}
                </Text>
              )}
              {matchedHouse.owner_name && (
                <Text style={styles.resultRow}>Mulkiilaha: {matchedHouse.owner_name}</Text>
              )}
              <Text style={styles.openMapHint}>Taabo halkan si aad khariiddadda u furto →</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Menu Modal */}
      <Modal
        visible={menuModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.menuCard}>
            <Text style={styles.menuTitle}>GuriPin Menu</Text>
            <TouchableOpacity
              style={styles.menuOption}
              onPress={() => {
                setMenuModalVisible(false);
                setShowMap(false);
              }}
            >
              <Text style={styles.menuOptionText}>Raadi Guri Cusub</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuOption}
              onPress={() => {
                setMenuModalVisible(false);
                setShowMap(false);
                setDistrictModalVisible(true);
              }}
            >
              <Text style={styles.menuOptionText}>Liiska 18-ka Degmo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuOption}
              onPress={() => {
                setMenuModalVisible(false);
                loadHouses();
                setStatusMsg('Xogta guryaha waa la cusboonaysiiyay.');
              }}
            >
              <Text style={styles.menuOptionText}>Cusboonaysii Xogta Guryaha</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuCloseBtn}
              onPress={() => setMenuModalVisible(false)}
            >
              <Text style={styles.menuCloseText}>Xir</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* District Modal */}
      <Modal
        visible={districtModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDistrictModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Dooro Degmada Muqdisho</Text>
              <TouchableOpacity onPress={() => setDistrictModalVisible(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={MOGADISHU_DISTRICTS}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.districtRow}
                  onPress={() => {
                    setSelectedDegmo(item);
                    setDistrictModalVisible(false);
                  }}
                >
                  <Text style={styles.districtName}>{item}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#ffffff' },
  header: {
    height: 54,
    backgroundColor: '#16a34a',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  burgerLine: {
    width: 20,
    height: 2.5,
    backgroundColor: '#ffffff',
    borderRadius: 2,
  },
  searchIcon: {
    fontSize: 17,
    color: '#ffffff',
  },
  headerTitle: { color: '#ffffff', fontSize: 19, fontWeight: '900' },
  mapWrapper: { flex: 1, backgroundColor: '#e5e3df' },
  webview: { flex: 1, width: '100%', height: '100%' },
  content: { padding: 16, gap: 12 },
  label: { fontSize: 13, fontWeight: '700', color: '#334155' },
  dropdown: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#f8fafc',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dropdownText: { color: '#64748b', fontSize: 14 },
  dropdownSelected: { color: '#0f172a', fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    padding: 12,
    backgroundColor: '#f8fafc',
    fontSize: 14,
    color: '#0f172a',
  },
  statusText: { fontSize: 12, color: '#1e3a8a', fontWeight: '600' },
  btn: {
    padding: 13,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnBlue: { backgroundColor: '#2563eb' },
  btnGreen: { backgroundColor: '#16a34a' },
  btnDisabled: { backgroundColor: '#cbd5e1' },
  btnText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
  resultBox: {
    marginTop: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#0f172a',
    gap: 4,
  },
  resultTitle: { color: '#4ade80', fontWeight: '900', fontSize: 14 },
  resultRow: { color: '#f8fafc', fontSize: 12 },
  openMapHint: { color: '#93c5fd', fontSize: 11.5, fontWeight: '700', marginTop: 4 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 18,
  },
  menuCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
  },
  menuTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#16a34a',
    marginBottom: 10,
  },
  menuOption: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  menuOptionText: {
    fontSize: 15,
    color: '#0f172a',
    fontWeight: '600',
  },
  menuCloseBtn: {
    marginTop: 14,
    backgroundColor: '#16a34a',
    padding: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  menuCloseText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    maxHeight: '75%',
    overflow: 'hidden',
  },
  modalHeader: {
    backgroundColor: '#16a34a',
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { color: '#ffffff', fontWeight: '800', fontSize: 15 },
  modalClose: { color: '#ffffff', fontWeight: '800', fontSize: 17 },
  districtRow: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  districtName: { fontSize: 15, color: '#0f172a', fontWeight: '600' },
});