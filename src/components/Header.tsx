'use client';

import React, { useEffect, useState } from 'react';
import { 
  Activity, 
  Cpu, 
  HardDrive, 
  RefreshCw, 
  Settings, 
  ExternalLink, 
  BookOpen,
  Pause,
  Play,
  Layers,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { ContainerItem } from '@/types/container';
import { assetPath } from '@/lib/demo/public-demo';

interface HeaderProps {
  containers: ContainerItem[];
  dashboardName: string;
  onRename: (name: string) => void;
  unraidHost: string;
  source: 'socket' | 'tcp' | 'demo';
  connected: boolean;
  dockerVersion?: string;
  isRefreshing: boolean;
  refreshSecondsLeft: number;
  isAutoRefreshPaused: boolean;
  onTogglePauseRefresh: () => void;
  onManualRefresh: () => void;
  onOpenSettings: () => void;
  onOpenSetupGuide: () => void;
  hostCpus?: number;
  authEnabled?: boolean;
  onLogout?: () => void;
}

export function Header({
  containers,
  dashboardName,
  onRename,
  unraidHost,
  source,
  connected,
  dockerVersion,
  isRefreshing,
  refreshSecondsLeft,
  isAutoRefreshPaused,
  onTogglePauseRefresh,
  onManualRefresh,
  onOpenSettings,
  onOpenSetupGuide,
  hostCpus,
  authEnabled,
  onLogout,
}: HeaderProps) {
  const totalCount = containers.length;
  const runningCount = containers.filter((c) => c.state === 'running').length;
  const stoppedCount = totalCount - runningCount;

  // Calculate aggregated stats
  let totalMemoryBytes = 0;
  let totalCpuPercent = 0;
  containers.forEach((c) => {
    if (c.stats) {
      totalMemoryBytes += c.stats.memoryUsageBytes || 0;
      totalCpuPercent += c.stats.cpuPercent || 0;
    }
  });

  const totalMemGb = (totalMemoryBytes / (1024 * 1024 * 1024)).toFixed(1);
  const hostCpu = hostCpus && hostCpus > 0 ? totalCpuPercent / hostCpus : totalCpuPercent;
  const roundedCpu = Math.min(100, hostCpu).toFixed(1);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(dashboardName);

  useEffect(() => {
    setNameDraft(dashboardName);
  }, [dashboardName]);

  const commitName = () => {
    const next = nameDraft.trim() || 'Harbor';
    setNameDraft(next);
    setEditingName(false);
    if (next !== dashboardName) onRename(next);
  };

  return (
    <header className="w-full glass-panel border-b border-slate-800/80 px-4 sm:px-6 py-4 sticky top-0 z-30 transition-all">
      <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
        
        {/* Brand & Connection State */}
        <div className="flex items-center gap-4">
          <div className="relative h-12 w-12">
            <img
              src={assetPath('/harbor.png')}
              alt=""
              className="h-12 w-12 rounded-xl shadow-lg shadow-orange-500/20"
            />
            <span className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${connected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              <span className={`relative inline-flex rounded-full h-3.5 w-3.5 border-2 border-[#080b11] ${connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
            </span>
          </div>

          <div>
            <div className="flex items-center gap-2.5">
              {editingName ? (
                <input
                  autoFocus
                  value={nameDraft}
                  onChange={(event) => setNameDraft(event.target.value)}
                  onBlur={commitName}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') commitName();
                    if (event.key === 'Escape') {
                      setNameDraft(dashboardName);
                      setEditingName(false);
                    }
                  }}
                  aria-label="Dashboard name"
                  className="w-40 bg-transparent text-xl font-bold tracking-tight text-white border-b border-orange-400/70 focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  title="Rename"
                  className="text-xl font-bold tracking-tight text-white hover:text-orange-300"
                >
                  {dashboardName}
                </button>
              )}
            </div>

            {/* Connection Status Pill */}
            <div className="flex items-center gap-2 mt-1">
              <button
                onClick={onOpenSettings}
                className="group flex items-center gap-1.5 text-xs text-slate-400 hover:text-cyan-300 transition-colors"
                title="Click to configure Docker connection and Unraid host"
              >
                {connected ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Socket: <strong className="text-slate-200 font-mono">{source === 'socket' ? '/var/run/docker.sock' : 'TCP Port'}</strong></span>
                    {dockerVersion && <span className="text-slate-500 hidden md:inline">({dockerVersion})</span>}
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 animate-bounce" />
                    <span className="text-amber-300 font-medium">Demo Mode</span>
                    <span className="text-slate-500 underline decoration-slate-600 group-hover:text-cyan-400">
                      (Configure Unraid IP)
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Server Metrics HUD */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 w-full xl:w-auto">
          {/* Total & Active Containers */}
          <div className="glass-card min-w-0 overflow-hidden px-3 py-2 rounded-xl flex items-center gap-2.5">
            <div className="shrink-0 p-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Layers className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wide leading-tight">Containers</div>
              <div className="text-sm font-bold text-slate-100 flex flex-wrap items-center gap-x-1.5 leading-tight">
                <span>{totalCount}</span>
                <span className="text-xs text-emerald-400 font-normal">({runningCount} on)</span>
              </div>
            </div>
          </div>

          {/* Running vs Stopped Pill */}
          <div className="glass-card min-w-0 overflow-hidden px-3 py-2 rounded-xl flex items-center gap-2.5">
            <div className="shrink-0 p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Activity className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wide leading-tight">Health</div>
              <div className="text-sm font-bold text-slate-100 flex flex-wrap items-center gap-x-1.5 leading-tight">
                <span className="text-emerald-400">{runningCount}</span>
                <span className="text-slate-600">/</span>
                <span className="text-red-400">{stoppedCount} off</span>
              </div>
            </div>
          </div>

          {/* Total Container RAM */}
          <div className="glass-card min-w-0 overflow-hidden px-3 py-2 rounded-xl flex items-center gap-2.5">
            <div className="shrink-0 p-2 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <HardDrive className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wide leading-tight">Container RAM</div>
              <div className="text-sm font-bold text-indigo-300 font-mono leading-tight">
                {totalMemGb} <span className="text-xs text-slate-400 font-sans">GB</span>
              </div>
            </div>
          </div>

          {/* Total Container CPU */}
          <div className="glass-card min-w-0 overflow-hidden px-3 py-2 rounded-xl flex items-center gap-2.5">
            <div className="shrink-0 p-2 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Cpu className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wide leading-tight">Active CPU</div>
              <div className="text-sm font-bold text-amber-300 font-mono leading-tight">
                {roundedCpu}<span className="text-xs font-sans text-slate-400">%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-end xl:self-center">
          {/* Quick Jump to Unraid WebGUI */}
          <a
            href={`http://${unraidHost}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-orange-600/20 hover:bg-orange-600/30 text-orange-300 border border-orange-500/30 transition-all hover:shadow-lg hover:shadow-orange-500/10"
            title="Open Unraid Main Web GUI"
          >
            <span>Unraid GUI</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          {/* Auto Refresh Countdown & Controls */}
          <div className="flex items-center rounded-lg bg-slate-900/80 border border-slate-800 p-1">
            <button
              onClick={onManualRefresh}
              disabled={isRefreshing}
              className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-cyan-400 transition-colors disabled:opacity-50"
              title="Refresh containers now"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
            </button>

            <button
              onClick={onTogglePauseRefresh}
              className="px-2 py-1 text-[11px] font-mono text-slate-400 hover:text-slate-200 flex items-center gap-1"
              title={isAutoRefreshPaused ? 'Resume auto-refresh' : 'Pause auto-refresh'}
            >
              {isAutoRefreshPaused ? (
                <>
                  <Play className="w-3 h-3 text-amber-400" />
                  <span className="text-amber-400">Paused</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3 text-slate-500" />
                  <span>{refreshSecondsLeft}s</span>
                </>
              )}
            </button>
          </div>

          {/* Setup Guide Button */}
          <button
            onClick={onOpenSetupGuide}
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-cyan-300 border border-slate-700/80 transition-all"
            title="Unraid Docker setup and installation guide"
          >
            <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">Guide</span>
          </button>

          {/* Settings Button */}
          <button
            onClick={onOpenSettings}
            className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-cyan-300 border border-slate-700/80 transition-all"
            title="Settings & Connection"
          >
            <Settings className="w-4 h-4" />
          </button>
          {authEnabled && onLogout && (
            <button
              onClick={onLogout}
              className="px-3 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-cyan-300 border border-slate-700/80 text-xs font-medium"
            >
              Log out
            </button>
          )}
        </div>

      </div>
    </header>
  );
}
