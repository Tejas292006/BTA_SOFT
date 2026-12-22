import React, { createContext, useContext } from 'react';
import type { F2OpenRequest } from '../config/navigation';

export interface F2ContextValue {
  openF2Master: (request: F2OpenRequest) => void;
}

export const F2MasterContext = createContext<F2ContextValue>({
  openF2Master: () => {
    // No-op fallback outside F2Provider
  },
});

export const F2Provider: React.FC<{
  openF2Master: (request: F2OpenRequest) => void;
  children: React.ReactNode;
}> = ({ openF2Master, children }) => (
  <F2MasterContext.Provider value={{ openF2Master }}>
    {children}
  </F2MasterContext.Provider>
);

export function useF2Navigation(): F2ContextValue {
  return useContext(F2MasterContext);
}
