# Advanced IoT-Based Air Quality & Pollution Monitoring Dashboard

This is an advanced real-time virtual IoT dashboard for monitoring air quality telemetry from simulated ESP32 stations. It is designed so the project can run without hardware, while still matching the structure of a real industry IoT monitoring system.

## Run

Open `index.html` directly in a browser, or run a local server:

Windows PowerShell:

```powershell
.\run.ps1
```

Manual command:

```bash
python -m http.server 8080
```

Then visit:

```text
http://localhost:8080
```

## Features

- Multi-station real-time telemetry simulation
- PM2.5, PM10, CO2, CO, temperature, humidity, pressure, and noise readings
- AQI-style scoring, primary pollutant detection, and trend forecast
- Configurable PM2.5 and CO2 alert limits
- Station map, device health, packet IDs, battery, signal, and link quality
- Rolling live chart and recent packet table
- CSV export for reports and GitHub screenshots
- Pause/resume streaming and adjustable update rate

## Hardware Extension

For a real implementation, replace `buildPacket()` in `app.js` with live data from MQTT, Firebase, ThingSpeak, Blynk, or a REST API. An ESP32 can publish sensor readings from modules such as PMS5003, SDS011, MQ-7, MQ-135, MH-Z19B, DHT22, or BME280.
