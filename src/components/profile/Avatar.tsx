import React from 'react';
import type { Profile } from '../../types';

/** Imię i nazwisko z profilu (fallback: samo imię albo e-mail). */
export const pelnaNazwa = (p?: Profile | null): string =>
  [p?.imie, p?.nazwisko].filter(Boolean).join(' ') || p?.email || '';

/** Zdjęcie profilowe albo inicjały na zielonym tle. */
export const Avatar: React.FC<{
  profile?: Profile | null;
  size?: number;
  className?: string;
}> = ({ profile, size = 40, className = '' }) => {
  const inicjaly =
    ((profile?.imie?.[0] ?? '') + (profile?.nazwisko?.[0] ?? '')).toUpperCase() ||
    (profile?.email?.[0] ?? '?').toUpperCase();
  if (profile?.avatar) {
    return (
      <img
        src={profile.avatar}
        alt={pelnaNazwa(profile)}
        style={{ width: size, height: size }}
        className={`rounded-full object-cover shrink-0 ${className}`}
      />
    );
  }
  return (
    <div
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.38) }}
      className={`rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white font-bold flex items-center justify-center shrink-0 ${className}`}
      aria-label={pelnaNazwa(profile)}
    >
      {inicjaly}
    </div>
  );
};
