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

## Install on Unraid

Harbor is not in Community Applications yet. The public image is `ghcr.io/fitzf00l/harbor:latest`. Replace `YOUR_UNRAID_IP` with this server's address.

### Docker

```bash
docker run -d \
  --name=Harbor \
  --restart unless-stopped \
  --label net.unraid.docker.webui='http://[IP]:[PORT:3000]/' \
  --label net.unraid.docker.icon='https://raw.githubusercontent.com/fitzf00l/harbor/main/public/harbor.png' \
  -p 8473:3000 \
  -v /var/run/docker.sock:/var/run/docker.sock:ro \
  -v /var/lib/docker/unraid/images:/unraid-icons:ro \
  -v /mnt/user/appdata/harbor:/config \
  -e UNRAID_HOST=YOUR_UNRAID_IP \
  ghcr.io/fitzf00l/harbor:latest
```

Then open `http://YOUR_UNRAID_IP:8473`.

Calendar and request widgets need one more read-only mount for each app, pointed at the folder that contains `config.xml` or Seerr `settings.json`:

- Sonarr: `/integrations/sonarr`
- Radarr: `/integrations/radarr`
- Chaptarr: `/integrations/chaptarr`
- Seerr: `/integrations/seerr`

The layout backup is `/mnt/user/appdata/harbor/harbor.yml`. Login stays off unless **Require login** is turned on in Settings. Spokarr uses `/mnt/user/appdata/harbor/spokarr.session`.

### Docker Compose

Copy `docker-compose.yml`, set `UNRAID_HOST` to this server's IP, then run `docker compose up -d`.

### Unraid template

The Community Applications template is `templates/harbor.xml`. Until Harbor is listed in Apps, add it by hand:

1. Copy `templates/harbor.xml` to `/boot/config/plugins/dockerMan/templates-user/my-Harbor.xml`.
2. Open the Docker tab, click **Add Container**, and choose the Harbor template.
3. Enter this server's IP address, then apply.

To build the image yourself instead of pulling it:

```bash
git clone https://github.com/fitzf00l/harbor.git
cd harbor
docker build -t ghcr.io/fitzf00l/harbor:latest .
```

---

## 💻 Running Locally (Development / Testing)

```bash
cd harbor
npm install
npm run dev
```

Open `http://localhost:3000`.

- In development, Harbor shows sample containers when it cannot reach a Docker socket.
- The production container shows an error instead of sample containers if Docker is unavailable.
- Login is optional and off by default.
