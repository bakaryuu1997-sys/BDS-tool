// Bộ định tuyến tàu Kanto ngoại tuyến (dữ liệu từ HeartRails Express: 141 tuyến ở Tokyo/Kanagawa/Saitama/Chiba).
// Dùng cho: tìm theo tuyến (line + station_from + station_to), nhiều ga (stations[]), và tính cửa-tới-cửa (commute_to + max_minutes + direct_only + max_transfers).
import RAIL_DATA from "./kanto-rail.mjs";
import { STATIONS } from "../content.js";
import { kmBetween } from "../geo.js";

const LINE_ALIASES = [
  [/^(?:jr\s*)?chuo(?:\s*rapid|\s*line)?$/i, ["JR中央線", "JR中央本線"]],
  [/^(?:jr\s*)?(?:chuo[-・\s]*sobu|sobu)$/i, ["JR中央・総武線", "JR総武線", "JR総武本線"]],
  [/^(?:jr\s*)?yamanote$/i, ["JR山手線"]],
  [/^(?:jr\s*)?saikyo$/i, ["JR埼京線"]],
  [/^(?:jr\s*)?keihin[- ]?tohoku$/i, ["JR京浜東北線"]],
  [/^(?:jr\s*)?shonan[- ]?shinjuku$/i, ["JR湘南新宿ライン"]],
  [/^(?:jr\s*)?tokaido$/i, ["JR東海道本線"]],
  [/^(?:jr\s*)?yokosuka$/i, ["JR横須賀線"]],
  [/^(?:jr\s*)?joban$/i, ["JR常磐線"]],
  [/^(?:jr\s*)?musashino$/i, ["JR武蔵野線"]],
  [/^(?:jr\s*)?keiyo$/i, ["JR京葉線"]],
  [/^(?:jr\s*)?nambu$/i, ["JR南武線"]],
  [/^(?:jr\s*)?yokohama$/i, ["JR横浜線"]],
  [/^(?:jr\s*)?takasaki$/i, ["JR高崎線"]],
  [/^(?:jr\s*)?(?:utsunomiya|tohoku)$/i, ["JR東北本線", "JR宇都宮線"]],
  [/^(?:tokyo\s*metro\s*)?marunouchi$/i, ["東京メトロ丸ノ内線", "東京メトロ丸ノ内分岐線"]],
  [/^(?:tokyo\s*metro\s*)?ginza$/i, ["東京メトロ銀座線"]],
  [/^(?:tokyo\s*metro\s*)?tozai$/i, ["東京メトロ東西線"]],
  [/^(?:tokyo\s*metro\s*)?chiyoda$/i, ["東京メトロ千代田線"]],
  [/^(?:tokyo\s*metro\s*)?yurakucho$/i, ["東京メトロ有楽町線"]],
  [/^(?:tokyo\s*metro\s*)?hanzomon$/i, ["東京メトロ半蔵門線"]],
  [/^(?:tokyo\s*metro\s*)?(?:namboku|nanboku)$/i, ["東京メトロ南北線"]],
  [/^(?:tokyo\s*metro\s*)?fukutoshin$/i, ["東京メトロ副都心線"]],
  [/^(?:tokyo\s*metro\s*)?hibiya$/i, ["東京メトロ日比谷線"]],
  [/^(?:toei\s*)?asakusa$/i, ["都営浅草線"]],
  [/^(?:toei\s*)?mita$/i, ["都営三田線"]],
  [/^(?:toei\s*)?shinjuku$/i, ["都営新宿線"]],
  [/^(?:toei\s*)?oedo$/i, ["都営大江戸線"]],
  [/^(?:tobu\s*)?tojo$/i, ["東武東上本線"]],
  [/^(?:tobu\s*)?(?:isesaki|skytree)$/i, ["東武伊勢崎線"]],
  [/^seibu\s*ikebukuro$/i, ["西武池袋線"]],
  [/^seibu\s*shinjuku$/i, ["西武新宿線"]],
  [/^keio$/i, ["京王線"]],
  [/^keio\s*inokashira$/i, ["京王井の頭線"]],
  [/^odakyu$/i, ["小田急小田原線"]],
  [/^(?:tokyu\s*)?toyoko$/i, ["東急東横線"]],
  [/^(?:tokyu\s*)?(?:denentoshi|den-en-toshi)$/i, ["東急田園都市線"]],
  [/^(?:tokyu\s*)?meguro$/i, ["東急目黒線"]],
  [/^(?:tokyu\s*)?ikegami$/i, ["東急池上線"]],
  [/^(?:tokyu\s*)?oimachi$/i, ["東急大井町線"]],
  [/^keikyu$/i, ["京急本線"]],
  [/^keisei$/i, ["京成本線"]],
  [/^(?:tsukuba\s*express|tx)$/i, ["つくばエクスプレス"]],
  [/^nippori[- ]?toneri$/i, ["日暮里・舎人ライナー"]],
  [/^saitama(?:\s*rapid|\s*railway)?$/i, ["埼玉高速鉄道"]],
];

// Tuyến tàu chính ngoài Kanto (dùng cho save_search / nhận diện tuyến tự nhiên, kèm cảnh báo vùng phủ)
const NON_KANTO_LINES = [
  {
    re: /fukuoka.*airport|airport\s*line.*fukuoka|福岡.*空港線|空港線/i,
    line: "福岡市地下鉄空港線 (Fukuoka Airport Line)",
    region: "Fukuoka (ngoài Kanto)",
    stations: [
      { name: "姪浜", lat: 33.5836, lon: 130.3253 },
      { name: "室見", lat: 33.5844, lon: 130.3414 },
      { name: "藤崎", lat: 33.5831, lon: 130.3522 },
      { name: "西新", lat: 33.5836, lon: 130.3594 },
      { name: "唐人町", lat: 33.5897, lon: 130.3717 },
      { name: "大濠公園", lat: 33.5906, lon: 130.3806 },
      { name: "赤坂", lat: 33.5897, lon: 130.3911 },
      { name: "天神", lat: 33.5914, lon: 130.3989 },
      { name: "中洲川端", lat: 33.5944, lon: 130.4064 },
      { name: "祇園", lat: 33.5944, lon: 130.4142 },
      { name: "博多", lat: 33.5900, lon: 130.4206 },
      { name: "東比恵", lat: 33.5917, lon: 130.4331 },
      { name: "福岡空港", lat: 33.5972, lon: 130.4486 },
    ],
  },
  {
    re: /kyoto.*karasuma|烏丸線/i,
    line: "京都市営地下鉄烏丸線 (Kyoto Karasuma Line)",
    region: "Kyoto (ngoài Kanto)",
    stations: [
      { name: "国際会館", lat: 35.0628, lon: 135.7850 },
      { name: "北大路", lat: 35.0444, lon: 135.7586 },
      { name: "今出川", lat: 35.0297, lon: 135.7592 },
      { name: "烏丸御池", lat: 35.0106, lon: 135.7597 },
      { name: "四条", lat: 35.0036, lon: 135.7597 },
      { name: "京都", lat: 34.9858, lon: 135.7588 },
      { name: "竹田", lat: 34.9561, lon: 135.7564 },
    ],
  },
  {
    re: /osaka.*midosuji|御堂筋線/i,
    line: "大阪メトロ御堂筋線 (Osaka Midosuji Line)",
    region: "Osaka (ngoài Kanto)",
    stations: [
      { name: "新大阪", lat: 34.7335, lon: 135.5003 },
      { name: "梅田", lat: 34.7025, lon: 135.4960 },
      { name: "本町", lat: 34.6822, lon: 135.4997 },
      { name: "心斎橋", lat: 34.6750, lon: 135.5006 },
      { name: "なんば", lat: 34.6664, lon: 135.5003 },
      { name: "天王寺", lat: 34.6475, lon: 135.5136 },
    ],
  },
];

// 26/12: Tàu chạy thẳng liên thông (直通運転) — ngồi nguyên tàu qua ga nối, KHÔNG phải đổi tàu
// → không cộng phút đổi tàu, không tính là 1 lần chuyển (VD 成増 → 和光市 → 副都心線 → 渋谷).
// [tuyến A, tuyến B, ga nối] — tên đúng như trong kanto-rail.mjs (test kiểm ga nối có trên cả 2 tuyến).
export const THROUGH_SERVICES = [
  ["東武東上本線", "東京メトロ副都心線", "和光市"],
  ["東武東上本線", "東京メトロ有楽町線", "和光市"],
  ["西武有楽町線", "東京メトロ副都心線", "小竹向原"],
  ["西武有楽町線", "東京メトロ有楽町線", "小竹向原"],
  ["西武池袋線", "西武有楽町線", "練馬"],
  ["東京メトロ副都心線", "東急東横線", "渋谷"],
  ["東急東横線", "横浜みなとみらい線", "横浜"],
  ["東急田園都市線", "東京メトロ半蔵門線", "渋谷"],
  ["東京メトロ半蔵門線", "東武伊勢崎線", "押上"],
  ["東京メトロ千代田線", "小田急小田原線", "代々木上原"],
  ["東京メトロ千代田線", "JR常磐線各駅停車", "綾瀬"],
  ["東京メトロ東西線", "JR総武線", "中野"],
  ["東京メトロ東西線", "JR総武線", "西船橋"],
  ["東京メトロ東西線", "東葉高速鉄道", "西船橋"],
  ["東京メトロ南北線", "埼玉高速鉄道", "赤羽岩淵"],
  ["東京メトロ南北線", "東急目黒線", "目黒"],
  ["都営三田線", "東急目黒線", "目黒"],
  ["東京メトロ日比谷線", "東武伊勢崎線", "北千住"],
  ["都営浅草線", "京成押上線", "押上"],
  ["都営浅草線", "京浜急行本線", "泉岳寺"],
  ["京成押上線", "京成本線", "青砥"],
  ["京成押上線", "北総鉄道", "京成高砂"],
  ["京王新線", "京王線", "笹塚"],
  ["京王線", "京王相模原線", "調布"],
  ["JR埼京線", "東京りんかい線", "大崎"],
];
const throughSet = new Set();
for (const [a, b, st] of THROUGH_SERVICES) {
  throughSet.add(`${st}|${a}|${b}`);
  throughSet.add(`${st}|${b}|${a}`);
}
export const isThroughService = (station, lineA, lineB) => throughSet.has(`${station}|${lineA}|${lineB}`);

// 26/12: Tuyến có tàu 急行/快速 chạy dày — khách đi xa thường đi tàu nhanh, không dừng mọi ga
const EXPRESS_LINES = new Set([
  "東武東上本線", "東京メトロ副都心線", "東急東横線", "東急田園都市線", "西武池袋線", "西武新宿線",
  "小田急小田原線", "京王線", "京王相模原線", "京浜急行本線", "京成本線", "東武伊勢崎線",
  "つくばエクスプレス線", "相模鉄道本線",
]);

// Xây đồ thị ga & tuyến 1 lần khi nạp module (< 2 ms)
const stationMap = new Map(); // stationName -> { name, lat, lon, lines: string[] }
const adj = new Map(); // `${station}|${line}` -> [{ to, line, min }]
const byStationEdges = new Map(); // stationName -> string[] of nodeIds `${station}|${line}`
/* 28/12: ga TRÙNG TÊN ở 2 nơi (栄町 都電荒川線 ở Tokyo ↔ 栄町 千葉都市モノレール) trước đây bị coi là 1 ga đổi tuyến được
   → "梶原 → 千葉 16 phút". Mỗi nút giữ toạ độ của chính tuyến đó; chỉ đổi tuyến / tính là "ga X" khi 2 nút cách nhau ≤ 1,5 km. */
const NODE_POS = new Map(); // `${station}|${line}` -> [lat, lon]
const SAME_PLACE_KM = 1.5;
const samePlace = (a, b) => { const pa = NODE_POS.get(a), pb = NODE_POS.get(b); return !pa || !pb || kmBetween(pa[0], pa[1], pb[0], pb[1]) <= SAME_PLACE_KM; };
const nearStation = (node, st) => { const pa = NODE_POS.get(node); return !pa || st?.lat == null || kmBetween(pa[0], pa[1], st.lat, st.lon) <= SAME_PLACE_KM; };

for (const [lineName, sts] of Object.entries(RAIL_DATA)) {
  for (let i = 0; i < sts.length; i++) {
    const [name, lat, lon] = sts[i];
    if (!stationMap.has(name)) stationMap.set(name, { name, lat, lon, lines: [] });
    const info = stationMap.get(name);
    if (!info.lines.includes(lineName)) info.lines.push(lineName);

    const node = `${name}|${lineName}`;
    if (!NODE_POS.has(node)) NODE_POS.set(node, [lat, lon]);
    if (!adj.has(node)) adj.set(node, []);
    if (!byStationEdges.has(name)) byStationEdges.set(name, []);
    if (!byStationEdges.get(name).includes(node)) byStationEdges.get(name).push(node);

    if (i > 0) {
      const [prevName, pLat, pLon] = sts[i - 1];
      const prevNode = `${prevName}|${lineName}`;
      const d = kmBetween(lat, lon, pLat, pLon);
      // Thời gian chạy tàu giữa 2 ga kế tiếp (~40 km/h + 0.65 phút dừng ga, tối thiểu 1.5 phút)
      // Tuyến có 急行/快速: ~51 km/h + 0.35 phút/ga (成増 → 渋谷 qua 副都心線 ≈ 30 phút như thực tế)
      const segMin = EXPRESS_LINES.has(lineName) ? Math.max(1.3, d / 0.85 + 0.35) : Math.max(1.5, d / 0.68 + 0.65);
      adj.get(node).push({ to: prevNode, min: segMin });
      if (!adj.has(prevNode)) adj.set(prevNode, []);
      adj.get(prevNode).push({ to: node, min: segMin });
    }
  }
}

const normSlug = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/(?:station|eki)$/i, "").replace(/[^a-z0-9]/g, "");

export function resolveRailStation(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  const cleaned = s.replace(/駅$/, "").trim();
  if (stationMap.has(cleaned)) return stationMap.get(cleaned);
  if (/^羽田(?:空港)?$/.test(cleaned)) return stationMap.get("羽田空港第1・第2ターミナル") || stationMap.get("羽田空港第3ターミナル") || null;
  // Thử biến thể ケ/ヶ (VD: 阿佐ヶ谷 vs 阿佐ケ谷)
  const keSwap = cleaned.includes("ヶ") ? cleaned.replace(/ヶ/g, "ケ") : cleaned.replace(/ケ/g, "ヶ");
  if (stationMap.has(keSwap)) return stationMap.get(keSwap);

  const slug = normSlug(s);
  const ja = STATIONS[slug];
  if (ja) {
    if (stationMap.has(ja)) return stationMap.get(ja);
    const jaSwap = ja.includes("ヶ") ? ja.replace(/ヶ/g, "ケ") : ja.replace(/ケ/g, "ヶ");
    if (stationMap.has(jaSwap)) return stationMap.get(jaSwap);
  }
  return null;
}

export function resolveRailLine(lineQuery, fromQuery, toQuery) {
  const q = String(lineQuery || "").trim().replace(/\s*line$/i, "").trim();
  if (!q) return null;
  const allLineNames = Object.keys(RAIL_DATA);

  let candidates = [];
  for (const [re, targets] of LINE_ALIASES) {
    if (re.test(q)) {
      candidates.push(...targets.filter((t) => RAIL_DATA[t]));
    }
  }
  if (!candidates.length) {
    candidates = allLineNames.filter((l) => l === q || l.includes(q));
  }
  // 26/12: tên thường dùng ≠ tên trong bảng: "東武東上線" ↔ "東武東上本線", "東京メトロ" có/không, "線" có/không
  if (!candidates.length && /[぀-ヿ一-鿿]/.test(q)) {
    const core = (s) => String(s).replace(/^(?:JR|東京メトロ|メトロ|都営)/, "").replace(/(?:本線|線)$/, "");
    const qc = core(q);
    if (qc.length >= 2) candidates = allLineNames.filter((l) => core(l) === qc).concat(allLineNames.filter((l) => core(l) !== qc && core(l).includes(qc)));
  }
  if (!candidates.length) {
    const extLine = NON_KANTO_LINES.find((l) => l.re.test(String(lineQuery || "")));
    if (extLine) {
      let slice = extLine.stations;
      const fromIdx = fromQuery ? slice.findIndex((s) => s.name === String(fromQuery).replace(/駅$/, "").trim()) : -1;
      const toIdx = toQuery ? slice.findIndex((s) => s.name === String(toQuery).replace(/駅$/, "").trim()) : -1;
      if (fromIdx >= 0 || toIdx >= 0) {
        const i1 = fromIdx >= 0 ? fromIdx : 0, i2 = toIdx >= 0 ? toIdx : slice.length - 1;
        slice = slice.slice(Math.min(i1, i2), Math.max(i1, i2) + 1);
      }
      return {
        line: extLine.line,
        stations: slice,
        from: slice[0]?.name,
        to: slice[slice.length - 1]?.name,
        out_of_kanto: true,
        region: extLine.region,
      };
    }
    return null;
  }

  const fromSt = fromQuery ? resolveRailStation(fromQuery) : null;
  const toSt = toQuery ? resolveRailStation(toQuery) : null;

  let chosen = candidates[0];
  if (fromSt || toSt) {
    const both = candidates.find((l) => {
      const names = RAIL_DATA[l].map((x) => x[0]);
      return (!fromSt || names.includes(fromSt.name)) && (!toSt || names.includes(toSt.name));
    });
    if (both) chosen = both;
  }

  const rawSts = RAIL_DATA[chosen] || [];
  let i1 = 0, i2 = rawSts.length - 1;
  if (fromSt) {
    const idx = rawSts.findIndex((x) => x[0] === fromSt.name);
    if (idx >= 0) i1 = idx;
  }
  if (toSt) {
    const idx = rawSts.findIndex((x) => x[0] === toSt.name);
    if (idx >= 0) i2 = idx;
  }
  const lo = Math.min(i1, i2), hi = Math.max(i1, i2);
  const slice = rawSts.slice(lo, hi + 1).map(([name, lat, lon]) => ({ name, lat, lon }));

  return {
    line: chosen,
    stations: slice,
    from: fromSt?.name || slice[0]?.name,
    to: toSt?.name || slice[slice.length - 1]?.name,
  };
}

export function nearestRailStation(lat, lon, stationHint) {
  if (stationHint) {
    const rawHint = String(stationHint).trim();
    if (!/^(?:バス|徒歩|停歩|車|自転車)|^\d+\s*分|バス\d+分/i.test(rawHint)) {
      const parts = rawHint.split(/[\s・/]+/).filter(Boolean);
      const hinted = resolveRailStation(rawHint) || (parts.length > 1 ? resolveRailStation(parts[parts.length - 1]) : null);
      if (hinted && (lat == null || kmBetween(lat, lon, hinted.lat, hinted.lon) <= 3.5)) {
        return {
          ...hinted,
          dist_km: lat != null ? kmBetween(lat, lon, hinted.lat, hinted.lon) : null,
        };
      }
    }
  }
  if (lat == null || lon == null) return null;
  let best = null;
  let bestD = Infinity;
  for (const st of stationMap.values()) {
    // Lọc thô nhanh trước khi tính Haversine
    if (Math.abs(st.lat - lat) > 0.05 || Math.abs(st.lon - lon) > 0.06) continue;
    const d = kmBetween(lat, lon, st.lat, st.lon);
    if (d < bestD) { bestD = d; best = st; }
  }
  if (!best) {
    for (const st of stationMap.values()) {
      const d = kmBetween(lat, lon, st.lat, st.lon);
      if (d < bestD) { bestD = d; best = st; }
    }
  }
  return best ? { ...best, dist_km: bestD } : null;
}

// 26/12: phút đạp xe ra ga ≈ phút đi bộ / 3 (làm tròn lên, tối thiểu 1)
export function bikeMinFromWalk(walkMin) {
  const w = Number(walkMin);
  if (!Number.isFinite(w) || w <= 0) return null;
  return Math.max(1, Math.ceil(w / 3));
}

// Chạy 1 lần Dijkstra ngược từ ga đích (mỗi cặp ga+tuyến) để có ngay thời gian tàu & số lần chuyển từ MỌI ga Kanto (< 4 ms)
const NEAR_ST = new WeakMap();
export function buildTransitLookup(destStationName, { maxTransfers = 2, directOnly = false } = {}) {
  const dest = resolveRailStation(destStationName);
  if (!dest) return null;
  const transferLimit = directOnly ? 0 : Math.max(0, Math.min(3, Number(maxTransfers ?? 2)));
  const TRANSFER_PENALTY = 6; // phút đổi tuyến trung bình

  // State: node `${station}|${line}` -> best { cost, rideMin, transfers, lineUsed }
  // Vì muốn track cả chi phí + số lần chuyển nhỏ hơn transferLimit, lưu map theo `${node}#${transfers}`
  const dist = new Map();
  const pq = [];
  const push = (item) => {
    pq.push(item);
    let i = pq.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (pq[p].cost <= pq[i].cost) break;
      [pq[p], pq[i]] = [pq[i], pq[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = pq[0];
    const last = pq.pop();
    if (pq.length) {
      pq[0] = last;
      let i = 0;
      for (;;) {
        let l = 2 * i + 1, r = l + 1, sm = i;
        if (l < pq.length && pq[l].cost < pq[sm].cost) sm = l;
        if (r < pq.length && pq[r].cost < pq[sm].cost) sm = r;
        if (sm === i) break;
        [pq[i], pq[sm]] = [pq[sm], pq[i]];
        i = sm;
      }
    }
    return top;
  };

  for (const node of (byStationEdges.get(dest.name) || [])) {
    if (!nearStation(node, dest)) continue; // 28/12: ga cùng tên ở nơi khác không phải ga đích
    const line = node.split("|")[1];
    const k = `${node}#0`;
    const init = { node, station: dest.name, line, cost: 0, rideMin: 0, transfers: 0, destLine: line, through: [] };
    dist.set(k, init);
    push(init);
  }

  while (pq.length) {
    const cur = pop();
    const curKey = `${cur.node}#${cur.transfers}`;
    if (dist.get(curKey)?.cost < cur.cost) continue;

    // 1. Đi tiếp trên cùng tuyến
    for (const edge of (adj.get(cur.node) || [])) {
      const [nextSt, nextLine] = edge.to.split("|");
      const k = `${edge.to}#${cur.transfers}`;
      const nextCost = cur.cost + edge.min;
      if (!dist.has(k) || nextCost < dist.get(k).cost) {
        const next = {
          node: edge.to,
          station: nextSt,
          line: nextLine,
          cost: nextCost,
          rideMin: cur.rideMin + edge.min,
          transfers: cur.transfers,
          destLine: cur.destLine,
          through: cur.through,
        };
        dist.set(k, next);
        push(next);
      }
    }

    // 2. Đổi tuyến tại cùng ga — tàu liên thông 直通 = ngồi nguyên tàu: 0 phút, không tính lần chuyển
    for (const altNode of (byStationEdges.get(cur.station) || [])) {
      if (altNode === cur.node) continue;
      if (!samePlace(cur.node, altNode)) continue; // 28/12: cùng tên nhưng khác nơi → không đổi tuyến được
      const altLine = altNode.split("|")[1];
      const through = isThroughService(cur.station, cur.line, altLine);
      if (!through && cur.transfers >= transferLimit) continue;
      const nt = through ? cur.transfers : cur.transfers + 1;
      const k = `${altNode}#${nt}`;
      const nextCost = cur.cost + (through ? 0 : TRANSFER_PENALTY);
      if (!dist.has(k) || nextCost < dist.get(k).cost) {
        const next = {
          node: altNode,
          station: cur.station,
          line: altLine,
          cost: nextCost,
          rideMin: cur.rideMin,
          transfers: nt,
          destLine: cur.destLine,
          through: through ? [...cur.through, cur.station] : cur.through,
        };
        dist.set(k, next);
        push(next);
      }
    }
  }

  const bestByStation = new Map();
  for (const val of dist.values()) {
    if (!nearStation(val.node, stationMap.get(val.station))) continue; // nút cùng tên ở nơi khác không phải "ga X" mà căn gần
    const prev = bestByStation.get(val.station);
    if (!prev || val.cost < prev.cost) {
      bestByStation.set(val.station, {
        line: val.line,
        destLine: val.destLine,
        rideMin: Math.round(val.rideMin),
        transfers: val.transfers,
        transferMin: val.transfers * TRANSFER_PENALTY,
        through: val.through?.length ? [...val.through].reverse() : undefined,
        cost: val.cost,
      });
    }
  }

  return {
    destStation: dest,
    // 26/12: mọi ga tới được ga đích + phút tàu (gồm phạt đổi tàu) — dùng để lấy căn dọc tuyến chung khi tìm 2 nơi đi làm
    stations() {
      const out = [];
      for (const [name, r] of bestByStation) {
        const info = stationMap.get(name);
        if (info) out.push({ name, lat: info.lat, lon: info.lon, ride_min: r.rideMin + r.transferMin, transfers: r.transfers, line: r.line });
      }
      return out;
    },
    lookup(prop, finalWalkMin = 4, { access = "walk" } = {}) {
      // 28/12: bảng tàu chỉ có Kanto — căn ghi địa chỉ tỉnh khác (VD 愛知県 bị gán nhầm toạ độ Tokyo) không được nhận giờ tàu Kanto
      const addr = String(prop.address || "").normalize("NFKC").trim();
      if (/^[^\s\d]{2,3}?[都道府県]/.test(addr) && !/^(?:東京都|神奈川県|埼玉県|千葉県|茨城県|栃木県|群馬県|山梨県|静岡県)/.test(addr)) return null;
      // 28/12: ga gần nhất của 1 căn không đổi theo ga đích → nhớ theo căn (client_fit: 800 căn × mọi khách)
      // 28/12: căn đi XE BUÝT ra ga (新川崎駅 バス13分・停歩3分) → ga là ga ghi trong tin (xe buýt chạy tới đó), không phải ga gần toạ độ;
      // thời gian ra ga = xe buýt + đi bộ ra trạm (trước đây coi walk_min 3 là đi bộ tới ga → commute_min 12 < cả 13 phút xe buýt)
      const busM = `${prop.title || ""} ${prop.station || ""}`.normalize("NFKC").match(/バス\s*(\d{1,2})\s*分駅?(?:\s*[・･]?\s*(?:停歩|徒歩|歩)\s*(\d{1,2})\s*分)?/);
      const busMin = busM ? +busM[1] : 0;
      const stopWalk = busM ? (+busM[2] || (+prop.walk_min > 0 && +prop.walk_min <= 20 ? Math.round(+prop.walk_min) : 3)) : 0;
      let st = NEAR_ST.get(prop);
      if (st === undefined) {
        st = null;
        if (busMin) {
          const listed = resolveRailStation(String(prop.station || "").normalize("NFKC").replace(/\s*(?:バス|徒歩|停歩).*$/, "").replace(/駅$/, "").trim());
          if (listed && (prop.lat == null || kmBetween(prop.lat, prop.lon, listed.lat, listed.lon) <= 15)) st = { ...listed, dist_km: prop.lat != null ? kmBetween(prop.lat, prop.lon, listed.lat, listed.lon) : null };
        }
        if (!st) st = nearestRailStation(prop.lat, prop.lon, prop.station) || null;
        if (prop && typeof prop === "object") NEAR_ST.set(prop, st);
      }
      if (!st) return null;
      const route = bestByStation.get(st.name);
      if (!route) return null;
      const listedSt = String(prop.station || "").replace(/駅$/, "").trim();
      const sameListedStation = listedSt && (listedSt === st.name || listedSt.includes(st.name) || st.name.includes(listedSt));
      const isBusListed = /バス\d+分/.test(`${prop.station || ""} ${prop.title || ""}`);
      const walkToSt = (!isBusListed && sameListedStation && prop.walk_min != null && +prop.walk_min > 0 && +prop.walk_min <= 40)
        ? Math.round(+prop.walk_min)
        : st.dist_km != null
          ? Math.max(1, Math.min(35, Math.round((st.dist_km * 1.3 * 1000) / 80)))
          : (prop.walk_min != null && +prop.walk_min > 0 ? Math.min(35, Math.round(+prop.walk_min)) : 10);
      const waitMin = route.rideMin > 0 ? 3 : 0;
      const finalWalk = Math.max(0, Math.round(Number(finalWalkMin) || 0));
      // 26/12: khách đạp xe ra ga → phút xe đạp ≈ phút đi bộ / 3
      const bikeMin = access === "bike" ? bikeMinFromWalk(walkToSt) : null;
      const busAccess = busMin && listedSt && (st.name === listedSt || listedSt.includes(st.name) || st.name.includes(listedSt)) ? busMin + stopWalk + 3 : 0; // + ~3′ chờ xe buýt
      const accessMin = busAccess || (bikeMin ?? walkToSt);
      const accessLabel = busAccess ? `đi bộ ${stopWalk}p ra trạm + xe buýt ${busMin}p (+ chờ 3p)` : bikeMin != null ? `xe đạp ${bikeMin}p (đi bộ ${walkToSt}p)` : `đi bộ ${walkToSt}p`;
      const total = accessMin + waitMin + route.rideMin + route.transferMin + finalWalk;
      return {
        nearest_station: st.name,
        line: route.line,
        dest_line: route.destLine !== route.line ? route.destLine : undefined,
        transfers: route.transfers,
        walk_to_station_min: busAccess ? stopWalk : walkToSt,
        bus_min: busAccess ? busMin : undefined,
        access_min: accessMin,
        bike_to_station_min: bikeMin ?? undefined,
        wait_min: waitMin,
        train_min: route.rideMin,
        transfer_min: route.transferMin,
        through_service: route.through ? route.through.map((s) => `${s} (直通)`).join(", ") : undefined,
        final_walk_min: finalWalk,
        total_min: total,
        // 28/12: phần TÀU (chờ + tàu + đổi tàu, không gồm đi bộ) — đúng số tin gửi khách ghi "~X phút tàu" (property_message)
        ride_total_min: waitMin + route.rideMin + route.transferMin,
        summary: route.rideMin > 0
          ? `${accessLabel} + chờ ${waitMin}p + tàu ${route.rideMin}p (${route.transfers === 0 ? "đi thẳng" : `${route.transfers} lần chuyển`}${route.through ? `, chạy thẳng liên thông qua ${route.through.join("/")}` : ""}${route.transferMin ? ` +${route.transferMin}p` : ""}) + đi bộ cuối ${finalWalk}p = ${total} phút`
          : `${accessLabel} + đi bộ cuối ${finalWalk}p = ${total} phút`,
      };
    },
  };
}
