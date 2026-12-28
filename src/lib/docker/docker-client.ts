import http from 'http';
import os from 'os';
import { ContainerItem, ContainerPort, ContainerState, ContainerHealth, ContainerStats } from '@/types/container';
import { findPreset, getIconUrl } from './presets';
import { resolveIconUrl } from './icons';
import { decodeDockerLogs } from './container-logs';

interface RawDockerPort {
  IP?: string;
  PrivatePort: number;
  PublicPort?: number;
  Type: string;
}

interface RawDockerContainer {
  Id: string;
  Names: string[];
  Image: string;
  Created: number;
  State: string;
  Status: string;
  Ports: RawDockerPort[];
  Labels?: Record<string, string>;
  HostConfig?: { NetworkMode?: string };
}

const NON_WEB_PORTS = new Set([5432, 5433, 3306, 3307, 3308, 27017, 6379, 11211, 9042]);

function publishedHostPort(ports: ContainerPort[], containerPort: number, hostNetwork: boolean): number | undefined {
  if (hostNetwork) return containerPort;
  const mapped = ports.find((port) => port.privatePort === containerPort && port.publicPort && port.type === 'tcp');
  return mapped?.publicPort;
}

function launcherUrl(webUrl: string): string {
  try {
    const url = new URL(webUrl);
    if (/\/system\/status\/?$/i.test(url.pathname)) {
      url.pathname = '/';
      url.search = '';
      url.hash = '';
    }
    return url.toString();
  } catch {
    return webUrl.replace(/\/system\/status\/?$/i, '/');
  }
}

function resolveWebTarget(
  unraidHost: string,
  ports: ContainerPort[],
  labels: Record<string, string> | undefined,
  hostNetwork: boolean,
  presetPort: number | undefined,
  webPath: string,
  hideWebUi: boolean,
): { webUrl: string; primaryPort?: number } {
  if (hideWebUi || (presetPort !== undefined && NON_WEB_PORTS.has(presetPort))) {
    const hostPort = presetPort ? publishedHostPort(ports, presetPort, hostNetwork) : undefined;
    return { webUrl: '', primaryPort: hostPort };
  }

  const label = labels?.['net.unraid.docker.webui']?.trim();
  if (label) {
    let unresolved = false;
    let labelPort: number | undefined;
    const webUrl = label
      .replaceAll('[IP]', unraidHost)
      .replace(/\[PORT:(\d+)\]/gi, (_match, rawPort: string) => {
        const hostPort = publishedHostPort(ports, parseInt(rawPort, 10), hostNetwork);
        if (!hostPort) {
          unresolved = true;
          return '';
        }
        if (labelPort === undefined) labelPort = hostPort;
        return String(hostPort);
      });
    if (!unresolved && /^https?:\/\//i.test(webUrl) && !webUrl.includes('[PORT:')) {
      return { webUrl: launcherUrl(webUrl), primaryPort: labelPort };
    }
  }

  const published = ports.filter((port) => port.publicPort && port.type === 'tcp');
  let hostPort: number | undefined;
  if (presetPort) {
    hostPort = publishedHostPort(ports, presetPort, hostNetwork);
    if (!hostPort && !hostNetwork) {
      hostPort = published.find((port) => port.publicPort === presetPort)?.publicPort;
    }
  }
  if (!hostPort && published.length > 0) {
    const webPort = published.find((port) => !NON_WEB_PORTS.has(port.privatePort));
    hostPort = webPort?.publicPort;
  }
  if (!hostPort) return { webUrl: '' };
  return {
    webUrl: launcherUrl(`http://${unraidHost}:${hostPort}${webPath}`),
    primaryPort: hostPort,
  };
}

export class DockerClient {
  private socketPath: string | null = null;
  private httpHost: string | null = null;
  private httpPort: number = 2375;
  private hostCpus = 0;
  private lastCpu = new Map<string, { total: number; system: number }>();

  constructor() {
    const envDockerHost = process.env.DOCKER_HOST;
    if (envDockerHost) {
      if (envDockerHost.startsWith('unix://')) {
        this.socketPath = envDockerHost.replace('unix://', '');
      } else if (envDockerHost.startsWith('tcp://') || envDockerHost.startsWith('http://')) {
        const urlStr = envDockerHost.replace('tcp://', 'http://');
        try {
          const parsed = new URL(urlStr);
          this.httpHost = parsed.hostname;
          this.httpPort = parsed.port ? parseInt(parsed.port, 10) : 2375;
        } catch {
          this.socketPath = '/var/run/docker.sock';
        }
      } else {
        this.socketPath = envDockerHost;
      }
    } else {
      // Default to standard Linux/Unraid docker socket
      if (process.platform === 'win32') {
        this.socketPath = '//./pipe/docker_engine';
      } else {
        this.socketPath = '/var/run/docker.sock';
      }
    }
  }

  private request<T>(path: string, method: string = 'GET', timeoutMs: number = 4000): Promise<T> {
    return new Promise((resolve, reject) => {
      const options: http.RequestOptions = {
        method,
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'Unraid-Status-Dashboard/1.0',
        },
      };

      if (this.httpHost) {
        options.host = this.httpHost;
        options.port = this.httpPort;
        options.path = path;
      } else if (this.socketPath) {
        options.socketPath = this.socketPath;
        options.path = path;
      } else {
        return reject(new Error('No Docker connection configuration available'));
      }

      const req = http.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            try {
              if (!data) {
                resolve({} as T);
              } else {
                resolve(JSON.parse(data) as T);
              }
            } catch {
              resolve(data as unknown as T);
            }
          } else {
            reject(new Error(`Docker API returned status ${res.statusCode}: ${data}`));
          }
        });
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error(`Docker request timed out after ${timeoutMs}ms`));
      });

      req.on('error', (err) => {
        reject(err);
      });

      req.end();
    });
  }

  private requestBuffer(path: string, method: string = 'GET', timeoutMs: number = 4000): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const options: http.RequestOptions = {
        method,
        timeout: timeoutMs,
        headers: {
          'User-Agent': 'Unraid-Status-Dashboard/1.0',
        },
      };

      if (this.httpHost) {
        options.host = this.httpHost;
        options.port = this.httpPort;
        options.path = path;
      } else if (this.socketPath) {
        options.socketPath = this.socketPath;
        options.path = path;
      } else {
        return reject(new Error('No Docker connection configuration available'));
      }

      const req = http.request(options, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        res.on('end', () => {
          const data = Buffer.concat(chunks);
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
            resolve(data);
          } else {
            reject(new Error(`Docker API returned status ${res.statusCode}: ${data.toString('utf8')}`));
          }
        });
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error(`Docker request timed out after ${timeoutMs}ms`));
      });

      req.on('error', (err) => {
        reject(err);
      });

      req.end();
    });
  }

  public async getHostCpus(): Promise<number> {
    if (this.hostCpus > 0) return this.hostCpus;
    try {
      const info = await this.request<{ NCPU?: number }>('/info', 'GET', 2500);
      this.hostCpus = info.NCPU && info.NCPU > 0 ? info.NCPU : os.cpus().length || 1;
    } catch {
      this.hostCpus = os.cpus().length || 1;
    }
    return this.hostCpus;
  }

  public async ping(): Promise<{ connected: boolean; version?: string; source: 'socket' | 'tcp' | 'none' }> {
    try {
      const info = await this.request<{ Version?: string }>('/version', 'GET', 2500);
      return {
        connected: true,
        version: info.Version || 'Docker Engine',
        source: this.httpHost ? 'tcp' : 'socket',
      };
    } catch {
      return {
        connected: false,
        source: 'none',
      };
    }
  }

  private async configuredPorts(containerId: string, fallback: ContainerPort[]): Promise<ContainerPort[]> {
    try {
      const inspect = await this.request<{
        HostConfig?: { PortBindings?: Record<string, Array<{ HostIp?: string; HostPort?: string }> | null> };
      }>(`/containers/${containerId}/json`, 'GET', 2500);
      const bindings = inspect.HostConfig?.PortBindings;
      if (!bindings) return fallback;

      const ports: ContainerPort[] = [];
      for (const [key, hosts] of Object.entries(bindings)) {
        const slash = key.lastIndexOf('/');
        const privatePort = parseInt(slash >= 0 ? key.slice(0, slash) : key, 10);
        const type = ((slash >= 0 ? key.slice(slash + 1) : 'tcp') || 'tcp').toLowerCase() as 'tcp' | 'udp';
        if (!Number.isFinite(privatePort)) continue;
        if (!hosts || hosts.length === 0) {
          ports.push({ privatePort, type });
          continue;
        }
        for (const host of hosts) {
          const publicPort = host.HostPort ? parseInt(host.HostPort, 10) : undefined;
          ports.push({
            privatePort,
            publicPort: publicPort && Number.isFinite(publicPort) ? publicPort : undefined,
            type,
            ip: host.HostIp,
          });
        }
      }
      return ports.some((port) => port.publicPort) ? ports : fallback;
    } catch {
      return fallback;
    }
  }

  public async getIconHints(name: string, unraidHost: string): Promise<{ webUrl: string; imageSource?: string } | null> {
    if (!name || name.includes('..') || /[\\/]/.test(name)) return null;
    try {
      const inspect = await this.request<{
        Name?: string;
        Image?: string;
        Config?: { Image?: string; Labels?: Record<string, string> };
        HostConfig?: {
          NetworkMode?: string;
          PortBindings?: Record<string, Array<{ HostIp?: string; HostPort?: string }> | null>;
        };
        NetworkSettings?: {
          Ports?: Record<string, Array<{ HostIp?: string; HostPort?: string }> | null> | null;
        };
      }>(`/containers/${encodeURIComponent(name)}/json`, 'GET', 2500);

      const labels = inspect.Config?.Labels;
      const image = inspect.Config?.Image || inspect.Image || '';
      const rawName = (inspect.Name || name).replace(/^\//, '');
      const preset = findPreset(rawName, image);
      const hostNetwork = (inspect.HostConfig?.NetworkMode || '').toLowerCase() === 'host';
      const bindings = inspect.NetworkSettings?.Ports && Object.values(inspect.NetworkSettings.Ports).some((hosts) => hosts && hosts.length > 0)
        ? inspect.NetworkSettings.Ports
        : inspect.HostConfig?.PortBindings;
      const ports: ContainerPort[] = [];
      if (bindings) {
        for (const [key, hosts] of Object.entries(bindings)) {
          const slash = key.lastIndexOf('/');
          const privatePort = parseInt(slash >= 0 ? key.slice(0, slash) : key, 10);
          const type = ((slash >= 0 ? key.slice(slash + 1) : 'tcp') || 'tcp').toLowerCase() as 'tcp' | 'udp';
          if (!Number.isFinite(privatePort)) continue;
          if (!hosts || hosts.length === 0) {
            ports.push({ privatePort, type });
            continue;
          }
          for (const host of hosts) {
            const publicPort = host.HostPort ? parseInt(host.HostPort, 10) : undefined;
            ports.push({
              privatePort,
              publicPort: publicPort && Number.isFinite(publicPort) ? publicPort : undefined,
              type,
              ip: host.HostIp,
            });
          }
        }
      }

      const resolved = resolveWebTarget(
        unraidHost,
        ports,
        labels,
        hostNetwork,
        preset?.defaultPort,
        preset?.webPath || '',
        Boolean(preset?.hideWebUi),
      );
      return {
        webUrl: resolved.webUrl,
        imageSource: labels?.['org.opencontainers.image.source'] || labels?.['org.opencontainers.image.url'],
      };
    } catch {
      return null;
    }
  }

  public async listContainers(unraidHost: string = '192.168.0.180'): Promise<ContainerItem[]> {
    const rawContainers = await this.request<RawDockerContainer[]>('/containers/json?all=1');
    const selfId = os.hostname().toLowerCase();

    const containers = await Promise.all(rawContainers.filter((raw) => !isThisDashboard(raw, selfId)).map(async (raw) => {
      // Docker container names start with /
      const rawName = raw.Names && raw.Names.length > 0 ? raw.Names[0].replace(/^\//, '') : raw.Id.substring(0, 12);
      const image = raw.Image || '';

      const preset = findPreset(rawName, image);

      // Parse ports. Stopped containers report no live mappings, so fall back
      // to the host ports configured on the container.
      let ports: ContainerPort[] = (raw.Ports || []).map((p) => ({
        privatePort: p.PrivatePort,
        publicPort: p.PublicPort,
        type: (p.Type || 'tcp').toLowerCase() as 'tcp' | 'udp',
        ip: p.IP,
      }));
      const hostNetwork = (raw.HostConfig?.NetworkMode || '').toLowerCase() === 'host';
      if (!hostNetwork && !ports.some((port) => port.publicPort)) {
        ports = await this.configuredPorts(raw.Id, ports);
      }

      // Use the published host port. Preset defaults are container ports, and
      // port 80 disappears from the browser address, so a guessed :80 link is wrong.
      const resolved = resolveWebTarget(
        unraidHost,
        ports,
        raw.Labels,
        hostNetwork,
        preset?.defaultPort,
        preset?.webPath || '',
        Boolean(preset?.hideWebUi),
      );
      const primaryPort = resolved.primaryPort;
      const webUrl = resolved.webUrl;

      // Determine state
      const state = (raw.State || 'unknown').toLowerCase() as ContainerState;

      // Extract health status
      let health: ContainerHealth = 'none';
      const statusLower = (raw.Status || '').toLowerCase();
      if (statusLower.includes('(healthy)')) {
        health = 'healthy';
      } else if (statusLower.includes('(unhealthy)')) {
        health = 'unhealthy';
      } else if (statusLower.includes('(health: starting)')) {
        health = 'starting';
      }

      // Prefer the icon Unraid already downloaded for the Docker tab.
      const labelIcon = raw.Labels?.['net.unraid.docker.icon'];
      const iconUrl = resolveIconUrl(rawName, labelIcon, preset ? getIconUrl(preset.iconSlug) : undefined);
      const category = preset?.category || 'Tools & Utilities';
      const accentColor = preset?.accentColor || '#38bdf8';
      const description = preset?.description || `Image: ${image}`;

      return {
        id: raw.Id,
        name: preset?.displayName || rawName,
        image,
        state,
        statusText: raw.Status || state,
        health,
        created: raw.Created * 1000,
        ports,
        primaryPort,
        webUrl,
        category,
        iconUrl,
        accentColor,
        description,
        dockerName: rawName,
      };
    }));

    const counts = new Map<string, number>();
    for (const container of containers) counts.set(container.name, (counts.get(container.name) || 0) + 1);
    return containers.map((container) => (
      (counts.get(container.name) || 0) > 1 ? { ...container, name: container.dockerName || container.name } : container
    ));
  }

  public async getContainerStats(containerId: string): Promise<ContainerStats | null> {
    try {
      // Docker stats endpoint with stream=false returns instantaneous snapshot
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const stats = await this.request<any>(`/containers/${containerId}/stats?stream=false`, 'GET', 3000);

      if (!stats || !stats.cpu_stats) return null;

      // Calculate CPU percent. The first snapshot often has no usable delta, so keep the previous sample.
      let cpuPercent = 0;
      const total = stats.cpu_stats.cpu_usage.total_usage || 0;
      const system = stats.cpu_stats.system_cpu_usage || 0;
      const previous = this.lastCpu.get(containerId);
      let cpuDelta = total - (stats.precpu_stats?.cpu_usage?.total_usage || 0);
      let systemDelta = system - (stats.precpu_stats?.system_cpu_usage || 0);
      if ((systemDelta <= 0 || cpuDelta < 0) && previous) {
        cpuDelta = total - previous.total;
        systemDelta = system - previous.system;
      }
      this.lastCpu.set(containerId, { total, system });
      const onlineCpus = stats.cpu_stats.online_cpus || stats.cpu_stats.cpu_usage.percpu_usage?.length || 1;

      if (systemDelta > 0 && cpuDelta > 0) {
        cpuPercent = Math.round((cpuDelta / systemDelta) * onlineCpus * 1000) / 10;
      }

      // Match docker stats: subtract reclaimable cache from the raw usage.
      const rawUsage = stats.memory_stats?.usage || 0;
      const cache = stats.memory_stats?.stats?.inactive_file ?? stats.memory_stats?.stats?.cache ?? 0;
      const memoryUsageBytes = Math.max(0, rawUsage - cache);
      const memoryLimitBytes = stats.memory_stats?.limit || 0;
      const memoryPercent = memoryLimitBytes > 0 ? Math.round((memoryUsageBytes / memoryLimitBytes) * 1000) / 10 : 0;

      return {
        cpuPercent,
        memoryUsageBytes,
        memoryLimitBytes,
        memoryPercent,
      };
    } catch {
      return null;
    }
  }

  public async containerAction(containerId: string, action: 'start' | 'stop' | 'restart'): Promise<{ success: boolean; message?: string }> {
    try {
      await this.request(`/containers/${containerId}/${action}`, 'POST', 15000);
      return { success: true };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      return { success: false, message };
    }
  }

  public async getContainerLogs(containerId: string, tail: number = 100): Promise<string> {
    try {
      const raw = await this.requestBuffer(`/containers/${containerId}/logs?stdout=1&stderr=1&tail=${tail}`, 'GET', 8000);
      return decodeDockerLogs(raw);
    } catch (err: unknown) {
      return `Error fetching logs: ${err instanceof Error ? err.message : 'Unknown error'}`;
    }
  }
}

function isThisDashboard(raw: RawDockerContainer, selfId: string): boolean {
  if (/^[a-f0-9]{12}$/.test(selfId) && raw.Id.toLowerCase().startsWith(selfId)) return true;
  const rawName = raw.Names?.[0]?.replace(/^\//, '').toLowerCase() || '';
  if (rawName === 'unraid-container-dashboard' || rawName === 'harbor') return true;
  const repo = (raw.Image || '').toLowerCase().split('@')[0].split(':')[0];
  return repo === 'unraid-container-dashboard'
    || repo.endsWith('/unraid-container-dashboard')
    || repo === 'ghcr.io/fitzf00l/harbor'
    || repo.endsWith('/fitzf00l/harbor');
}

export const dockerClient = new DockerClient();
