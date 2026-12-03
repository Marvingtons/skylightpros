'use client';
import { useEffect } from 'react';
import { placeholderContent } from '@/content/placeholders';

let warned = false;

/** Development only: on load, one console warning listing the placeholder content still in the site. */
export function PlaceholderWarning() {
  useEffect(() => {
    if (warned) return; // StrictMode runs effects twice in development
    warned = true;
    const list = placeholderContent();
    if (list.length) console.warn(`[Skylight Pros] ${list.length} placeholder item(s) — see LAUNCH_CHECKLIST.md:\n` + list.map((l) => '  • ' + l).join('\n'));
  }, []);
  return null;
}
