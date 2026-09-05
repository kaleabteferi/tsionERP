import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { BASE_URL } from '../api/client';

const HEARTBEAT_INTERVAL_MS = 15_000;
const FAILURES_BEFORE_DOWN = 2; // don't flag a single transient blip

interface ConnectionStatusValue {
  isConnected: boolean;
}

const ConnectionStatusContext = createContext<ConnectionStatusValue>({ isConnected: true });

export function ConnectionStatusProvider({ children }: { children: ReactNode }) {
  const [isConnected, setIsConnected] = useState(true);

  useEffect(() => {
    let failures = 0;
    let cancelled = false;

    async function ping() {
      try {
        const res = await fetch(`${BASE_URL}/health`, { credentials: 'include' });
        if (!res.ok) throw new Error('unhealthy');
        failures = 0;
        if (!cancelled) setIsConnected(true);
      } catch {
        failures += 1;
        if (!cancelled && failures >= FAILURES_BEFORE_DOWN) setIsConnected(false);
      }
    }

    ping();
    const interval = setInterval(ping, HEARTBEAT_INTERVAL_MS);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  return <ConnectionStatusContext.Provider value={{ isConnected }}>{children}</ConnectionStatusContext.Provider>;
}

export function useConnectionStatus(): ConnectionStatusValue {
  return useContext(ConnectionStatusContext);
}
