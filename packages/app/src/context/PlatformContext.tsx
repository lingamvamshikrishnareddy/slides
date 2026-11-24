import React, { createContext, useContext } from 'react';
import type { PlatformAdapter } from '@deckforge/platform';
import { WebPlatformAdapter } from '@deckforge/platform';

const PlatformContext = createContext<PlatformAdapter>(new WebPlatformAdapter());

export const PlatformProvider: React.FC<{
  adapter: PlatformAdapter;
  children: React.ReactNode;
}> = ({ adapter, children }) => {
  return <PlatformContext.Provider value={adapter}>{children}</PlatformContext.Provider>;
};

export function usePlatform(): PlatformAdapter {
  return useContext(PlatformContext);
}
