import { useLocation } from 'react-router-dom';
import { Menu, Circle, LogOut } from 'lucide-react';
import { ALL_NAV_ITEMS } from './navConfig';
import { useConnectionStatus } from '../../context/ConnectionStatusContext';
import { useAuth } from '../../context/AuthContext';

function currentTitle(pathname: string): string {
  const match = ALL_NAV_ITEMS.find((item) => (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)));
  return match?.title ?? 'Tsion ERP';
}

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const { pathname } = useLocation();
  const { isConnected } = useConnectionStatus();
  const { user, logout } = useAuth();

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-bg-primary border-b border-border-tertiary shadow-sm shrink-0 z-10">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          onClick={onMenuClick}
          aria-label="Open menu"
          className="md:hidden h-9 w-9 rounded-md bg-bg-secondary text-text-primary flex items-center justify-center"
        >
          <Menu size={18} />
        </button>
        <div className="text-[14px] font-semibold text-text-primary truncate">{currentTitle(pathname)}</div>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium whitespace-nowrap ${
            isConnected ? 'bg-success-bg text-success-text' : 'bg-warning-bg text-warning-text'
          }`}
        >
          <Circle size={7} fill="currentColor" strokeWidth={0} />
          {isConnected ? 'Connected' : 'Reconnecting…'}
        </span>
        {user && (
          <div className="flex items-center gap-2 pl-3 border-l border-border-tertiary">
            <div className="h-7 w-7 rounded-full bg-brand-700 text-white flex items-center justify-center text-[11px] font-semibold shrink-0">
              {(user.name || user.email).slice(0, 1).toUpperCase()}
            </div>
            <span className="hidden sm:inline text-[12px] text-text-secondary max-w-[140px] truncate" title={user.email}>
              {user.name || user.email}
            </span>
            <button
              onClick={() => logout()}
              aria-label="Log out"
              title="Log out"
              className="h-7 w-7 flex items-center justify-center rounded-md text-text-tertiary hover:bg-bg-secondary hover:text-danger-text"
            >
              <LogOut size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
