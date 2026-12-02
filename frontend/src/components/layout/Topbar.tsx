import { useLocation } from 'react-router-dom';
import { Menu, Monitor, Moon, Sun } from 'lucide-react';
import { ALL_NAV_ITEMS } from './navConfig';
import { useConnectionStatus } from '../../context/ConnectionStatusContext';
import { fmtEthiopian } from '../../lib/ethiopianDate';
import { useTheme, type ThemeChoice } from '../../lib/theme';

function currentTitle(pathname: string): string {
  const match = ALL_NAV_ITEMS.find((item) => (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to)));
  return match?.title ?? 'Tsion ERP';
}

const SYNC_LABELS = {
  loading: { label: 'Loading', dot: 'bg-warning-text animate-pulse', title: 'Loading data from GitHub' },
  synced: { label: 'Saved', dot: 'bg-success-text', title: 'All changes are saved to GitHub' },
  saving: { label: 'Saving', dot: 'bg-warning-text animate-pulse', title: 'Saving to GitHub' },
  offline: { label: 'Offline', dot: 'bg-danger-text animate-pulse', title: "Can't reach GitHub. Showing the last saved copy; changes can't be saved until you're back online." },
  local: { label: 'This device only', dot: 'bg-warning-text', title: 'No GitHub storage configured: data is kept in this browser only' },
} as const;

const THEMES: Record<ThemeChoice, { icon: typeof Sun; label: string; next: ThemeChoice }> = {
  light: { icon: Sun, label: 'Light', next: 'dark' },
  dark: { icon: Moon, label: 'Dark', next: 'system' },
  system: { icon: Monitor, label: 'Auto', next: 'light' },
};

function ThemeToggle() {
  const [choice, setChoice] = useTheme();
  const { icon: Icon, label, next } = THEMES[choice];
  return (
    <button
      type="button"
      onClick={() => setChoice(next)}
      title={`Theme: ${label}${choice === 'system' ? ' (follows this device)' : ''}. Click for ${THEMES[next].label}.`}
      aria-label={`Theme: ${label}. Switch to ${THEMES[next].label}`}
      className="h-9 inline-flex items-center gap-1.5 rounded-md px-2 text-[12px] text-text-secondary hover:bg-bg-secondary hover:text-text-primary"
    >
      <Icon size={16} />
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

export function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const { pathname } = useLocation();
  const { status } = useConnectionStatus();
  const sync = SYNC_LABELS[status];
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

        <span className="inline-flex items-center gap-1.5 text-[12px] text-text-secondary" title={sync.title}>
          <span className={`h-2 w-2 rounded-full ${sync.dot}`} />
          <span className="hidden sm:inline">{sync.label}</span>
        </span>

        <ThemeToggle />
      </div>
    </header>
  );
}
