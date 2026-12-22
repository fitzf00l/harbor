'use client';

import React, { useState } from 'react';
import { X, Server, Clock, Globe, Save, RotateCcw, ShieldCheck } from 'lucide-react';
import { DashboardSettings } from '@/types/container';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: DashboardSettings;
  onSaveSettings: (newSettings: DashboardSettings) => void;
}

export function SettingsModal({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
}: SettingsModalProps) {
  const [unraidHost, setUnraidHost] = useState(settings.unraidHost);
  const [refreshInterval, setRefreshInterval] = useState(settings.refreshInterval);
  const [useDemoData, setUseDemoData] = useState(settings.useDemoData);
  const [dockerHost, setDockerHost] = useState(settings.dockerHost || '/var/run/docker.sock');

  if (!isOpen) return null;

  const handleSave = () => {
    onSaveSettings({
      ...settings,
      unraidHost: unraidHost.trim() || '192.168.0.180',
      refreshInterval,
      useDemoData,
      dockerHost: dockerHost.trim(),
    });
    onClose();
  };

  const handleReset = () => {
    setUnraidHost('192.168.0.180');
    setRefreshInterval(10);
    setUseDemoData(false);
    setDockerHost('/var/run/docker.sock');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-xl rounded-2xl glass-panel bg-slate-900/95 border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-950/60 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold text-slate-100">
              Dashboard & Unraid Settings
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 space-y-5 text-sm text-slate-300 max-h-[70vh] overflow-y-auto">
          {/* Unraid Server Host */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-cyan-400" />
              Unraid Server Host / IP Address
            </label>
            <input
              type="text"
              value={unraidHost}
              onChange={(e) => setUnraidHost(e.target.value)}
              placeholder="192.168.0.180 or tower.local"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 font-mono text-sm focus:border-cyan-500/60 focus:outline-none"
            />
            <p className="text-xs text-slate-500 mt-1">
              Used to generate direct WebUI links (e.g. <code className="text-cyan-400">http://{unraidHost}:32400/web</code> for Plex).
            </p>
          </div>

          {/* Docker Socket / Host */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Docker Connection Source
            </label>
            <input
              type="text"
              value={dockerHost}
              onChange={(e) => setDockerHost(e.target.value)}
              placeholder="/var/run/docker.sock or tcp://192.168.0.180:2375"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 font-mono text-sm focus:border-emerald-500/60 focus:outline-none"
            />
            <p className="text-xs text-slate-500 mt-1">
              Standard Unraid path is <code className="text-emerald-400 font-mono">/var/run/docker.sock</code>. If connecting remotely, use <code className="text-slate-400 font-mono">tcp://ip:2375</code>.
            </p>
          </div>

          {/* Auto Refresh Interval */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-amber-400" />
              Auto-Refresh Status Interval
            </label>
            <select
              value={refreshInterval}
              onChange={(e) => setRefreshInterval(Number(e.target.value))}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-sm focus:border-cyan-500/60 focus:outline-none cursor-pointer"
            >
              <option value={5}>Every 5 seconds (Real-time)</option>
              <option value={10}>Every 10 seconds (Recommended)</option>
              <option value={30}>Every 30 seconds</option>
              <option value={60}>Every 1 minute</option>
              <option value={0}>Disabled (Manual refresh only)</option>
            </select>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-3">
            <span className="font-semibold text-slate-200 block text-xs uppercase tracking-wider">
              Layout backup
            </span>
            <p className="text-xs text-slate-400 mt-1">
              The board is saved to <code className="text-cyan-300 font-mono">/mnt/user/appdata/harbor/harbor.yml</code>.
              Edit that file, set <code className="text-cyan-300 font-mono">customized: true</code>, and refresh the page.
              Until then, changes you make here are copied into the file.
            </p>
          </div>

          {/* Demo Mode Toggle */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <div>
              <span className="font-semibold text-slate-200 block text-xs uppercase tracking-wider">
                Force Demo Simulation
              </span>
              <p className="text-xs text-slate-400">
                Show mock Unraid homelab containers even if Docker socket is connected.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUseDemoData(!useDemoData)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                useDemoData ? 'bg-cyan-600' : 'bg-slate-800'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                  useDemoData ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-950/60 border-t border-slate-800">
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 px-3 py-2 rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold shadow-md shadow-cyan-950 transition-all"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save & Apply</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
