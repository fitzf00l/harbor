'use client';

import React, { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from 'react';
import { Header } from './Header';
import { FilterBar } from './FilterBar';
import { ContainerCard } from './ContainerCard';
import { ContainerTable } from './ContainerTable';
import { LogsModal } from './LogsModal';
import { SettingsModal } from './SettingsModal';
import { SetupGuideModal } from './SetupGuideModal';
import { EditUrlModal } from './EditUrlModal';
import { MinimalBoard } from './MinimalBoard';
import { CalendarWidget } from './CalendarWidget';
import { RequestWidget } from './RequestWidget';
import { LoginScreen } from './LoginScreen';
import { ContainerItem, DashboardSettings, ContainersApiResponse } from '@/types/container';
import { compareCategories } from '@/lib/docker/presets';
import { getDemoContainers } from '@/lib/docker/demo-data';
import { isPublicDemo } from '@/lib/demo/public-demo';
import { clearHarborCache, readAuthRequired, readSnapshot, writeAuthRequired, writeSnapshot } from '@/lib/cache/harbor-cache';
import { AlertCircle, RefreshCw, Layers } from 'lucide-react';

const PUBLIC_DEMO = isPublicDemo();

const DEFAULT_SETTINGS: DashboardSettings = {
  dashboardName: 'Harbor',
  unraidHost: PUBLIC_DEMO ? 'demo.local' : '192.168.0.180',
  refreshInterval: 10,
  customUrls: {},
  customCategories: {},
  hiddenContainers: [],
  containerOrder: [],
  positions: {},
  categoryList: [],
  categorySizes: {},
  categoryFrames: {},
};

function safeCustomUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : '';
}

export function Dashboard() {
  const [settings, setSettings] = useState<DashboardSettings>(DEFAULT_SETTINGS);
  const [containers, setContainers] = useState<ContainerItem[]>([]);
  const [source, setSource] = useState<'socket' | 'tcp' | 'demo'>('demo');
  const [connected, setConnected] = useState<boolean>(false);
  const [dockerVersion, setDockerVersion] = useState<string | undefined>(undefined);
  const [hostCpus, setHostCpus] = useState<number | undefined>(undefined);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [comingUpCount, setComingUpCount] = useState(0);
  const [requestCount, setRequestCount] = useState(0);
  const [authReady, setAuthReady] = useState(PUBLIC_DEMO);
  const [authLocked, setAuthLocked] = useState(false);
  const [authEnabled, setAuthEnabled] = useState(false);
  const [bootstrapped, setBootstrapped] = useState(PUBLIC_DEMO);
  const [containersReady, setContainersReady] = useState(PUBLIC_DEMO);

  // View & Filter states
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'running' | 'stopped'>('all');
  const [viewMode, setViewMode] = useState<'minimal' | 'grid' | 'table'>('minimal');
  const [editingLayout, setEditingLayout] = useState(false);
  const [sortBy, setSortBy] = useState<'name' | 'status' | 'memory' | 'cpu' | 'category'>('name');

  // Auto-refresh timer states
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [refreshSecondsLeft, setRefreshSecondsLeft] = useState<number>(10);
  const [isAutoRefreshPaused, setIsAutoRefreshPaused] = useState<boolean>(false);

  // Modals state
  const [logsContainer, setLogsContainer] = useState<ContainerItem | null>(null);
  const [editUrlContainer, setEditUrlContainer] = useState<ContainerItem | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isSetupGuideOpen, setIsSetupGuideOpen] = useState<boolean>(false);
  const [configReady, setConfigReady] = useState(false);
  const customizedRef = useRef(false);
  const demoContainersRef = useRef<ContainerItem[] | null>(null);
  const containersRef = useRef<ContainerItem[]>([]);
  const countsRef = useRef({ comingUp: 0, requests: 0 });

  useEffect(() => {
    document.title = settings.dashboardName || 'Harbor';
  }, [settings.dashboardName]);

  useEffect(() => {
    containersRef.current = containers;
  }, [containers]);

  useEffect(() => {
    countsRef.current = { comingUp: comingUpCount, requests: requestCount };
  }, [comingUpCount, requestCount]);

  useLayoutEffect(() => {
    if (PUBLIC_DEMO) return;
    if (readAuthRequired()) {
      setAuthEnabled(true);
      setAuthLocked(true);
    }
    try {
      const saved = localStorage.getItem('unraid_dashboard_settings');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<DashboardSettings>;
        setSettings((current) => ({
          ...current,
          ...parsed,
          dashboardName: parsed.dashboardName?.trim() || current.dashboardName,
          hiddenContainers: parsed.hiddenContainers ?? current.hiddenContainers,
          containerOrder: parsed.containerOrder ?? current.containerOrder,
          positions: parsed.positions ?? current.positions,
          categoryList: parsed.categoryList ?? current.categoryList,
          categorySizes: parsed.categorySizes ?? current.categorySizes,
          categoryFrames: parsed.categoryFrames ?? current.categoryFrames,
          customUrls: parsed.customUrls ?? current.customUrls,
          customCategories: parsed.customCategories ?? current.customCategories,
        }));
      }
    } catch {
      // Keep the default board if the saved settings cannot be read.
    }
    const snapshot = readSnapshot();
    if (snapshot && snapshot.containers.length > 0) {
      setContainers(snapshot.containers);
      setSource(snapshot.source);
      setConnected(snapshot.connected);
      setDockerVersion(snapshot.dockerVersion);
      setHostCpus(snapshot.hostCpus);
      setComingUpCount(snapshot.comingUpCount || 0);
      setRequestCount(snapshot.requestCount || 0);
      setContainersReady(true);
    }
    setBootstrapped(true);
  }, []);

  const applySettings = (next: DashboardSettings, writeFile: boolean) => {
    setSettings(next);
    localStorage.setItem('unraid_dashboard_settings', JSON.stringify(next));
    setRefreshSecondsLeft(next.refreshInterval);
    if (!writeFile || PUBLIC_DEMO) return;
    void fetch('/api/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: next.dashboardName,
        unraidHost: next.unraidHost,
        refreshInterval: next.refreshInterval,
        customized: customizedRef.current,
        hidden: next.hiddenContainers,
        urls: next.customUrls,
        categories: next.customCategories,
        order: next.containerOrder,
        positions: next.positions,
        categoryList: next.categoryList,
        categorySizes: next.categorySizes,
        categoryFrames: next.categoryFrames,
      }),
    });
  };

  useEffect(() => {
    if (PUBLIC_DEMO) return;
    let cancelled = false;
    fetch('/api/auth/status')
      .then(async (response) => (await response.json()) as { required?: boolean; authenticated?: boolean })
      .then((body) => {
        if (cancelled) return;
        setAuthEnabled(body.required === true);
        setAuthLocked(body.required === true && body.authenticated !== true);
        writeAuthRequired(body.required === true);
        setAuthReady(true);
      })
      .catch(() => {
        if (!cancelled) setAuthReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load the YAML backup. A customized file wins. Otherwise copy this browser's layout into the file once.
  useEffect(() => {
    if (!authReady || authLocked) return;
    let cancelled = false;
    const savedViewMode = localStorage.getItem('unraid_dashboard_layout');
    if (savedViewMode === 'minimal' || savedViewMode === 'grid' || savedViewMode === 'table') {
      setViewMode(savedViewMode);
    }

    const readLocal = (): DashboardSettings => {
      try {
        const saved = localStorage.getItem('unraid_dashboard_settings');
        if (!saved) return DEFAULT_SETTINGS;
        const parsed = JSON.parse(saved) as Partial<DashboardSettings>;
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          dashboardName: parsed.dashboardName?.trim() || DEFAULT_SETTINGS.dashboardName,
          hiddenContainers: parsed.hiddenContainers ?? [],
          containerOrder: parsed.containerOrder ?? [],
          positions: parsed.positions ?? {},
          categoryList: parsed.categoryList ?? [],
          categorySizes: parsed.categorySizes ?? {},
          categoryFrames: parsed.categoryFrames ?? {},
          customUrls: parsed.customUrls ?? {},
          customCategories: parsed.customCategories ?? {},
        };
      } catch {
        return DEFAULT_SETTINGS;
      }
    };

    const fromFile = (file: {
      name?: string;
      unraidHost?: string;
      refreshInterval?: number;
      hidden?: string[];
      urls?: Record<string, string>;
      categories?: Record<string, string>;
      order?: string[];
      positions?: Record<string, { x: number; y: number }>;
      categoryList?: string[];
      categorySizes?: Record<string, { width?: number; height?: number }>;
      categoryFrames?: Record<string, { x: number; y: number; width: number; height: number }>;
    }, base: DashboardSettings): DashboardSettings => ({
      ...base,
      dashboardName: file.name?.trim() || base.dashboardName,
      unraidHost: file.unraidHost?.trim() || base.unraidHost,
      refreshInterval: typeof file.refreshInterval === 'number' ? file.refreshInterval : base.refreshInterval,
      hiddenContainers: file.hidden ?? [],
      customUrls: file.urls ?? {},
      customCategories: file.categories ?? {},
      containerOrder: file.order ?? [],
      positions: file.positions ?? {},
      categoryList: file.categoryList ?? [],
      categorySizes: file.categorySizes ?? {},
      categoryFrames: file.categoryFrames ?? {},
    });

    (async () => {
      const local = readLocal();
      if (PUBLIC_DEMO) {
        applySettings(local, false);
        setConfigReady(true);
        return;
      }
      try {
        const res = await fetch('/api/config');
        const file = await res.json();
        if (cancelled) return;
        customizedRef.current = file.customized === true;
        const localHasLayout =
          local.containerOrder.length > 0 ||
          local.hiddenContainers.length > 0 ||
          Object.keys(local.customCategories).length > 0 ||
          Object.keys(local.positions).length > 0 ||
          local.categoryList.length > 0 ||
          Object.keys(local.categorySizes).length > 0 ||
          Object.keys(local.categoryFrames).length > 0 ||
          Object.keys(local.customUrls).length > 0 ||
          (local.dashboardName && local.dashboardName !== 'Harbor');

        if (file.customized) {
          applySettings(fromFile(file, local), false);
        } else if (localHasLayout) {
          customizedRef.current = false;
          await fetch('/api/config', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: local.dashboardName,
              unraidHost: local.unraidHost,
              refreshInterval: local.refreshInterval,
              customized: false,
              hidden: local.hiddenContainers,
              urls: local.customUrls,
              categories: local.customCategories,
              order: local.containerOrder,
              positions: local.positions,
              categoryList: local.categoryList,
              categorySizes: local.categorySizes,
              categoryFrames: local.categoryFrames,
            }),
          });
          if (!cancelled) applySettings(local, false);
        } else {
          applySettings(fromFile(file, local), false);
        }
      } catch {
        if (!cancelled) applySettings(local, false);
      } finally {
        if (!cancelled) setConfigReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, authLocked]);

  // Fetch containers logic
  const fetchContainers = useCallback(async () => {
    setIsRefreshing(true);
    try {
      let data: ContainersApiResponse;
      if (PUBLIC_DEMO) {
        if (!demoContainersRef.current) demoContainersRef.current = getDemoContainers(settings.unraidHost);
        data = {
          success: true,
          containers: demoContainersRef.current.map((container) => ({
            ...container,
            stats: container.stats
              ? {
                  ...container.stats,
                  cpuPercent: Math.max(0.1, Math.round((container.stats.cpuPercent + (Math.random() - 0.5)) * 10) / 10),
                }
              : container.stats,
          })),
          source: 'demo',
          connected: false,
          unraidHost: settings.unraidHost,
        };
      } else {
        const url = `/api/containers?unraidHost=${encodeURIComponent(settings.unraidHost)}`;
        const res = await fetch(url);
        if (res.status === 401) {
          setAuthLocked(true);
          setContainers([]);
          return;
        }
        data = await res.json();
      }

      setHostCpus(PUBLIC_DEMO ? 8 : data.hostCpus);
      if (!data.success) {
        if (containersRef.current.length === 0) setContainers([]);
        setSource(data.source || 'socket');
        setConnected(false);
        setErrorMessage(data.errorMessage || 'Docker is unavailable');
        setContainersReady(true);
        return;
      }

      if (data.success) {
        // Apply custom URLs from settings
        const processed = data.containers.map((c) => {
          const customUrl = safeCustomUrl(settings.customUrls[c.name] || settings.customUrls[c.id] || '');
          const customCategory = settings.customCategories[c.name];
          let category = customCategory || c.category;
          if (settings.categoryList.length > 0 && !settings.categoryList.includes(category)) {
            category = settings.categoryList.includes('Tools & Utilities')
              ? 'Tools & Utilities'
              : settings.categoryList[0];
          }
          if (!customUrl && category === c.category) return c;
          return {
            ...c,
            webUrl: customUrl || c.webUrl,
            isCustomUrl: Boolean(customUrl) || c.isCustomUrl,
            category,
          };
        });

        setContainers(processed);
        setSource(data.source);
        setConnected(data.connected);
        setDockerVersion(data.dockerVersion);
        setErrorMessage(data.errorMessage || null);
        setContainersReady(true);
        if (!PUBLIC_DEMO) {
          writeSnapshot({
            savedAt: Date.now(),
            containers: processed,
            source: data.source,
            connected: data.connected,
            dockerVersion: data.dockerVersion,
            hostCpus: data.hostCpus,
            comingUpCount: countsRef.current.comingUp,
            requestCount: countsRef.current.requests,
          });
        }
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to fetch containers');
      setContainersReady(true);
    } finally {
      setIsRefreshing(false);
      setRefreshSecondsLeft(settings.refreshInterval);
    }
  }, [settings.unraidHost, settings.customUrls, settings.customCategories, settings.categoryList, settings.refreshInterval]);

  // Initial fetch and on settings change, after the YAML backup has loaded
  useEffect(() => {
    if (!bootstrapped || !configReady || authLocked) return;
    fetchContainers();
  }, [fetchContainers, bootstrapped, configReady, authLocked]);

  // Auto-refresh countdown loop
  useEffect(() => {
    if (settings.refreshInterval <= 0 || isAutoRefreshPaused) return;

    const interval = setInterval(() => {
      setRefreshSecondsLeft((prev) => {
        if (prev <= 1) {
          fetchContainers();
          return settings.refreshInterval;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [settings.refreshInterval, isAutoRefreshPaused, fetchContainers]);

  // Save settings handler
  const handleSaveSettings = (newSettings: DashboardSettings) => {
    applySettings(newSettings, true);
    if (PUBLIC_DEMO) return;
    void fetch('/api/auth/status')
      .then(async (response) => (await response.json()) as { required?: boolean; authenticated?: boolean })
      .then((body) => {
        setAuthEnabled(body.required === true);
        if (body.required && body.authenticated !== true) setAuthLocked(true);
      })
      .catch(() => undefined);
  };

  // View mode handler
  const handleViewModeChange = (mode: 'minimal' | 'grid' | 'table') => {
    setViewMode(mode);
    if (mode !== 'minimal') setEditingLayout(false);
    localStorage.setItem('unraid_dashboard_layout', mode);
  };

  const persistLayout = (patch: Partial<DashboardSettings>) => {
    customizedRef.current = true;
    handleSaveSettings({ ...settings, ...patch });
  };

  const orderedNames = (names: string[]) => {
    const rank = new Map(settings.containerOrder.map((name, index) => [name, index]));
    return [...names].sort((a, b) => {
      const ai = rank.has(a) ? rank.get(a)! : Number.MAX_SAFE_INTEGER;
      const bi = rank.has(b) ? rank.get(b)! : Number.MAX_SAFE_INTEGER;
      if (ai !== bi) return ai - bi;
      return a.localeCompare(b);
    });
  };

  const handlePlace = (draggedName: string, category: string, positions: Record<string, { x: number; y: number }>, savePositions = true) => {
    if (!category) return;
    setContainers((current) =>
      current.map((container) => (container.name === draggedName ? { ...container, category } : container))
    );
    persistLayout({
      positions: savePositions ? { ...settings.positions, ...positions } : settings.positions,
      customCategories: { ...settings.customCategories, [draggedName]: category },
    });
  };

  const handleRemoveShortcut = (name: string) => {
    persistLayout({
      hiddenContainers: settings.hiddenContainers.includes(name)
        ? settings.hiddenContainers
        : [...settings.hiddenContainers, name],
    });
  };

  const currentCategoryList = () => {
    if (settings.categoryList.length > 0) return [...settings.categoryList];
    const names = [...new Set(containers.map((container) => container.category || 'Tools & Utilities'))];
    return names.sort(compareCategories);
  };

  const handleAddCategory = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const list = currentCategoryList();
    if (trimmed === 'Coming up' || trimmed === 'Requests') return;
    if (list.some((entry) => entry.toLowerCase() === trimmed.toLowerCase())) return;
    const frames = { ...settings.categoryFrames };
    if (Object.keys(frames).length > 0) {
      const bottom = Math.max(0, ...Object.values(frames).map((frame) => frame.y + frame.height));
      frames[trimmed] = { x: 0, y: bottom + 20, width: 960, height: 280 };
      persistLayout({ categoryList: [...list, trimmed], categoryFrames: frames });
      return;
    }
    persistLayout({ categoryList: [...list, trimmed] });
  };

  const handleRenameCategory = (from: string, to: string) => {
    const trimmed = to.trim();
    if (!trimmed || trimmed === from) return;
    const list = currentCategoryList();
    if (trimmed === 'Coming up' || trimmed === 'Requests') return;
    if (list.some((entry) => entry !== from && entry.toLowerCase() === trimmed.toLowerCase())) return;
    const customCategories = { ...settings.customCategories };
    for (const container of containers) {
      if (container.category === from) customCategories[container.name] = trimmed;
    }
    const categorySizes = { ...settings.categorySizes };
    if (categorySizes[from]) {
      categorySizes[trimmed] = categorySizes[from];
      delete categorySizes[from];
    }
    const categoryFrames = { ...settings.categoryFrames };
    if (categoryFrames[from]) {
      categoryFrames[trimmed] = categoryFrames[from];
      delete categoryFrames[from];
    }
    setContainers((current) =>
      current.map((container) => (container.category === from ? { ...container, category: trimmed } : container))
    );
    if (selectedCategory === from) setSelectedCategory(trimmed);
    persistLayout({
      categoryList: list.map((entry) => (entry === from ? trimmed : entry)),
      customCategories,
      categorySizes,
      categoryFrames,
    });
  };

  const handleDeleteCategory = (name: string) => {
    const list = currentCategoryList();
    if (list.length <= 1) return;
    const remaining = list.filter((entry) => entry !== name);
    const fallback = remaining.includes('Tools & Utilities') ? 'Tools & Utilities' : remaining[0];
    const members = containers.filter((container) => container.category === name);
    if (members.length > 0) {
      const ok = window.confirm(`Delete ${name}? Its ${members.length} shortcut${members.length === 1 ? '' : 's'} will move to ${fallback}.`);
      if (!ok) return;
    }
    const customCategories = { ...settings.customCategories };
    for (const container of members) customCategories[container.name] = fallback;
    const categorySizes = { ...settings.categorySizes };
    delete categorySizes[name];
    const categoryFrames = { ...settings.categoryFrames };
    delete categoryFrames[name];
    setContainers((current) =>
      current.map((container) => (container.category === name ? { ...container, category: fallback } : container))
    );
    if (selectedCategory === name) setSelectedCategory('All');
    persistLayout({
      categoryList: remaining,
      customCategories,
      categorySizes,
      categoryFrames,
    });
  };

  const handleCategoryFrames = (frames: Record<string, { x: number; y: number; width: number; height: number }>, persist = true) => {
    const panelNames = new Set(['Coming up', 'Requests']);
    const ordered = Object.entries(frames)
      .sort(([, a], [, b]) => a.y - b.y || a.x - b.x)
      .map(([name]) => name)
      .filter((name) => !panelNames.has(name));
    const leftovers = currentCategoryList().filter((name) => !ordered.includes(name));
    const patch = {
      categoryList: [...ordered, ...leftovers],
      categoryFrames: { ...settings.categoryFrames, ...frames },
      categorySizes: {
        ...settings.categorySizes,
        ...Object.fromEntries(
          Object.entries(frames)
            .filter(([name]) => !panelNames.has(name))
            .map(([name, frame]) => [name, { width: frame.width, height: frame.height }])
        ),
      },
    };
    if (!persist) {
      setSettings((current) => ({ ...current, ...patch }));
      return;
    }
    persistLayout(patch);
  };

  const handleRestoreShortcut = (name: string) => {
    const visible = orderedNames(
      containers
        .filter((container) => !settings.hiddenContainers.includes(container.name))
        .map((container) => container.name)
    );
    persistLayout({
      hiddenContainers: settings.hiddenContainers.filter((entry) => entry !== name),
      containerOrder: [...visible, name],
    });
  };

  // Save custom container URL
  const handleSaveCustomUrl = (containerName: string, customUrl: string) => {
    const nextUrl = safeCustomUrl(customUrl);
    const updatedCustomUrls = { ...settings.customUrls };
    if (nextUrl) updatedCustomUrls[containerName] = nextUrl;
    else delete updatedCustomUrls[containerName];
    handleSaveSettings({ ...settings, customUrls: updatedCustomUrls });
  };

  // Container Action (Start, Stop, Restart)
  const handleAction = async (containerId: string, action: 'start' | 'stop' | 'restart') => {
    if (PUBLIC_DEMO) {
      demoContainersRef.current = (demoContainersRef.current || getDemoContainers(settings.unraidHost)).map((container) => {
        if (container.id !== containerId) return container;
        const running = action !== 'stop';
        return {
          ...container,
          state: running ? 'running' : 'exited',
          statusText: running ? 'Up just now' : 'Exited (0) just now',
          health: running ? 'healthy' : 'none',
        };
      });
      await fetchContainers();
      return;
    }
    if (action !== 'start') {
      const label = action === 'stop' ? 'Stop' : 'Restart';
      if (!window.confirm(`${label} this container?`)) return;
    }
    try {
      const res = await fetch(`/api/containers/${containerId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Action failed');
      } else {
        // Quick refresh
        await fetchContainers();
      }
    } catch (err: unknown) {
      alert(`Action error: ${err instanceof Error ? err.message : 'Unknown'}`);
    }
  };

  // Calculate dynamic categories and counts
  const visibleContainers = useMemo(
    () => containers.filter((container) => !settings.hiddenContainers.includes(container.name)),
    [containers, settings.hiddenContainers]
  );

  const hiddenShortcutContainers = useMemo(
    () => containers.filter((container) => settings.hiddenContainers.includes(container.name)),
    [containers, settings.hiddenContainers]
  );

  const boardCategories = useMemo(() => {
    const names = settings.categoryList.length > 0
      ? [...settings.categoryList]
      : [...new Set(visibleContainers.map((container) => container.category || 'Tools & Utilities'))].sort(compareCategories);
    for (const container of visibleContainers) {
      const category = container.category || 'Tools & Utilities';
      if (!names.includes(category)) names.push(category);
    }
    return names;
  }, [settings.categoryList, visibleContainers]);

  const categoriesList = useMemo(() => {
    const map = new Map<string, number>();
    for (const name of boardCategories) map.set(name, 0);
    visibleContainers.forEach((c) => {
      const cat = c.category || 'Other';
      map.set(cat, (map.get(cat) || 0) + 1);
    });

    const list = boardCategories.map((name) => ({ name, count: map.get(name) || 0 }));
    return [{ name: 'All', count: visibleContainers.length }, ...list];
  }, [boardCategories, visibleContainers]);

  // Filter & Sort containers
  const filteredContainers = useMemo(() => {
    return visibleContainers
      .filter((c) => {
        // Status filter
        if (statusFilter === 'running' && c.state !== 'running') return false;
        if (statusFilter === 'stopped' && c.state === 'running') return false;

        // Category filter
        if (selectedCategory !== 'All' && c.category !== selectedCategory) return false;

        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = c.name.toLowerCase().includes(q);
          const matchImage = c.image.toLowerCase().includes(q);
          const matchCategory = c.category.toLowerCase().includes(q);
          const matchDesc = c.description.toLowerCase().includes(q);
          const matchPort = c.ports.some(
            (p) => String(p.publicPort).includes(q) || String(p.privatePort).includes(q)
          );
          if (!matchName && !matchImage && !matchCategory && !matchDesc && !matchPort) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        if (viewMode === 'minimal') {
          const rank = new Map(settings.containerOrder.map((name, index) => [name, index]));
          const ai = rank.has(a.name) ? rank.get(a.name)! : Number.MAX_SAFE_INTEGER;
          const bi = rank.has(b.name) ? rank.get(b.name)! : Number.MAX_SAFE_INTEGER;
          if (ai !== bi) return ai - bi;
          return a.name.localeCompare(b.name);
        }
        if (sortBy === 'name') {
          return a.name.localeCompare(b.name);
        }
        if (sortBy === 'status') {
          if (a.state === b.state) return a.name.localeCompare(b.name);
          return a.state === 'running' ? -1 : 1;
        }
        if (sortBy === 'memory') {
          const aMem = a.stats?.memoryUsageBytes || 0;
          const bMem = b.stats?.memoryUsageBytes || 0;
          return bMem - aMem;
        }
        if (sortBy === 'cpu') {
          const aCpu = a.stats?.cpuPercent || 0;
          const bCpu = b.stats?.cpuPercent || 0;
          return bCpu - aCpu;
        }
        if (sortBy === 'category') {
          return a.category.localeCompare(b.category);
        }
        return 0;
      });
  }, [visibleContainers, statusFilter, selectedCategory, searchQuery, sortBy, viewMode, settings.containerOrder]);

  const boardPanels = useMemo(() => {
    const seerrUrl = containers.find((container) => /(^|[^a-z])seerr([^a-z]|$)/i.test(container.name) || container.image.toLowerCase().includes('seerr-team/seerr'))?.webUrl;
    const spokarrUrl = containers.find((container) => /spokarr/i.test(`${container.name} ${container.image}`))?.webUrl;
    return [
      { name: 'Coming up', count: comingUpCount, content: <CalendarWidget unraidHost={settings.unraidHost} fill onCount={setComingUpCount} /> },
      { name: 'Requests', count: requestCount, content: <RequestWidget unraidHost={settings.unraidHost} seerrUrl={seerrUrl} spokarrUrl={spokarrUrl} fill onCount={setRequestCount} /> },
    ];
  }, [containers, settings.unraidHost, comingUpCount, requestCount]);

  if (authLocked) {
    return (
      <LoginScreen
        onLoggedIn={() => {
          setAuthLocked(false);
          setConfigReady(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-between">
      {/* Header */}
      <Header
        containers={visibleContainers}
        dashboardName={settings.dashboardName}
        onRename={(dashboardName) => persistLayout({ dashboardName })}
        unraidHost={settings.unraidHost}
        source={source}
        connected={connected}
        dockerVersion={dockerVersion}
        isRefreshing={isRefreshing}
        refreshSecondsLeft={refreshSecondsLeft}
        isAutoRefreshPaused={isAutoRefreshPaused}
        onTogglePauseRefresh={() => setIsAutoRefreshPaused(!isAutoRefreshPaused)}
        onManualRefresh={fetchContainers}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenSetupGuide={() => setIsSetupGuideOpen(true)}
        hostCpus={hostCpus}
        authEnabled={authEnabled}
        onLogout={() => {
          void fetch('/api/auth/logout', { method: 'POST' }).then(() => {
            clearHarborCache();
            setAuthLocked(true);
            setContainers([]);
            setContainersReady(false);
          });
        }}
      />

      {/* Main Content Area */}
      <main className="px-4 sm:px-6 w-full flex-1 py-6">
        {/* Banner notification if Docker is not connected / demo mode */}
        {PUBLIC_DEMO && (
          <div className="mb-6 p-4 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 text-cyan-100 text-xs sm:text-sm backdrop-blur-md">
            This is a live demo with sample containers. Layout edits stay in this browser and do not touch a real Unraid server.
          </div>
        )}

        {errorMessage && !PUBLIC_DEMO && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-950/40 border border-amber-500/40 text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 backdrop-blur-md shadow-lg shadow-amber-950/20">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
              <div className="text-xs sm:text-sm">
                <span className="font-semibold text-amber-100">Notice: </span>
                <span>{errorMessage}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <button
                onClick={() => setIsSetupGuideOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-xs font-semibold transition-all"
              >
                View Setup Guide
              </button>
              <button
                onClick={() => setIsSettingsOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700 text-xs font-semibold transition-all"
              >
                Settings
              </button>
            </div>
          </div>
        )}

        {(PUBLIC_DEMO || (connected && source !== 'demo')) && viewMode !== 'minimal' && (
          <div className="mb-6">
            <MinimalBoard
              containers={[]}
              hidden={[]}
              editing={false}
              positions={{}}
              categories={[]}
              panels={boardPanels}
              categorySizes={{}}
              categoryFrames={Object.fromEntries(
                Object.entries(settings.categoryFrames).filter(([name]) => name === 'Coming up' || name === 'Requests')
              )}
              onPlace={() => undefined}
              onRemove={() => undefined}
              onRestore={() => undefined}
              onAddCategory={() => undefined}
              onRenameCategory={() => undefined}
              onDeleteCategory={() => undefined}
              onCategoryFrames={handleCategoryFrames}
              onAction={handleAction}
              onOpenLogs={setLogsContainer}
              onEditUrl={setEditUrlContainer}
            />
          </div>
        )}

        {/* Filter and Search Bar */}
        <FilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          categories={categoriesList}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          editing={editingLayout}
          onToggleEdit={() => setEditingLayout((current) => !current)}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          totalFiltered={filteredContainers.length}
          totalContainers={visibleContainers.length}
        />

        {/* Container Listings (Grid or Table) */}
        {containersReady && filteredContainers.length === 0 &&
        !(viewMode === 'minimal' && editingLayout && hiddenShortcutContainers.length > 0) &&
        !(viewMode === 'minimal' && selectedCategory !== 'All' && boardCategories.includes(selectedCategory)) &&
        !(viewMode === 'minimal' && editingLayout && selectedCategory === 'All' && !searchQuery.trim() && statusFilter === 'all') ? (
          <div className="py-20 text-center glass-card rounded-2xl border border-slate-800/80 p-8 my-8">
            <div className="w-16 h-16 rounded-2xl bg-slate-900 mx-auto flex items-center justify-center border border-slate-800 text-slate-500 mb-4">
              <Layers className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-200 mb-1">
              No containers match your filter
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto mb-4">
              Try adjusting your search query, selecting another category, or clearing the status filter.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
                setStatusFilter('all');
              }}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 text-xs font-semibold transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : viewMode === 'minimal' ? (
          <MinimalBoard
            containers={filteredContainers}
            hidden={hiddenShortcutContainers}
            editing={editingLayout}
            positions={settings.positions}
            categories={
              selectedCategory !== 'All'
                ? boardCategories.filter((name) => name === selectedCategory)
                : searchQuery.trim() || statusFilter !== 'all'
                  ? boardCategories.filter((name) => filteredContainers.some((container) => container.category === name))
                  : boardCategories
            }
            panels={PUBLIC_DEMO || (connected && source !== 'demo') ? boardPanels : []}
            categorySizes={settings.categorySizes}
            categoryFrames={settings.categoryFrames}
            onPlace={handlePlace}
            onRemove={handleRemoveShortcut}
            onRestore={handleRestoreShortcut}
            onAddCategory={handleAddCategory}
            onRenameCategory={handleRenameCategory}
            onDeleteCategory={handleDeleteCategory}
            onCategoryFrames={handleCategoryFrames}
            onAction={handleAction}
            onOpenLogs={setLogsContainer}
            onEditUrl={setEditUrlContainer}
          />
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {filteredContainers.map((container) => (
              <ContainerCard
                key={container.id}
                container={container}
                onOpenLogs={(c) => setLogsContainer(c)}
                onAction={handleAction}
                onEditUrl={(c) => setEditUrlContainer(c)}
              />
            ))}
          </div>
        ) : (
          <ContainerTable
            containers={filteredContainers}
            onOpenLogs={(c) => setLogsContainer(c)}
            onAction={handleAction}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="w-full glass-panel border-t border-slate-800/80 px-6 py-4 mt-12 text-center text-xs text-slate-500">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="flex items-center gap-1.5">
            <span>Powered by</span>
            <strong className="text-orange-400 font-semibold">Unraid OS</strong>
            <span>& Docker Engine</span>
          </p>
          <div className="flex items-center gap-4 text-slate-400">
            <button
              onClick={() => setIsSetupGuideOpen(true)}
              className="hover:text-cyan-400 transition-colors"
            >
              Setup Guide
            </button>
            <span>•</span>
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="hover:text-cyan-400 transition-colors"
            >
              Configure Host ({settings.unraidHost})
            </button>
            <span>•</span>
            <button
              onClick={fetchContainers}
              disabled={isRefreshing}
              className="hover:text-cyan-400 flex items-center gap-1 transition-colors"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
              Sync
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <LogsModal
        container={logsContainer}
        onClose={() => setLogsContainer(null)}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
      />

      <SetupGuideModal
        isOpen={isSetupGuideOpen}
        onClose={() => setIsSetupGuideOpen(false)}
        unraidHost={settings.unraidHost}
      />

      <EditUrlModal
        container={editUrlContainer}
        onClose={() => setEditUrlContainer(null)}
        onSaveUrl={handleSaveCustomUrl}
      />
    </div>
  );
}
