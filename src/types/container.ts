export type ContainerState = 'running' | 'exited' | 'paused' | 'restarting' | 'dead';
export type ContainerHealth = 'healthy' | 'unhealthy' | 'starting' | 'none';

export interface ContainerPort {
  privatePort: number;
  publicPort?: number;
  type: 'tcp' | 'udp';
  ip?: string;
}

export interface ContainerStats {
  cpuPercent: number;
  memoryUsageBytes: number;
  memoryLimitBytes: number;
  memoryPercent: number;
  netRxBytes?: number;
  netTxBytes?: number;
}

export interface ContainerItem {
  id: string;
  name: string;
  image: string;
  state: ContainerState;
  statusText: string;
  health: ContainerHealth;
  created: number;
  ports: ContainerPort[];
  primaryPort?: number;
  webUrl: string;
  category: string;
  iconUrl: string;
  accentColor: string;
  description: string;
  isCustomUrl?: boolean;
  stats?: ContainerStats;
}

export interface DashboardSettings {
  dashboardName: string;
  unraidHost: string;
  refreshInterval: number; // in seconds
  dockerHost: string;
  customUrls: Record<string, string>;
  customCategories: Record<string, string>;
  hiddenContainers: string[];
  containerOrder: string[];
  positions: Record<string, { x: number; y: number }>;
  categoryList: string[];
  categorySizes: Record<string, { width?: number; height?: number }>;
  categoryFrames: Record<string, { x: number; y: number; width: number; height: number }>;
  useDemoData: boolean;
}

export interface ContainersApiResponse {
  success: boolean;
  containers: ContainerItem[];
  source: 'socket' | 'tcp' | 'demo';
  connected: boolean;
  dockerVersion?: string;
  unraidHost: string;
  errorMessage?: string;
}
