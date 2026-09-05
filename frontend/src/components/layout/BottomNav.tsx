import { NavLink } from 'react-router-dom';
import { BOTTOM_NAV_ITEMS } from './navConfig';

export function BottomNav() {
  return (
    <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-bg-primary border-t border-border-tertiary shadow-[0_-2px_12px_rgba(28,21,18,0.06)] flex">
      {BOTTOM_NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          className={({ isActive }) =>
            `flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] ${
              isActive ? 'text-brand-700 font-medium' : 'text-text-secondary'
            }`
          }
        >
          {({ isActive }) => (
            <>
              <item.icon size={18} strokeWidth={isActive ? 2.25 : 2} />
              {item.label}
            </>
          )}
        </NavLink>
      ))}
    </div>
  );
}
