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
    <div className="flex h-dvh overflow-hidden bg-bg-tertiary">
      {menuOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/30 md:hidden"
          onClick={() => setMenuOpen(false)}
          aria-hidden="true"
        />
      )}
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar onMenuClick={() => setMenuOpen(true)} />
        {!isConnected && (
          <div className="flex items-center gap-2 px-4 py-2 bg-warning-bg text-warning-text text-[12px] font-medium border-b border-warning-border">
            <WifiOff size={14} className="shrink-0" />
            Can't reach the Tsion ERP server — retrying in the background. Your data is safe; changes made now may not save.
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-4 pb-20 md:pb-4">
          <Outlet />
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
