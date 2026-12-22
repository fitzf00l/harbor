'use client';

import React, { useState } from 'react';
import { SeerrWidget } from './SeerrWidget';
import { SpokarrWidget } from './SpokarrWidget';

type RequestTab = 'seerr' | 'spokarr';

const TAB_CLASS: Record<RequestTab, string> = {
  seerr: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  spokarr: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
};

export function RequestWidget({
  unraidHost,
  seerrUrl,
  spokarrUrl,
  fill = false,
}: {
  unraidHost: string;
  seerrUrl?: string;
  spokarrUrl?: string;
  fill?: boolean;
}) {
  const [tab, setTab] = useState<RequestTab>('seerr');

  return (
    <section className={`${fill ? 'flex h-full min-h-0 flex-col' : 'glass-card rounded-2xl border border-slate-800/80 p-4 sm:p-5'}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        {!fill && <h2 className="text-sm font-semibold text-slate-100">Requests</h2>}
        <div className="flex flex-wrap gap-2">
          {([
            ['seerr', 'Seerr'],
            ['spokarr', 'Spokarr'],
          ] as Array<[RequestTab, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                tab === id ? TAB_CLASS[id] : 'border-slate-700 bg-slate-900/60 text-slate-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className={`${fill ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : ''} ${tab === 'seerr' ? '' : 'hidden'}`}>
        <SeerrWidget unraidHost={unraidHost} seerrUrl={seerrUrl} embedded fill={fill} />
      </div>
      <div className={`${fill ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : ''} ${tab === 'spokarr' ? '' : 'hidden'}`}>
        <SpokarrWidget unraidHost={unraidHost} spokarrUrl={spokarrUrl} embedded fill={fill} />
      </div>
    </section>
  );
}
