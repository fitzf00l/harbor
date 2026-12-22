'use client';

import React, { useState } from 'react';
import { X, Copy, Check, Terminal, Layers, HelpCircle, CheckCircle } from 'lucide-react';

interface SetupGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  unraidHost: string;
}

export function SetupGuideModal({
  isOpen,
  onClose,
  unraidHost,
}: SetupGuideModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const dockerRunSnippet = `# From the folder that contains the Dockerfile
docker build -t unraid-container-dashboard .

docker run -d \\
  --name=unraid-container-dashboard \\
  --label net.unraid.docker.webui='http://[IP]:[PORT:3000]/' \\
  --label net.unraid.docker.icon='https://raw.githubusercontent.com/fitzf00l/harbor/main/public/harbor.png' \\
  -p 8473:3000 \\
  -v /var/run/docker.sock:/var/run/docker.sock \\
  -v /var/lib/docker/unraid/images:/unraid-icons:ro \\
  -v /mnt/user/appdata/harbor:/config \\
  -v /mnt/cache/appdata/DockerImageConfig/sonarr/config:/integrations/sonarr:ro \\
  -v /mnt/cache/appdata/DockerImageConfig/radarr/config:/integrations/radarr:ro \\
  -v /mnt/cache/appdata/DockerImageConfig/chaptarr/config:/integrations/chaptarr:ro \\
  -v /mnt/cache/appdata/DockerImageConfig/seerr/config:/integrations/seerr:ro \\
  -e UNRAID_HOST=${unraidHost || '192.168.0.180'} \\
  -e TZ=America/Los_Angeles \\
  --restart unless-stopped \\
  unraid-container-dashboard`;

  const dockerComposeSnippet = `services:
  harbor:
    image: unraid-container-dashboard
    container_name: unraid-container-dashboard
    ports:
      - "8473:3000"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - /var/lib/docker/unraid/images:/unraid-icons:ro
      - /mnt/user/appdata/harbor:/config
      - /mnt/cache/appdata/DockerImageConfig/sonarr/config:/integrations/sonarr:ro
      - /mnt/cache/appdata/DockerImageConfig/radarr/config:/integrations/radarr:ro
      - /mnt/cache/appdata/DockerImageConfig/chaptarr/config:/integrations/chaptarr:ro
      - /mnt/cache/appdata/DockerImageConfig/seerr/config:/integrations/seerr:ro
    environment:
      - UNRAID_HOST=${unraidHost || '192.168.0.180'}
      - TZ=America/Los_Angeles
      - NODE_ENV=production
    labels:
      - net.unraid.docker.webui=http://[IP]:[PORT:3000]/
    restart: unless-stopped`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-2xl rounded-2xl glass-panel bg-slate-900/95 border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-950/60 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold text-slate-100">
              Unraid Setup & Deployment Guide
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 space-y-6 text-sm text-slate-300 max-h-[75vh] overflow-y-auto">
          {/* Quick Explanation */}
          <div className="p-4 rounded-xl bg-cyan-950/30 border border-cyan-800/40 text-cyan-200 flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-cyan-100 mb-1">
                How it connects to your Unraid containers
              </p>
              <p className="text-xs text-cyan-300/80 leading-relaxed">
                Mount <code className="bg-cyan-950 px-1 py-0.5 rounded text-cyan-200">/var/run/docker.sock</code> so Harbor can read live container status and start, stop, or restart containers. Login is optional and stays off unless you enable it in Settings.
              </p>
            </div>
          </div>

          {/* Option 1: Docker Run */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-200 flex items-center gap-2 text-xs uppercase tracking-wider">
                <Terminal className="w-4 h-4 text-orange-400" />
                Option 1: Unraid Terminal (1-Click Run)
              </span>
              <button
                onClick={() => handleCopy(dockerRunSnippet, 'run')}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-400 transition-colors"
              >
                {copiedKey === 'run' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'run' ? 'Copied!' : 'Copy Command'}</span>
              </button>
            </div>
            <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-cyan-300 overflow-x-auto whitespace-pre">
              {dockerRunSnippet}
            </pre>
          </div>

          {/* Option 2: Docker Compose */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-200 flex items-center gap-2 text-xs uppercase tracking-wider">
                <Layers className="w-4 h-4 text-indigo-400" />
                Option 2: Docker Compose Plugin
              </span>
              <button
                onClick={() => handleCopy(dockerComposeSnippet, 'compose')}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-400 transition-colors"
              >
                {copiedKey === 'compose' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'compose' ? 'Copied!' : 'Copy YAML'}</span>
              </button>
            </div>
            <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs text-indigo-300 overflow-x-auto whitespace-pre">
              {dockerComposeSnippet}
            </pre>
          </div>

          {/* Option 3: Remote Docker TCP Socket */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
            <h4 className="font-semibold text-slate-200 text-xs uppercase tracking-wider">
              Running outside Unraid (e.g., from your PC or Mac)?
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Run Harbor on the Unraid server and mount the local Docker socket. A remote TCP Docker port is not required.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end px-6 py-4 bg-slate-950/60 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors"
          >
            Got it, close
          </button>
        </div>
      </div>
    </div>
  );
}
