'use client';

import React, { useEffect, useState } from 'react';

interface ContainerIconProps {
  name: string;
  iconUrl: string;
  accentColor?: string;
  dimmed?: boolean;
  className?: string;
}

export function ContainerIcon({
  name,
  iconUrl,
  accentColor,
  dimmed = false,
  className = 'h-full w-full object-contain',
}: ContainerIconProps) {
  const [failed, setFailed] = useState(false);
  const letter = (name.match(/[a-z0-9]/i)?.[0] || '?').toUpperCase();

  useEffect(() => {
    setFailed(false);
  }, [iconUrl]);

  if (failed || !iconUrl) {
    return (
      <span
        className={`flex h-full w-full items-center justify-center font-semibold leading-none ${dimmed ? 'opacity-40' : ''}`}
        style={{ color: accentColor || '#7dd3fc', fontSize: '1.25rem' }}
      >
        {letter}
      </span>
    );
  }

  return (
    <img
      src={iconUrl}
      alt=""
      draggable={false}
      loading="lazy"
      className={`${className} pointer-events-none ${dimmed ? 'opacity-40 grayscale' : ''}`}
      onError={() => setFailed(true)}
    />
  );
}
