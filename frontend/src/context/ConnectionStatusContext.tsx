import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getStatus, onRemoteChange, onStatus, readDb, refresh, remoteEnabled, type SyncStatus } from '../localApi/store';

// How often to look for changes saved from another device while the app is open.
const REFRESH_INTERVAL_MS = 60_000;

interface ConnectionStatusValue {
  isConnected: boolean;
  status: SyncStatus;
}

const ConnectionStatusContext = createContext<ConnectionStatusValue>({ isConnected: true, status: 'local' });

export function ConnectionStatusProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<SyncStatus>(getStatus());

  useEffect(() => {
    const offStatus = onStatus(setStatus);
    // Another device saved: reload every screen's data.
    const offChange = onRemoteChange(() => { void qc.invalidateQueries(); });
    readDb().catch(() => {});
    if (!remoteEnabled) return () => { offStatus(); offChange(); };

    const tick = () => { if (document.visibilityState === 'visible') void refresh(); };
    const interval = setInterval(tick, REFRESH_INTERVAL_MS);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('online', tick);
    return () => {
      offStatus();
      offChange();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('online', tick);
    };
  }, [qc]);

  return (
    <ConnectionStatusContext.Provider value={{ isConnected: status !== 'offline', status }}>
      {children}
    </ConnectionStatusContext.Provider>
  );
}

export function useConnectionStatus(): ConnectionStatusValue {
  return useContext(ConnectionStatusContext);
}
