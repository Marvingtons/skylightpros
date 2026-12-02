'use client';
import { createContext, useContext, useState } from 'react';

type UI = { menuOpen: boolean; setMenuOpen: (v: boolean) => void };
const Ctx = createContext<UI>({ menuOpen: false, setMenuOpen: () => {} });

export function UIProvider({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return <Ctx.Provider value={{ menuOpen, setMenuOpen }}>{children}</Ctx.Provider>;
}

export const useUI = () => useContext(Ctx);

/** Pages whose first section is dark (header text starts cream). */
// Home's hero footage is pale plaster, so its header uses ink text
export const isDarkHeroPath = (path: string) => /^\/projects\/[^/]+$/.test(path);
