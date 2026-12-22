'use client';

import React, { useState } from 'react';
import { assetPath } from '@/lib/demo/public-demo';

export function LoginScreen({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || 'Login failed');
      onLoggedIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl glass-panel border border-slate-800 bg-slate-900/90 p-6 space-y-4">
        <div className="flex items-center gap-3">
          <img src={assetPath('/harbor.png')} alt="" className="h-10 w-10 rounded-xl" />
          <div>
            <h1 className="text-lg font-bold text-white">Harbor</h1>
            <p className="text-xs text-slate-400">Login is required on this server.</p>
          </div>
        </div>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoFocus
          placeholder="Password"
          className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 text-sm focus:border-cyan-500/60 focus:outline-none"
        />
        {error && <p className="text-xs text-amber-300">{error}</p>}
        <button
          type="submit"
          disabled={busy || !password}
          className="w-full px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-sm font-semibold"
        >
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
