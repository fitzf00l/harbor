'use client';

import React, { useEffect, useState, useRef } from 'react';
import { RefreshCw, Copy, Check, Terminal, Download } from 'lucide-react';
import { ContainerItem } from '@/types/container';
import { isPublicDemo } from '@/lib/demo/public-demo';
import { getDemoLogs } from '@/lib/demo/demo-widgets';
import { ModalCloseButton } from './ModalCloseButton';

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
      if (!res.ok) {
        setLogs(data.error || data.logs || 'Failed to load container logs.');
        return;
      }
      setLogs(typeof data.logs === 'string' && data.logs.length > 0 ? data.logs : 'No logs returned.');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-0 backdrop-blur-md animate-in fade-in duration-200 sm:p-4">
      <div
        className="relative flex h-[100dvh] w-full max-w-4xl flex-col overflow-hidden rounded-none border-0 bg-[#090d16] shadow-2xl sm:h-[80vh] sm:rounded-2xl sm:border sm:border-slate-700/80"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-2 border-b border-slate-800 bg-slate-900/90 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
          <div className="flex min-w-0 items-center justify-between gap-3 sm:justify-start">
            <div className="flex min-w-0 items-center gap-3">
              <div className="hidden items-center gap-1.5 sm:flex">
                <span className="h-3 w-3 rounded-full bg-red-500/80" />
                <span className="h-3 w-3 rounded-full bg-amber-500/80" />
                <span className="h-3 w-3 rounded-full bg-emerald-500/80" />
              </div>
              <div className="flex min-w-0 items-center gap-2 sm:border-l sm:border-slate-700/80 sm:pl-2">
                <Terminal className="h-4 w-4 shrink-0 text-cyan-400" />
                <span className="truncate font-mono text-sm font-semibold text-slate-200">
                  {container.name}
                </span>
                <span className="hidden font-mono text-xs text-slate-500 sm:inline">
                  (Last {tailLines} lines)
                </span>
              </div>
            </div>
            <div className="sm:hidden">
              <ModalCloseButton onClose={onClose} />
            </div>
          </div>

          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <select
              value={tailLines}
              onChange={(e) => setTailLines(Number(e.target.value))}
              className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-2 text-xs text-slate-300 focus:outline-none sm:py-1"
            >
              <option value={50}>50 lines</option>
              <option value={100}>100 lines</option>
              <option value={250}>250 lines</option>
              <option value={500}>500 lines</option>
            </select>

            <button
              type="button"
              onClick={fetchLogs}
              disabled={isLoading}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-slate-400 transition-colors hover:text-cyan-400 sm:h-8 sm:w-8"
              title="Refresh logs"
              aria-label="Refresh logs"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-slate-400 transition-colors hover:text-emerald-400 sm:h-8 sm:w-8"
              title="Copy to clipboard"
              aria-label="Copy logs"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-slate-800 text-slate-400 transition-colors hover:text-indigo-400 sm:h-8 sm:w-8"
              title="Download logs"
              aria-label="Download logs"
            >
              <Download className="h-4 w-4" />
            </button>

            <div className="hidden sm:block">
              <ModalCloseButton onClose={onClose} className="ml-1 bg-slate-800 hover:bg-slate-700" />
            </div>
          </div>
        </div>

        <pre
          ref={logContainerRef}
          className="flex-1 overflow-auto whitespace-pre-wrap break-all bg-[#05080f] p-4 font-mono text-xs leading-relaxed text-slate-300 select-text sm:p-5"
        >
          {logs}
        </pre>
      </div>
    </div>
  );
}
