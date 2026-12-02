import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { BottomNav } from './BottomNav';
import { Topbar } from './Topbar';
import { useConnectionStatus } from '../../context/ConnectionStatusContext';

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const { isConnected } = useConnectionStatus();

  // Close the mobile sidebar on every navigation.
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div className={`flex h-dvh overflow-hidden ${pathname === '/' ? 'bg-[#f2f3f0] dark:bg-bg-tertiary' : 'bg-bg-tertiary'}`}>
      {menuOpen && (
        <div
          className="fixed inset-0 z-30 bg-surface-900/40 backdrop-blur-[1px] md:hidden"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar onMenuClick={() => setMenuOpen(true)} />
        {!isConnected && (
          <div role="status" className="flex items-center gap-2 px-4 md:px-6 py-2 bg-warning-bg text-warning-text text-[12.5px] font-medium border-b border-warning-border">
            <WifiOff size={14} className="shrink-0" />
            Can't reach the server. Retrying in the background. Saved data is safe, but new changes may not save until the connection returns.
          </div>
        )}
        <main className="flex-1 overflow-y-auto px-4 pt-5 pb-24 md:px-6 md:pt-6 md:pb-8 xl:px-9">
          <div className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
