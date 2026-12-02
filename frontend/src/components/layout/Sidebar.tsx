import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { NAV_SECTIONS } from './navConfig';

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  return (
    <nav
      aria-label="Main"
      className={`fixed md:static inset-y-0 left-0 z-40 w-[225px] shrink-0 border-r border-[#e9ebe6] bg-[#fbfcfa] dark:border-border-tertiary dark:bg-[#141b17] flex flex-col overflow-y-auto transition-transform duration-200 md:translate-x-0 ${
        open ? 'translate-x-0 shadow-lg' : '-translate-x-full'
      }`}
    >
      <div className="px-5 pt-6 pb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#7d2d23] text-lg font-semibold text-[#f1dfaa]">T</div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold text-[#292d28] dark:text-text-primary leading-tight tracking-[-0.03em]">Tsion ERP</div>
          <div className="text-[11.5px] text-[#9a9f96] dark:text-text-tertiary leading-tight mt-0.5">
            Parboiled brown rice
          </div>
        </div>
        <button
          onClick={onNavigate}
          aria-label="Close menu"
          className="md:hidden h-8 w-8 rounded-md text-[#737a6e] hover:bg-[#f1f3ee] dark:text-text-secondary dark:hover:bg-bg-secondary flex items-center justify-center"
        >
          <X size={17} />
        </button>
      </div>

      <div className="flex-1 px-3 pb-6">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label} className="mt-4 first:mt-1">
            <div className="px-3 pb-2 text-[10px] uppercase tracking-[.1em] font-semibold text-[#a9afa5] dark:text-[#6c7871]">{section.label}</div>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `relative flex items-center gap-3 px-3 py-[9px] rounded-xl text-[13px] transition-colors ${
                    isActive
                      ? 'bg-[#e9ede3] text-[#263025] font-semibold dark:bg-[#24311f] dark:text-[#e5ebe6]'
                      : 'text-[#81877d] hover:bg-[#f1f3ee] hover:text-[#343a31] dark:text-[#98a39c] dark:hover:bg-bg-secondary dark:hover:text-text-primary'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon size={16} strokeWidth={isActive ? 2.2 : 1.8} className={isActive ? 'text-[#718b46] dark:text-[#b6cd86]' : 'text-[#a5aba1] dark:text-[#6c7871]'} />
                    {item.label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </div>
    </nav>
  );
}
