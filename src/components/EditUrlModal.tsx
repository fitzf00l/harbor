'use client';

import React, { useEffect, useState } from 'react';
import { X, Globe, Save } from 'lucide-react';
import { ContainerItem } from '@/types/container';

interface EditUrlModalProps {
  container: ContainerItem | null;
  onClose: () => void;
  onSaveUrl: (containerName: string, customUrl: string) => void;
}

export function EditUrlModal({
  container,
  onClose,
  onSaveUrl,
}: EditUrlModalProps) {
  const [url, setUrl] = useState(container?.webUrl || '');

  useEffect(() => {
    setUrl(container?.webUrl || '');
  }, [container]);

  if (!container) return null;

  const handleSave = () => {
    onSaveUrl(container.name, url.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-md rounded-2xl glass-panel bg-slate-900/95 border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-slate-950/60 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-cyan-400" />
            <h3 className="font-bold text-sm text-slate-100">
              Custom Link: {container.name}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
            WebUI Target URL
          </label>
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://plex.yourdomain.com or http://192.168.0.180:32400"
            className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 font-mono text-xs focus:border-cyan-500/60 focus:outline-none"
          />
          <p className="text-[11px] text-slate-500">
            Specify a custom reverse-proxy URL, subdomain, or custom port for this container. Leave it blank to use the detected link.
          </p>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-slate-950/60 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-semibold shadow-md shadow-cyan-950"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Link</span>
          </button>
        </div>
      </div>
    </div>
  );
}
