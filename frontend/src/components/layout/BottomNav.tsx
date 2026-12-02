import { NavLink } from 'react-router-dom';
import { BOTTOM_NAV_ITEMS } from './navConfig';

export function BottomNav() {
  return (
    <nav
      aria-label="Quick"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-bg-primary/95 backdrop-blur border-t border-border-tertiary flex px-1 pb-[env(safe-area-inset-bottom)]"
    >
      {BOTTOM_NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          className={({ isActive }) =>
            `flex-1 flex flex-col items-center justify-center gap-1 pt-2 pb-1.5 text-[10.5px] ${
              isActive ? 'text-brand-700 font-semibold' : 'text-text-tertiary'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span className={`h-7 w-12 rounded-full flex items-center justify-center transition-colors ${isActive ? 'bg-brand-100' : ''}`}>
                <item.icon size={18} strokeWidth={isActive ? 2.2 : 1.8} />
              </span>
              {item.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
