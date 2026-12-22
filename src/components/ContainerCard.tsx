'use client';

import React, { useState } from 'react';
import { 
  ExternalLink, 
  Terminal, 
  RotateCw, 
  Power, 
  Copy, 
  Check, 
  HardDrive, 
  Cpu, 
  MoreVertical,
  Layers
} from 'lucide-react';
import { ContainerItem } from '@/types/container';
import { ContainerIcon } from './ContainerIcon';

interface ContainerCardProps {
  container: ContainerItem;
  onOpenLogs: (container: ContainerItem) => void;
  onAction: (containerId: string, action: 'start' | 'stop' | 'restart') => Promise<void>;
  onEditUrl: (container: ContainerItem) => void;
}

export function ContainerCard({
  container,
  onOpenLogs,
  onAction,
  onEditUrl,
}: ContainerCardProps) {
  const [copiedPort, setCopiedPort] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const isRunning = container.state === 'running';

  const handleCopyPort = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (container.primaryPort) {
      navigator.clipboard.writeText(String(container.primaryPort));
      setCopiedPort(true);
      setTimeout(() => setCopiedPort(false), 2000);
    }
  };

  const handleAction = async (action: 'start' | 'stop' | 'restart') => {
    setShowMenu(false);
    setIsActionLoading(true);
    try {
      await onAction(container.id, action);
    } finally {
      setIsActionLoading(false);
    }
  };

  const memoryDisplay = container.stats?.memoryUsageBytes
    ? `${(container.stats.memoryUsageBytes / (1024 * 1024)).toFixed(0)} MB`
    : null;

  return (
    <div
      className="group relative rounded-2xl glass-card transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl overflow-hidden flex flex-col justify-between"
      style={{
        borderColor: isRunning ? 'rgba(255, 255, 255, 0.08)' : 'rgba(239, 68, 68, 0.15)',
      }}
    >
      {/* Top subtle accent glow bar matching container branding */}
      <div
        className="h-1 w-full opacity-60 group-hover:opacity-100 transition-opacity"
        style={{
          background: isRunning
            ? `linear-gradient(90deg, transparent, ${container.accentColor || '#38bdf8'}, transparent)`
            : 'linear-gradient(90deg, transparent, #ef4444, transparent)',
        }}
      />

      <div className="p-5 flex-1 flex flex-col justify-between">
        {/* Card Header: Icon, Names, Status Dot & Menu */}
        <div>
          <div className="flex items-start justify-between gap-3">
            {/* Service Icon with Glow */}
            <div className="relative">
              <div 
                className="w-12 h-12 rounded-xl flex items-center justify-center p-2 bg-slate-900/90 border border-slate-700/60 shadow-md transition-transform group-hover:scale-105 overflow-hidden"
                style={{
                  boxShadow: isRunning ? `0 4px 15px -3px ${container.accentColor}30` : undefined,
                }}
              >
                <ContainerIcon
                  name={container.name}
                  iconUrl={container.iconUrl}
                  accentColor={container.accentColor}
                />
              </div>

              {/* Status Ping Dot */}
              <span className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5">
                {isRunning ? (
                  <>
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500 border-2 border-slate-900" />
                  </>
                ) : (
                  <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500 border-2 border-slate-900" />
                )}
              </span>
            </div>

            {/* Container Name & Image Subtitle */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-slate-100 text-base truncate group-hover:text-cyan-300 transition-colors">
                  {container.name}
                </h3>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5" title={container.image}>
                {container.image}
              </p>
            </div>

            {/* Action Menu Toggle */}
            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/80 transition-colors"
                title="Container Actions"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {showMenu && (
                <div 
                  className="absolute right-0 top-7 w-40 rounded-xl bg-slate-900/95 border border-slate-700/80 shadow-2xl backdrop-blur-xl z-20 py-1 text-xs text-slate-200 animate-in fade-in zoom-in-95"
                  onMouseLeave={() => setShowMenu(false)}
                >
                  <button
                    onClick={() => handleAction('restart')}
                    disabled={isActionLoading}
                    className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-300 hover:text-cyan-300"
                  >
                    <RotateCw className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Restart Container</span>
                  </button>

                  <button
                    onClick={() => handleAction(isRunning ? 'stop' : 'start')}
                    disabled={isActionLoading}
                    className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-300 hover:text-amber-300"
                  >
                    <Power className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isRunning ? 'Stop Container' : 'Start Container'}</span>
                  </button>

                  <button
                    onClick={() => {
                      setShowMenu(false);
                      onOpenLogs(container);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-300 hover:text-indigo-300"
                  >
                    <Terminal className="w-3.5 h-3.5 text-indigo-400" />
                    <span>View Live Logs</span>
                  </button>

                  <div className="my-1 border-t border-slate-800" />

                  <button
                    onClick={() => {
                      setShowMenu(false);
                      onEditUrl(container);
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-800 flex items-center gap-2 text-slate-400 hover:text-slate-200"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Custom URL Link</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Category Pill & Status Text */}
          <div className="flex flex-wrap items-center gap-2 mt-3.5">
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-800/80 text-slate-300 border border-slate-700/60 flex items-center gap-1">
              <Layers className="w-3 h-3 text-cyan-400" />
              {container.category}
            </span>

            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-md flex items-center gap-1.5 ${
                isRunning
                  ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'
                  : 'bg-red-950/60 text-red-300 border border-red-500/30'
              }`}
            >
              {container.statusText || (isRunning ? 'Running' : 'Stopped')}
            </span>

            {container.health !== 'none' && (
              <span
                className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                  container.health === 'healthy'
                    ? 'bg-emerald-900/40 text-emerald-400 border border-emerald-600/30'
                    : 'bg-amber-900/40 text-amber-400 border border-amber-600/30'
                }`}
              >
                {container.health}
              </span>
            )}
          </div>

          {/* Description */}
          <p className="text-xs text-slate-400 mt-2.5 line-clamp-2 leading-relaxed">
            {container.description}
          </p>
        </div>

        {/* Live Resource Meters (CPU & Memory) */}
        {isRunning && container.stats && (
          <div className="mt-4 pt-3 border-t border-slate-800/80 space-y-2 text-xs">
            {/* CPU Bar */}
            <div>
              <div className="flex justify-between text-slate-400 text-[11px] mb-1">
                <span className="flex items-center gap-1">
                  <Cpu className="w-3 h-3 text-cyan-400" /> CPU
                </span>
                <span className="font-mono font-medium text-slate-200">
                  {container.stats.cpuPercent.toFixed(1)}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(container.stats.cpuPercent * 2, 100)}%`,
                    backgroundColor:
                      container.stats.cpuPercent > 70
                        ? '#ef4444'
                        : container.stats.cpuPercent > 30
                        ? '#f59e0b'
                        : '#10b981',
                  }}
                />
              </div>
            </div>

            {/* Memory Bar */}
            <div>
              <div className="flex justify-between text-slate-400 text-[11px] mb-1">
                <span className="flex items-center gap-1">
                  <HardDrive className="w-3 h-3 text-indigo-400" /> RAM
                </span>
                <span className="font-mono font-medium text-slate-200">
                  {memoryDisplay}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(container.stats.memoryPercent || 15, 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Card Footer: Port Pill & Launch Button */}
      <div className="px-5 py-3.5 bg-slate-950/60 border-t border-slate-800/80 flex items-center justify-between gap-2">
        {/* Port Pill with Click-to-copy */}
        {container.primaryPort ? (
          <button
            onClick={handleCopyPort}
            className="group/port flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-mono text-slate-400 hover:text-slate-200 transition-colors"
            title="Click to copy WebUI port"
          >
            <span>:{container.primaryPort}</span>
            {copiedPort ? (
              <Check className="w-3 h-3 text-emerald-400" />
            ) : (
              <Copy className="w-3 h-3 text-slate-600 group-hover/port:text-slate-400 transition-colors" />
            )}
          </button>
        ) : (
          <span className="text-[11px] text-slate-600 font-mono">no port</span>
        )}

        {/* Primary WebUI Launcher Button */}
        {container.webUrl ? (
          <a
            href={container.webUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold shadow-md shadow-cyan-950 hover:shadow-cyan-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <span>Open WebUI</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        ) : (
          <button
            onClick={() => onOpenLogs(container)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>View Logs</span>
          </button>
        )}
      </div>
    </div>
  );
}
