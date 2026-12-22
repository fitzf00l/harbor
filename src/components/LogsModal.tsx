'use client';

import React, { useEffect, useState, useRef } from 'react';
import { X, RefreshCw, Copy, Check, Terminal, Download } from 'lucide-react';
import { ContainerItem } from '@/types/container';
import { isPublicDemo } from '@/lib/demo/public-demo';
import { getDemoLogs } from '@/lib/demo/demo-widgets';

interface LogsModalProps {
  container: ContainerItem | null;
  onClose: () => void;
}

export function LogsModal({ container, onClose }: LogsModalProps) {
  const [logs, setLogs] = useState<string>('Loading container logs...');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [tailLines, setTailLines] = useState<number>(100);
  const logContainerRef = useRef<HTMLPreElement>(null);

  const fetchLogs = async () => {
    if (!container) return;
    setIsLoading(true);
    if (isPublicDemo() || container.id.startsWith('demo-')) {
      setLogs(getDemoLogs(container.name));
      setIsLoading(false);
      return;
    }
    try {
      const res = await fetch(`/api/containers/${container.id}/logs?tail=${tailLines}`);
      const data = await res.json();
      setLogs(data.logs || 'No logs returned.');
    } catch {
      setLogs('Failed to load container logs.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (container) {
      fetchLogs();
    }
  }, [container, tailLines]);

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs]);

  if (!container) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(logs);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([logs], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${container.name}-logs.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-4xl h-[80vh] flex flex-col rounded-2xl bg-[#090d16] border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Terminal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900/90 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-red-500/80" />
              <span className="w-3 h-3 rounded-full bg-amber-500/80" />
              <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
            </div>
            <div className="flex items-center gap-2 pl-2 border-l border-slate-700/80">
              <Terminal className="w-4 h-4 text-cyan-400" />
              <span className="font-mono text-sm font-semibold text-slate-200">
                {container.name}
              </span>
              <span className="text-xs text-slate-500 font-mono">
                (Last {tailLines} lines)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tail lines selector */}
            <select
              value={tailLines}
              onChange={(e) => setTailLines(Number(e.target.value))}
              className="bg-slate-800 text-xs text-slate-300 rounded-lg px-2 py-1 border border-slate-700 focus:outline-none"
            >
              <option value={50}>50 lines</option>
              <option value={100}>100 lines</option>
              <option value={250}>250 lines</option>
              <option value={500}>500 lines</option>
            </select>

            <button
              onClick={fetchLogs}
              disabled={isLoading}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-cyan-400 transition-colors"
              title="Refresh logs"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
            </button>

            <button
              onClick={handleCopy}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-emerald-400 transition-colors"
              title="Copy to clipboard"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            </button>

            <button
              onClick={handleDownload}
              className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-indigo-400 transition-colors"
              title="Download logs"
            >
              <Download className="w-4 h-4" />
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Terminal Body */}
        <pre
          ref={logContainerRef}
          className="flex-1 p-5 overflow-auto font-mono text-xs leading-relaxed text-slate-300 select-text whitespace-pre-wrap break-all bg-[#05080f]"
        >
          {logs}
        </pre>
      </div>
    </div>
  );
}
