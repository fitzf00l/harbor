export interface ContainerPreset {
  keywords: string[];
  displayName?: string;
  category: 'Media' | 'Arr Suite' | 'Downloads' | 'Smart Home' | 'Network & Core' | 'Cloud & Storage' | 'Monitoring & Mgmt' | 'Tools & Utilities';
  defaultPort: number;
  webPath?: string;
  hideWebUi?: boolean;
  iconSlug: string;
  accentColor: string;
  description: string;
}

export const CONTAINER_PRESETS: ContainerPreset[] = [
  // --- MEDIA ---
  {
    keywords: ['plex', 'pms-docker'],
    displayName: 'Plex Media Server',
    category: 'Media',
    defaultPort: 32400,
    webPath: '/web',
    iconSlug: 'plex',
    accentColor: '#e5a00d',
    description: 'Personal media streaming server for movies, shows & music',
  },
  {
    keywords: ['jellyfin'],
    displayName: 'Jellyfin',
    category: 'Media',
    defaultPort: 8096,
    iconSlug: 'jellyfin',
    accentColor: '#a855f7',
    description: 'The Free Software Media System',
  },
  {
    keywords: ['emby'],
    displayName: 'Emby Server',
    category: 'Media',
    defaultPort: 8096,
    iconSlug: 'emby',
    accentColor: '#52b54b',
    description: 'Personal media server and streaming client',
  },
  {
    keywords: ['audiobookshelf'],
    displayName: 'Audiobookshelf',
    category: 'Media',
    defaultPort: 13378,
    iconSlug: 'audiobookshelf',
    accentColor: '#d97706',
    description: 'Self-hosted audiobook and podcast server',
  },
  {
    keywords: ['calibre-web-automated'],
    displayName: 'Calibre-Web Automated',
    category: 'Media',
    defaultPort: 8083,
    iconSlug: 'calibre-web',
    accentColor: '#f59e0b',
    description: 'Automated Calibre-Web library with ingest and conversion',
  },
  {
    keywords: ['calibre-web'],
    displayName: 'Calibre-Web',
    category: 'Media',
    defaultPort: 8083,
    iconSlug: 'calibre-web',
    accentColor: '#ef4444',
    description: 'Clean web interface for browsing and reading e-books',
  },
  {
    keywords: ['calibre'],
    displayName: 'Calibre',
    category: 'Media',
    defaultPort: 8080,
    iconSlug: 'calibre-web',
    accentColor: '#fbbf24',
    description: 'Ebook library manager',
  },
  {
    keywords: ['kavita'],
    displayName: 'Kavita',
    category: 'Media',
    defaultPort: 5000,
    iconSlug: 'kavita',
    accentColor: '#6366f1',
    description: 'Digital library for manga, comics, and books',
  },
  {
    keywords: ['bookorbit', 'bindery', 'grimmory'],
    category: 'Media',
    defaultPort: 80,
    iconSlug: 'audiobookshelf',
    accentColor: '#d97706',
    description: 'Book library',
  },
  {
    keywords: ['auto-m4b'],
    category: 'Media',
    defaultPort: 80,
    iconSlug: 'audiobookshelf',
    accentColor: '#d97706',
    description: 'Audiobook chapter and m4b conversion',
  },
  {
    keywords: ['navidrome'],
    displayName: 'Navidrome',
    category: 'Media',
    defaultPort: 4533,
    iconSlug: 'navidrome',
    accentColor: '#0284c7',
    description: 'Modern lightweight personal music streaming server',
  },
  {
    keywords: ['tautulli', 'plexpy'],
    displayName: 'Tautulli',
    category: 'Media',
    defaultPort: 8181,
    iconSlug: 'tautulli',
    accentColor: '#e5a00d',
    description: 'Monitoring and tracking tool for Plex Media Server',
  },

  // --- THE ARR SUITE & REQUESTS ---
  {
    keywords: ['sonarr'],
    displayName: 'Sonarr',
    category: 'Arr Suite',
    defaultPort: 8989,
    iconSlug: 'sonarr',
    accentColor: '#06b6d4',
    description: 'Smart TV series collection manager and automated downloader',
  },
  {
    keywords: ['radarr'],
    displayName: 'Radarr',
    category: 'Arr Suite',
    defaultPort: 7878,
    iconSlug: 'radarr',
    accentColor: '#f59e0b',
    description: 'Movie collection manager for BitTorrent and Usenet',
  },
  {
    keywords: ['prowlarr'],
    displayName: 'Prowlarr',
    category: 'Arr Suite',
    defaultPort: 9696,
    iconSlug: 'prowlarr',
    accentColor: '#ea580c',
    description: 'Indexer manager for Usenet and BitTorrent indexers',
  },
  {
    keywords: ['lidarr'],
    displayName: 'Lidarr',
    category: 'Arr Suite',
    defaultPort: 8686,
    iconSlug: 'lidarr',
    accentColor: '#10b981',
    description: 'Music collection manager for BitTorrent and Usenet',
  },
  {
    keywords: ['readarr'],
    displayName: 'Readarr',
    category: 'Arr Suite',
    defaultPort: 8787,
    iconSlug: 'readarr',
    accentColor: '#ef4444',
    description: 'Book and eBook collection manager',
  },
  {
    keywords: ['bazarr'],
    displayName: 'Bazarr',
    category: 'Arr Suite',
    defaultPort: 6767,
    iconSlug: 'bazarr',
    accentColor: '#8b5cf6',
    description: 'Companion app to Sonarr and Radarr for subtitles',
  },
  {
    keywords: ['overseerr'],
    displayName: 'Overseerr',
    category: 'Arr Suite',
    defaultPort: 5055,
    iconSlug: 'overseerr',
    accentColor: '#ec4899',
    description: 'Request management and media discovery tool for Plex',
  },
  {
    keywords: ['jellyseerr'],
    displayName: 'Jellyseerr',
    category: 'Arr Suite',
    defaultPort: 5055,
    iconSlug: 'jellyseerr',
    accentColor: '#8b5cf6',
    description: 'Request management tool for Jellyfin and Emby',
  },
  {
    keywords: ['seerr', 'questarr', 'requestrr', 'boxarr', 'spokarr', 'dispatcharr', 'issuarr', 'chaptarr', 'kapowarr'],
    category: 'Arr Suite',
    defaultPort: 80,
    iconSlug: 'overseerr',
    accentColor: '#ec4899',
    description: 'Request and library automation',
  },

  // --- DOWNLOADERS ---
  {
    keywords: ['qbittorrent', 'qbit'],
    displayName: 'qBittorrent',
    category: 'Downloads',
    defaultPort: 8080,
    iconSlug: 'qbittorrent',
    accentColor: '#2563eb',
    description: 'Fast, open-source BitTorrent client with WebUI',
  },
  {
    keywords: ['sabnzbd'],
    displayName: 'SABnzbd',
    category: 'Downloads',
    defaultPort: 8080,
    iconSlug: 'sabnzbd',
    accentColor: '#facc15',
    description: 'Usenet binary newsreader with automated extraction',
  },
  {
    keywords: ['transmission'],
    displayName: 'Transmission',
    category: 'Downloads',
    defaultPort: 9091,
    webPath: '/transmission/web/',
    iconSlug: 'transmission',
    accentColor: '#dc2626',
    description: 'Fast, easy, and free BitTorrent client',
  },
  {
    keywords: ['deluge'],
    displayName: 'Deluge',
    category: 'Downloads',
    defaultPort: 8112,
    iconSlug: 'deluge',
    accentColor: '#3b82f6',
    description: 'Lightweight, BitTorrent client',
  },
  {
    keywords: ['nzbget'],
    displayName: 'NZBGet',
    category: 'Downloads',
    defaultPort: 6789,
    iconSlug: 'nzbget',
    accentColor: '#16a34a',
    description: 'High-performance Usenet downloader in C++',
  },
  {
    keywords: ['jdownloader', 'jdownloader2'],
    displayName: 'JDownloader 2',
    category: 'Downloads',
    defaultPort: 5800,
    iconSlug: 'jdownloader',
    accentColor: '#38bdf8',
    description: 'Automated download management tool',
  },

  // --- SMART HOME & AUTOMATION ---
  {
    keywords: ['homeassistant', 'home-assistant'],
    displayName: 'Home Assistant',
    category: 'Smart Home',
    defaultPort: 8123,
    iconSlug: 'home-assistant',
    accentColor: '#0284c7',
    description: 'Open source home automation hub and dashboard',
  },
  {
    keywords: ['zigbee2mqtt'],
    displayName: 'Zigbee2MQTT',
    category: 'Smart Home',
    defaultPort: 8080,
    iconSlug: 'zigbee2mqtt',
    accentColor: '#eab308',
    description: 'Bridge Zigbee devices to MQTT without proprietary gateways',
  },
  {
    keywords: ['nodered', 'node-red'],
    displayName: 'Node-RED',
    category: 'Smart Home',
    defaultPort: 1880,
    iconSlug: 'node-red',
    accentColor: '#b91c1c',
    description: 'Low-code flow-based programming for event-driven IoT',
  },
  {
    keywords: ['scrypted'],
    displayName: 'Scrypted',
    category: 'Smart Home',
    defaultPort: 10443,
    iconSlug: 'scrypted',
    accentColor: '#6366f1',
    description: 'High performance video integration platform for smart cameras',
  },
  {
    keywords: ['frigate'],
    displayName: 'Frigate NVR',
    category: 'Smart Home',
    defaultPort: 5000,
    iconSlug: 'frigate',
    accentColor: '#14b8a6',
    description: 'NVR with real-time AI object detection powered by Coral',
  },

  // --- NETWORK & CORE ---
  {
    keywords: ['pihole', 'pi-hole'],
    displayName: 'Pi-hole',
    category: 'Network & Core',
    defaultPort: 80,
    webPath: '/admin',
    iconSlug: 'pi-hole',
    accentColor: '#dc2626',
    description: 'Network-wide ad and tracker blocking DNS sinkhole',
  },
  {
    keywords: ['adguard', 'adguardhome'],
    displayName: 'AdGuard Home',
    category: 'Network & Core',
    defaultPort: 3000,
    iconSlug: 'adguard-home',
    accentColor: '#16a34a',
    description: 'Network-wide software for blocking ads & tracking',
  },
  {
    keywords: ['nginxproxymanager', 'nginx-proxy-manager', 'npm'],
    displayName: 'Nginx Proxy Manager',
    category: 'Network & Core',
    defaultPort: 81,
    iconSlug: 'nginx-proxy-manager',
    accentColor: '#f97316',
    description: 'Expose your services easily with automated SSL via Let\'s Encrypt',
  },
  {
    keywords: ['tailscale'],
    displayName: 'Tailscale',
    category: 'Network & Core',
    defaultPort: 0,
    iconSlug: 'tailscale',
    accentColor: '#ffffff',
    description: 'Zero-config VPN that creates secure mesh network',
  },
  {
    keywords: ['wireguard'],
    displayName: 'WireGuard',
    category: 'Network & Core',
    defaultPort: 51820,
    iconSlug: 'wireguard',
    accentColor: '#b91c1c',
    description: 'Fast, modern, and secure VPN tunnel',
  },
  {
    keywords: ['cloudflared', 'cloudflare-tunnel'],
    displayName: 'Cloudflare Tunnel',
    category: 'Network & Core',
    defaultPort: 0,
    iconSlug: 'cloudflare',
    accentColor: '#f97316',
    description: 'Connect your resources directly to Cloudflare without open ports',
  },

  // --- CLOUD & STORAGE ---
  {
    keywords: ['nextcloud'],
    displayName: 'Nextcloud',
    category: 'Cloud & Storage',
    defaultPort: 80,
    iconSlug: 'nextcloud',
    accentColor: '#0284c7',
    description: 'Self-hosted productivity platform, file storage & collaboration',
  },
  {
    keywords: ['vaultwarden', 'bitwarden'],
    displayName: 'Vaultwarden',
    category: 'Cloud & Storage',
    defaultPort: 80,
    iconSlug: 'vaultwarden',
    accentColor: '#2563eb',
    description: 'Lightweight Rust implementation of Bitwarden password manager',
  },
  {
    keywords: ['immich'],
    displayName: 'Immich',
    category: 'Cloud & Storage',
    defaultPort: 2283,
    iconSlug: 'immich',
    accentColor: '#6366f1',
    description: 'High performance self-hosted photo and video backup solution',
  },
  {
    keywords: ['paperless-ngx', 'paperless'],
    displayName: 'Paperless-ngx',
    category: 'Cloud & Storage',
    defaultPort: 8000,
    iconSlug: 'paperless-ngx',
    accentColor: '#059669',
    description: 'Document management system that indexes and OCRs physical papers',
  },
  {
    keywords: ['syncthing'],
    displayName: 'Syncthing',
    category: 'Cloud & Storage',
    defaultPort: 8384,
    iconSlug: 'syncthing',
    accentColor: '#0284c7',
    description: 'Continuous file synchronization across multiple devices',
  },

  // --- MONITORING & MGMT ---
  {
    keywords: ['uptime-kuma', 'uptimekuma'],
    displayName: 'Uptime Kuma',
    category: 'Monitoring & Mgmt',
    defaultPort: 3001,
    iconSlug: 'uptime-kuma',
    accentColor: '#10b981',
    description: 'Self-hosted monitoring tool for HTTP, TCP, Ping, DNS & Docker',
  },
  {
    keywords: ['portainer', 'portainer-ce'],
    displayName: 'Portainer',
    category: 'Monitoring & Mgmt',
    defaultPort: 9000,
    iconSlug: 'portainer',
    accentColor: '#0ea5e9',
    description: 'Container management platform with intuitive graphical UI',
  },
  {
    keywords: ['dozzle'],
    displayName: 'Dozzle',
    category: 'Monitoring & Mgmt',
    defaultPort: 8080,
    iconSlug: 'dozzle',
    accentColor: '#14b8a6',
    description: 'Real-time Docker container log viewer',
  },
  {
    keywords: ['glances'],
    displayName: 'Glances',
    category: 'Monitoring & Mgmt',
    defaultPort: 61208,
    iconSlug: 'glances',
    accentColor: '#8b5cf6',
    description: 'Cross-platform system monitoring tool',
  },
  {
    keywords: ['grafana'],
    displayName: 'Grafana',
    category: 'Monitoring & Mgmt',
    defaultPort: 3000,
    iconSlug: 'grafana',
    accentColor: '#f97316',
    description: 'Operational dashboards and metric visualization platform',
  },
  {
    keywords: ['netdata'],
    displayName: 'Netdata',
    category: 'Monitoring & Mgmt',
    defaultPort: 19999,
    iconSlug: 'netdata',
    accentColor: '#10b981',
    description: 'Real-time performance monitoring and observability',
  },
  {
    keywords: ['bookorbit-db', 'grimmory-db', 'mariadb', 'postgres', 'pgvector'],
    category: 'Tools & Utilities',
    defaultPort: 5432,
    hideWebUi: true,
    iconSlug: 'postgres',
    accentColor: '#64748b',
    description: 'Database for another container',
  },
  {
    keywords: ['homepage', 'dashy', 'homarr', 'dashdot', 'watchtower'],
    category: 'Monitoring & Mgmt',
    defaultPort: 80,
    iconSlug: 'homepage',
    accentColor: '#38bdf8',
    description: 'Dashboard or maintenance service',
  },
];

export const CATEGORY_ORDER = [
  'Media',
  'Arr Suite',
  'Downloads',
  'Smart Home',
  'Network & Core',
  'Cloud & Storage',
  'Monitoring & Mgmt',
  'Tools & Utilities',
];

export function compareCategories(a: string, b: string): number {
  const ia = CATEGORY_ORDER.indexOf(a);
  const ib = CATEGORY_ORDER.indexOf(b);
  const ra = ia === -1 ? CATEGORY_ORDER.length : ia;
  const rb = ib === -1 ? CATEGORY_ORDER.length : ib;
  if (ra !== rb) return ra - rb;
  return a.localeCompare(b);
}

export function findPreset(name: string, image: string): ContainerPreset | undefined {
  const cleanName = name.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const cleanImage = image.toLowerCase();
  let best: { preset: ContainerPreset; length: number } | undefined;

  for (const preset of CONTAINER_PRESETS) {
    for (const keyword of preset.keywords) {
      const key = keyword.toLowerCase();
      if ((cleanName.includes(key) || cleanImage.includes(key)) && (!best || key.length > best.length)) {
        best = { preset, length: key.length };
      }
    }
  }

  return best?.preset;
}

export function getIconUrl(iconSlug: string): string {
  // Use Walkxcode dashboard-icons CDN (standard in homelab / unraid community)
  return `https://cdn.jsdelivr.net/gh/walkxcode/dashboard-icons/png/${iconSlug}.png`;
}
