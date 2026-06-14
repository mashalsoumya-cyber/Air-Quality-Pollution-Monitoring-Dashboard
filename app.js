const stations = {
  "campus-gate": { name: "Campus Gate", x: 13, y: 20, bias: 0, battery: 91, signal: -51 },
  "main-road": { name: "Main Road", x: 64, y: 24, bias: 22, battery: 78, signal: -58 },
  "lab-block": { name: "Lab Block", x: 30, y: 67, bias: -8, battery: 86, signal: -46 },
  "hostel-zone": { name: "Hostel Zone", x: 72, y: 70, bias: 7, battery: 83, signal: -62 }
};

const scenarioProfiles = {
  normal: { pm: 1, gas: 1, co2: 1, noise: 1 },
  traffic: { pm: 1.55, gas: 1.45, co2: 1.1, noise: 1.25 },
  industrial: { pm: 1.25, gas: 2.1, co2: 1.18, noise: 1.05 },
  rain: { pm: 0.52, gas: 0.72, co2: 0.95, noise: 0.78 }
};

const thresholds = {
  pm25: { moderate: 35, poor: 75 },
  pm10: { moderate: 80, poor: 180 },
  co2: { moderate: 1000, poor: 1600 },
  co: { moderate: 9, poor: 20 }
};

const state = {
  running: true,
  tick: 0,
  packet: 0,
  startedAt: Date.now(),
  intervalMs: 1600,
  timer: null,
  selectedStation: "campus-gate",
  scenario: "normal",
  labels: [],
  series: {
    aqi: [],
    pm25: [],
    co2: [],
    co: []
  },
  history: [],
  latestByStation: {}
};

const elements = {
  connectionDot: document.getElementById("connection-dot"),
  connectionLabel: document.getElementById("connection-label"),
  pauseButton: document.getElementById("pause-button"),
  exportButton: document.getElementById("export-button"),
  stationSelect: document.getElementById("station-select"),
  scenarioSelect: document.getElementById("scenario-select"),
  rateSlider: document.getElementById("rate-slider"),
  rateLabel: document.getElementById("rate-label"),
  pm25Limit: document.getElementById("pm25-limit"),
  co2Limit: document.getElementById("co2-limit"),
  aqiPanel: document.getElementById("aqi-panel"),
  aqiValue: document.getElementById("aqi-value"),
  aqiStatus: document.getElementById("aqi-status"),
  stationName: document.getElementById("station-name"),
  primaryPollutant: document.getElementById("primary-pollutant"),
  forecast: document.getElementById("forecast"),
  lastUpdate: document.getElementById("last-update"),
  packetId: document.getElementById("packet-id"),
  networkHealth: document.getElementById("network-health"),
  nodeMap: document.getElementById("node-map"),
  pm25: document.getElementById("pm25"),
  pm10: document.getElementById("pm10"),
  co2: document.getElementById("co2"),
  co: document.getElementById("co"),
  temperature: document.getElementById("temperature"),
  humidity: document.getElementById("humidity"),
  pressure: document.getElementById("pressure"),
  noise: document.getElementById("noise"),
  pm25State: document.getElementById("pm25-state"),
  pm10State: document.getElementById("pm10-state"),
  co2State: document.getElementById("co2-state"),
  coState: document.getElementById("co-state"),
  alerts: document.getElementById("alerts"),
  alertBadge: document.getElementById("alert-badge"),
  historyBody: document.getElementById("history-body"),
  sampleCount: document.getElementById("sample-count"),
  uptime: document.getElementById("uptime"),
  linkQuality: document.getElementById("link-quality"),
  battery: document.getElementById("battery"),
  signal: document.getElementById("signal"),
  confidence: document.getElementById("confidence")
};

const canvas = document.getElementById("telemetry-chart");
const ctx = canvas.getContext("2d");

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function scoreMetric(value, moderate, poor) {
  if (value >= poor) return 170 + Math.min(130, (value - poor) * 2);
  if (value >= moderate) return 90 + ((value - moderate) / (poor - moderate)) * 80;
  return Math.max(18, (value / moderate) * 90);
}

function getStatus(aqi) {
  if (aqi > 220) return { label: "Hazardous", color: "var(--hazard)", level: "danger" };
  if (aqi > 150) return { label: "Unhealthy", color: "var(--poor)", level: "danger" };
  if (aqi > 90) return { label: "Moderate", color: "var(--moderate)", level: "warning" };
  return { label: "Good", color: "var(--good)", level: "good" };
}

function calculateAqi(packet) {
  const scores = [
    { name: "PM2.5", value: scoreMetric(packet.pm25, thresholds.pm25.moderate, thresholds.pm25.poor) },
    { name: "PM10", value: scoreMetric(packet.pm10, thresholds.pm10.moderate, thresholds.pm10.poor) },
    { name: "CO2", value: scoreMetric(packet.co2, thresholds.co2.moderate, thresholds.co2.poor) },
    { name: "CO", value: scoreMetric(packet.co, thresholds.co.moderate, thresholds.co.poor) }
  ];
  scores.sort((a, b) => b.value - a.value);
  return { value: Math.round(scores[0].value), primary: scores[0].name };
}

function selectedProfile() {
  return scenarioProfiles[state.scenario] || scenarioProfiles.normal;
}

function buildPacket(stationId) {
  const station = stations[stationId];
  const profile = selectedProfile();
  const dayWave = Math.sin(state.tick / 6) * 12;
  const microBurst = Math.random() > 0.9 ? randomBetween(18, 72) : 0;
  const stationBias = station.bias;
  const pm25 = clamp((28 + stationBias + dayWave + microBurst + randomBetween(-7, 10)) * profile.pm, 4, 240);
  const pm10 = clamp(pm25 * randomBetween(1.55, 2.25) + randomBetween(4, 20), 10, 420);
  const co2 = clamp((820 + stationBias * 7 + dayWave * 8 + microBurst * 5 + randomBetween(-80, 110)) * profile.co2, 420, 3000);
  const co = clamp((4.2 + stationBias / 15 + microBurst / 8 + randomBetween(-1.1, 1.6)) * profile.gas, 0.3, 42);
  const no2 = clamp((18 + stationBias / 2 + microBurst / 4 + randomBetween(-5, 8)) * profile.gas, 3, 160);
  const voc = clamp((120 + stationBias * 3 + microBurst * 4 + randomBetween(-28, 45)) * profile.gas, 20, 900);
  const temperature = clamp(29 + Math.sin(state.tick / 10) * 3 + randomBetween(-1.4, 1.6), 18, 44);
  const humidity = clamp(58 - Math.sin(state.tick / 8) * 11 + randomBetween(-7, 7), 18, 95);
  const pressure = clamp(1008 + Math.sin(state.tick / 12) * 5 + randomBetween(-2, 2), 990, 1030);
  const noise = clamp((58 + stationBias / 2 + randomBetween(-7, 12)) * profile.noise, 35, 105);
  const aqi = calculateAqi({ pm25, pm10, co2, co });
  const status = getStatus(aqi.value);
  const confidence = clamp(98 - Math.abs(humidity - 50) * 0.12 - Math.random() * 3, 88, 99.6);

  return {
    id: stationId,
    station: station.name,
    time: new Date(),
    packetId: `PKT-${String(state.packet).padStart(4, "0")}`,
    pm25,
    pm10,
    co2,
    co,
    no2,
    voc,
    temperature,
    humidity,
    pressure,
    noise,
    aqi: aqi.value,
    primary: aqi.primary,
    status: status.label,
    level: status.level,
    confidence,
    battery: clamp(station.battery - state.tick * 0.015 + randomBetween(-0.2, 0.1), 30, 100),
    signal: Math.round(station.signal + randomBetween(-4, 4)),
    link: clamp(96 - Math.max(0, station.signal * -1 - 45) * 0.35 + randomBetween(-2, 2), 70, 99)
  };
}

function formatTime(date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function setMetricState(metric, value, limit, poor) {
  const card = document.querySelector(`[data-metric="${metric}"]`);
  const label = elements[`${metric}State`];
  const stateName = value >= poor ? "danger" : value >= limit ? "warning" : "good";
  card.dataset.state = stateName === "good" ? "" : stateName;
  if (label) label.textContent = stateName === "good" ? "Within limit" : stateName === "warning" ? "Watch level" : "Critical level";
}

function forecastTrend() {
  const values = state.series.aqi.slice(-6);
  if (values.length < 4) return "Collecting";
  const early = values.slice(0, 3).reduce((sum, value) => sum + value, 0) / 3;
  const late = values.slice(-3).reduce((sum, value) => sum + value, 0) / 3;
  const delta = late - early;
  if (delta > 18) return "Rising fast";
  if (delta > 6) return "Rising";
  if (delta < -12) return "Improving";
  return "Stable";
}

function pushTrend(packet) {
  state.labels.push(formatTime(packet.time));
  state.series.aqi.push(packet.aqi);
  state.series.pm25.push(Number(packet.pm25.toFixed(1)));
  state.series.co2.push(Math.round(packet.co2 / 10));
  state.series.co.push(Number((packet.co * 10).toFixed(1)));

  if (state.labels.length > 34) {
    state.labels.shift();
    Object.values(state.series).forEach((values) => values.shift());
  }
}

function addHistory(packet) {
  state.history.unshift(packet);
  if (state.history.length > 80) state.history.pop();
}

function renderHero(packet) {
  elements.aqiPanel.style.background = getStatus(packet.aqi).color;
  elements.aqiValue.textContent = packet.aqi;
  elements.aqiStatus.textContent = packet.status;
  elements.stationName.textContent = packet.station;
  elements.primaryPollutant.textContent = packet.primary;
  elements.forecast.textContent = forecastTrend();
  elements.lastUpdate.textContent = formatTime(packet.time);
  elements.packetId.textContent = packet.packetId;
}

function renderMetrics(packet) {
  elements.pm25.textContent = packet.pm25.toFixed(1);
  elements.pm10.textContent = packet.pm10.toFixed(0);
  elements.co2.textContent = Math.round(packet.co2);
  elements.co.textContent = packet.co.toFixed(1);
  elements.temperature.textContent = packet.temperature.toFixed(1);
  elements.humidity.textContent = Math.round(packet.humidity);
  elements.pressure.textContent = Math.round(packet.pressure);
  elements.noise.textContent = Math.round(packet.noise);

  setMetricState("pm25", packet.pm25, thresholds.pm25.moderate, thresholds.pm25.poor);
  setMetricState("pm10", packet.pm10, thresholds.pm10.moderate, thresholds.pm10.poor);
  setMetricState("co2", packet.co2, thresholds.co2.moderate, thresholds.co2.poor);
  setMetricState("co", packet.co, thresholds.co.moderate, thresholds.co.poor);
}

function buildWarnings(packet) {
  const warnings = [];
  if (packet.pm25 >= thresholds.pm25.moderate) warnings.push({ level: packet.pm25 >= thresholds.pm25.poor ? "danger" : "warning", text: `PM2.5 ${packet.pm25.toFixed(1)} ug/m3 at ${packet.station}` });
  if (packet.pm10 >= thresholds.pm10.moderate) warnings.push({ level: packet.pm10 >= thresholds.pm10.poor ? "danger" : "warning", text: `PM10 ${packet.pm10.toFixed(0)} ug/m3 at ${packet.station}` });
  if (packet.co2 >= thresholds.co2.moderate) warnings.push({ level: packet.co2 >= thresholds.co2.poor ? "danger" : "warning", text: `CO2 ${Math.round(packet.co2)} ppm, ventilation required` });
  if (packet.co >= thresholds.co.moderate) warnings.push({ level: packet.co >= thresholds.co.poor ? "danger" : "warning", text: `CO ${packet.co.toFixed(1)} ppm detected` });
  if (packet.aqi > 150) warnings.push({ level: "danger", text: `AQI ${packet.aqi}: ${packet.status}` });
  return warnings;
}

function renderAlerts(packet) {
  const warnings = buildWarnings(packet);
  if (!warnings.length) {
    elements.alertBadge.textContent = "Normal";
    elements.alertBadge.style.background = "var(--good)";
    elements.alerts.innerHTML = "<li>No active alerts.</li>";
    return;
  }

  const worst = warnings.some((warning) => warning.level === "danger") ? "danger" : "warning";
  elements.alertBadge.textContent = worst === "danger" ? "Critical" : "Warning";
  elements.alertBadge.style.background = worst === "danger" ? "var(--poor)" : "var(--moderate)";
  elements.alerts.innerHTML = warnings
    .map((warning) => `<li class="${warning.level}"><strong>${formatTime(packet.time)}</strong><br>${warning.text}</li>`)
    .join("");
}

function renderNodeMap() {
  elements.nodeMap.innerHTML = Object.entries(stations).map(([id, station]) => {
    const latest = state.latestByStation[id];
    const level = latest?.level === "danger" ? "danger" : latest?.level === "warning" ? "warning" : "";
    const aqi = latest ? latest.aqi : "--";
    return `<div class="node ${level}" style="left:${station.x}%;top:${station.y}%">${station.name}<br>AQI ${aqi}</div>`;
  }).join("");
  const online = Object.keys(state.latestByStation).length;
  elements.networkHealth.textContent = `${online || 4} nodes online`;
}

function renderHistory() {
  elements.sampleCount.textContent = `${state.history.length} samples`;
  elements.historyBody.innerHTML = state.history.slice(0, 12).map((packet) => `
    <tr>
      <td>${formatTime(packet.time)}</td>
      <td>${packet.station}</td>
      <td>${packet.aqi}</td>
      <td>${packet.pm25.toFixed(1)}</td>
      <td>${Math.round(packet.co2)}</td>
      <td>${packet.co.toFixed(1)}</td>
      <td>${packet.status}</td>
    </tr>
  `).join("");
}

function renderHealth(packet) {
  const elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
  const minutes = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");
  elements.uptime.textContent = `${minutes}:${seconds}`;
  elements.linkQuality.textContent = `${packet.link.toFixed(0)}%`;
  elements.battery.textContent = `${packet.battery.toFixed(0)}%`;
  elements.signal.textContent = `${packet.signal} dBm`;
  elements.confidence.textContent = `${packet.confidence.toFixed(1)}%`;
}

function drawLine(values, maxValue, color, width, height, padding) {
  if (values.length < 2) return;
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  values.forEach((value, index) => {
    const x = padding + (index / (values.length - 1)) * (width - padding * 2);
    const y = height - padding - (value / maxValue) * (height - padding * 2);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function drawChart() {
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * scale);
  canvas.height = Math.floor(rect.height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const width = rect.width;
  const height = rect.height;
  const padding = 38;
  const allValues = Object.values(state.series).flat();
  const maxValue = Math.max(180, ...allValues);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#d8e1e8";
  ctx.lineWidth = 1;

  for (let i = 0; i <= 5; i += 1) {
    const y = padding + ((height - padding * 2) / 5) * i;
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(width - padding, y);
    ctx.stroke();
  }

  drawLine(state.series.aqi, maxValue, "#0f6b7a", width, height, padding);
  drawLine(state.series.pm25, maxValue, "#b96f00", width, height, padding);
  drawLine(state.series.co2, maxValue, "#496f5d", width, height, padding);
  drawLine(state.series.co, maxValue, "#c2412d", width, height, padding);

  ctx.fillStyle = "#667380";
  ctx.font = "12px Arial";
  ctx.fillText(`0`, 8, height - padding + 4);
  ctx.fillText(`${Math.round(maxValue)}`, 8, padding + 4);
}

function updateConnection() {
  elements.connectionLabel.textContent = state.running ? "Streaming" : "Paused";
  elements.connectionDot.style.background = state.running ? "var(--good)" : "var(--moderate)";
  elements.pauseButton.textContent = state.running ? "Pause" : "Resume";
}

function streamPacket() {
  if (!state.running) return;
  state.tick += 1;
  state.packet += 1;

  Object.keys(stations).forEach((stationId) => {
    state.latestByStation[stationId] = buildPacket(stationId);
  });

  const packet = state.latestByStation[state.selectedStation];
  addHistory(packet);
  pushTrend(packet);
  renderHero(packet);
  renderMetrics(packet);
  renderAlerts(packet);
  renderNodeMap();
  renderHistory();
  renderHealth(packet);
  drawChart();
}

function restartTimer() {
  window.clearInterval(state.timer);
  state.timer = window.setInterval(streamPacket, state.intervalMs);
}

function exportCsv() {
  const header = ["time", "station", "aqi", "status", "pm25", "pm10", "co2", "co", "temperature", "humidity", "pressure", "noise"];
  const rows = state.history.map((packet) => [
    packet.time.toISOString(),
    packet.station,
    packet.aqi,
    packet.status,
    packet.pm25.toFixed(1),
    packet.pm10.toFixed(0),
    Math.round(packet.co2),
    packet.co.toFixed(1),
    packet.temperature.toFixed(1),
    Math.round(packet.humidity),
    Math.round(packet.pressure),
    Math.round(packet.noise)
  ]);
  const csv = [header, ...rows].map((row) => row.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "air-quality-telemetry.csv";
  link.click();
  URL.revokeObjectURL(url);
}

elements.pauseButton.addEventListener("click", () => {
  state.running = !state.running;
  updateConnection();
});

elements.exportButton.addEventListener("click", exportCsv);

elements.stationSelect.addEventListener("change", (event) => {
  state.selectedStation = event.target.value;
  state.labels = [];
  Object.keys(state.series).forEach((key) => {
    state.series[key] = [];
  });
  streamPacket();
});

elements.scenarioSelect.addEventListener("change", (event) => {
  state.scenario = event.target.value;
});

elements.rateSlider.addEventListener("input", (event) => {
  state.intervalMs = Number(event.target.value);
  elements.rateLabel.textContent = `${(state.intervalMs / 1000).toFixed(1)}s`;
  restartTimer();
});

elements.pm25Limit.addEventListener("input", (event) => {
  thresholds.pm25.moderate = Number(event.target.value) || 35;
});

elements.co2Limit.addEventListener("input", (event) => {
  thresholds.co2.moderate = Number(event.target.value) || 1000;
});

streamPacket();
restartTimer();
window.addEventListener("resize", drawChart);
