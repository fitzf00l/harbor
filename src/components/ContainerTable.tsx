'use client';

import React, { useState } from 'react';
import { ExternalLink, Terminal, RotateCw, Power } from 'lucide-react';
import { ContainerItem } from '@/types/container';
import { ContainerIcon } from './ContainerIcon';

interface ContainerTableProps {
  containers: ContainerItem[];
  onOpenLogs: (container: ContainerItem) => void;
  onAction: (containerId: string, action: 'start' | 'stop' | 'restart') => Promise<void>;
}

export function ContainerTable({
  containers,
  onOpenLogs,
  onAction,
}: ContainerTableProps) {
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const handleAction = async (id: string, action: 'start' | 'stop' | 'restart') => {
    setLoadingId(id);
    try {
      await onAction(id, action);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="w-full glass-card rounded-2xl border border-slate-800/80 overflow-hidden shadow-2xl">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-900/90 text-slate-400 border-b border-slate-800 uppercase tracking-wider text-[11px] font-semibold">
            <tr>
              <th className="py-3.5 px-4">Container</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 hidden md:table-cell">Category</th>
              <th className="py-3.5 px-4 hidden sm:table-cell">Port</th>
              <th className="py-3.5 px-4 hidden lg:table-cell">RAM Usage</th>
              <th className="py-3.5 px-4 hidden lg:table-cell">CPU %</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {containers.map((c) => {
              const isRunning = c.state === 'running';
              const memoryMb = c.stats?.memoryUsageBytes
                ? `${(c.stats.memoryUsageBytes / (1024 * 1024)).toFixed(0)} MB`
                : '-';

              return (
                <tr
                  key={c.id}
                  className="hover:bg-slate-800/40 transition-colors group"
                >
                  {/* Container Icon & Name */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-slate-900 p-1 border border-slate-800 flex items-center justify-center shrink-0">
                        <ContainerIcon
                          name={c.name}
                          iconUrl={c.iconUrl}
                          accentColor={c.accentColor}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-200 group-hover:text-cyan-300 transition-colors truncate">
                          {c.name}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate max-w-xs">
                          {c.image}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Status Badge */}
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isRunning
                            ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                            : 'bg-red-500'
                        }`}
                      />
                      <span
                        className={`font-medium ${
                          isRunning ? 'text-emerald-300' : 'text-red-400'
                        }`}
                      >
                        {c.statusText || (isRunning ? 'Running' : 'Stopped')}
                      </span>
                    </div>
                  </td>

                  {/* Category */}
                  <td className="py-3.5 px-4 hidden md:table-cell whitespace-nowrap text-slate-400">
                    <span className="px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700/60 text-[11px]">
                      {c.category}
                    </span>
                  </td>

                  {/* Port */}
                  <td className="py-3.5 px-4 hidden sm:table-cell whitespace-nowrap font-mono text-slate-300">
                    {c.primaryPort ? `:${c.primaryPort}` : '-'}
                  </td>

                  {/* RAM */}
                  <td className="py-3.5 px-4 hidden lg:table-cell whitespace-nowrap font-mono text-indigo-300">
                    {memoryMb}
                  </td>

                  {/* CPU */}
                  <td className="py-3.5 px-4 hidden lg:table-cell whitespace-nowrap font-mono text-amber-300">
                    {c.stats ? `${c.stats.cpuPercent.toFixed(1)}%` : '-'}
                  </td>

                  {/* Actions & Launcher */}
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      {/* Restart / Power */}
                      <button
                        onClick={() => handleAction(c.id, 'restart')}
                        disabled={loadingId === c.id}
                        className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-cyan-400 transition-colors"
                        title="Restart"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleAction(c.id, isRunning ? 'stop' : 'start')}
                        disabled={loadingId === c.id}
                        className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-amber-400 transition-colors"
                        title={isRunning ? 'Stop' : 'Start'}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>

                      {/* Logs */}
                      <button
                        onClick={() => onOpenLogs(c)}
                        className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-indigo-400 transition-colors"
                        title="Logs"
                      >
                        <Terminal className="w-3.5 h-3.5" />
                      </button>

                      {/* Open WebUI */}
                      {c.webUrl ? (
                        <a
                          href={c.webUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-300 border border-cyan-500/40 text-[11px] font-medium transition-all"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[11px] text-slate-600 px-2 py-1">No WebUI</span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
