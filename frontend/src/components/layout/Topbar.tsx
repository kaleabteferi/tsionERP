import { useLocation } from 'react-router-dom';
import { Menu, LogOut } from 'lucide-react';
import { ALL_NAV_ITEMS } from './navConfig';
import { useConnectionStatus } from '../../context/ConnectionStatusContext';
import { useAuth } from '../../context/AuthContext';
import { fmtEthiopian } from '../../lib/ethiopianDate';

function currentTitle(pathname: string): string {
  const match = ALL_NAV_ITEMS.find((item) => (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)));
  return match?.title ?? 'Tsion ERP';
}

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const { pathname } = useLocation();
  const { isConnected } = useConnectionStatus();
  const { user, logout } = useAuth();
  const now = new Date();
  const gregorian = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <header className="flex items-center justify-between gap-3 px-4 md:px-6 h-[60px] bg-bg-primary border-b border-border-tertiary shrink-0 z-10">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onMenuClick}
          aria-label="Open menu"
          className="md:hidden h-9 w-9 -ml-1 rounded-md text-text-primary hover:bg-bg-secondary flex items-center justify-center"
        >
          <Menu size={19} />
        </button>
        <h1 className="text-[17px] font-semibold text-text-primary truncate tracking-[-0.015em]">{currentTitle(pathname)}</h1>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <div className="hidden lg:block text-right leading-tight">
          <div className="text-[12px] text-text-primary">{gregorian}</div>
          <div className="text-[11.5px] text-text-tertiary">{fmtEthiopian(now)}</div>
        </div>

        <span
          className="inline-flex items-center gap-1.5 text-[12px] text-text-secondary"
          title={isConnected ? 'Connected to the server' : 'Trying to reconnect'}
        >
          <span className={`h-2 w-2 rounded-full ${isConnected ? 'bg-success-text' : 'bg-warning-text animate-pulse'}`} />
          <span className="hidden sm:inline">{isConnected ? 'Online' : 'Reconnecting'}</span>
        </span>

        {user && (
          <div className="flex items-center gap-2 pl-4 border-l border-border-tertiary">
            <div className="h-8 w-8 rounded-full bg-brand-100 text-brand-800 flex items-center justify-center text-[12px] font-semibold shrink-0">
              {(user.name || user.email).slice(0, 1).toUpperCase()}
            </div>
            <span className="hidden sm:inline text-[12.5px] text-text-secondary max-w-[140px] truncate" title={user.email}>
              {user.name || user.email}
            </span>
            <button
              onClick={() => logout()}
              aria-label="Sign out"
              title="Sign out"
              className="h-8 w-8 flex items-center justify-center rounded-md text-text-tertiary hover:bg-bg-secondary hover:text-danger-text"
            >
              <LogOut size={15} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
