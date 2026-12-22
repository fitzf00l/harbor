# Harbor

A cyberpunk glassmorphic homelab status dashboard and instant launcher for all your **Unraid Docker containers**.

**Live demo:** [https://fitzf00l.github.io/harbor/](https://fitzf00l.github.io/harbor/)

The demo uses sample containers, calendars, and requests. Layout edits stay in the visitor's browser.

---

## ✨ Features

- **⚡ Real-Time Docker Discovery**: Connects directly to Unraid's Docker daemon (`/var/run/docker.sock` or TCP socket) to auto-discover running and stopped containers without any manual typing.
- **🎨 Glassmorphic Cyberpunk Aesthetic**: Modern dark mode with glowing accents, animated status indicators, and clean typography.
- **🚀 1-Click WebUI Launcher**: Automatically maps container ports to direct WebUI links (e.g., `http://192.168.0.180:32400/web` for Plex).
- **🟢 Live Health & Status**:
  - 🟢 **Running** with glowing neon pulse ring and uptime.
  - 🔴 **Exited / Stopped** with stopped duration.
  - 🟡 **Starting / Restarting / Healthcheck** status.
- **📊 Real-Time Metrics HUD**:
  - Live CPU percentage bars (color thresholds for normal, warning, high).
  - Memory consumption (MB / GB) and limits.
  - Aggregated server totals for containers, active RAM, and CPU load.
- **🔍 Instant Search & Category Filters**:
  - Keyboard shortcut: Press `/` anywhere to focus search.
  - Categorization: *Media*, *Arr Suite*, *Downloads*, *Smart Home*, *Network & Core*, *Cloud & Storage*, *Monitoring & Mgmt*, *Tools*.
- **🖥️ Dual View Modes**:
  - **Grid Cards**: Rich visual cards with quick actions and stats.
  - **Compact Table**: High-density view for homelabs with 30+ containers.
- **📋 Live Container Logs**: Built-in dark hacker terminal to view real-time stdout/stderr logs with tail filtering.
- **🛠️ Built-in Presets (50+ Services)**:
  - Plex, Jellyfin, Emby, Audiobookshelf, Calibre-Web, Navidrome.
  - Sonarr, Radarr, Prowlarr, Lidarr, Readarr, Bazarr, Overseerr.
  - qBittorrent, SABnzbd, Transmission, Deluge, NZBGet.
  - Home Assistant, Zigbee2MQTT, Node-RED, Scrypted, Frigate.
  - Pi-hole, AdGuard Home, Tailscale, WireGuard, Nginx Proxy Manager.
  - Immich, Nextcloud, Vaultwarden, Paperless-ngx, Syncthing.
  - Portainer, Uptime Kuma, Glances, Netdata, Grafana, Dozzle.

---

## 📦 How to Deploy on Unraid

The image is not on Docker Hub. Clone this repo on the server, then build it there.

```bash
cd /mnt/user/appdata
git clone https://github.com/fitzf00l/harbor.git
cd harbor
docker build -t unraid-container-dashboard .

docker run -d \
  --name=unraid-container-dashboard \
  --label net.unraid.docker.webui='http://[IP]:[PORT:3000]/' \
  --label net.unraid.docker.icon='https://raw.githubusercontent.com/fitzf00l/harbor/main/public/harbor.png' \
  -p 8473:3000 \
  -v /var/run/docker.sock:/var/run/docker.sock:ro \
  -v /var/lib/docker/unraid/images:/unraid-icons:ro \
  -v /mnt/user/appdata/harbor:/config \
  -e UNRAID_HOST=192.168.0.180 \
  --restart unless-stopped \
  unraid-container-dashboard
```

Then open `http://192.168.0.180:8473`.

The editable layout backup is `/mnt/user/appdata/harbor/harbor.yml`. Set `customized: true` after you edit it, then refresh Harbor.

---

### Method 2: Docker Compose (Using Unraid Compose Manager)

Create a `docker-compose.yml`:

```yaml
version: '3.8'

services:
  unraid-dashboard:
    build: .
    container_name: unraid-container-dashboard
    restart: unless-stopped
    ports:
      - "8473:3000"
    volumes:
      # Mount Unraid's Docker socket read-only for secure status monitoring
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - /var/lib/docker/unraid/images:/unraid-icons:ro
      - /mnt/user/appdata/harbor:/config
    environment:
      - UNRAID_HOST=192.168.0.180
      - NODE_ENV=production
    labels:
      - net.unraid.docker.webui=http://[IP]:[PORT:3000]/
```

Then run `docker compose up -d`.

---

### Method 3: Unraid XML Template

Copy `unraid-template.xml` into your Unraid flash drive under:
`/boot/config/plugins/dockerMan/templates-user/my-unraid-container-dashboard.xml`

Then go to the **Docker** tab in Unraid and click **Add Container** to install it via the native Unraid GUI.

---

## 💻 Running Locally (Development / Testing)

```bash
cd unraid-dashboard
npm install
npm run dev
```

Open `http://localhost:3000`.

- When running without a local Docker socket, the dashboard **automatically activates Demo Mode** with realistic simulated Unraid containers.
- To connect to your remote Unraid server over TCP, either click the **Settings** gear icon in the UI or set:
  ```bash
  $env:DOCKER_HOST="tcp://192.168.0.180:2375"
  ```
