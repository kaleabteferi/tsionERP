import { NavLink } from 'react-router-dom';
import { Wheat } from 'lucide-react';
import { NAV_SECTIONS } from './navConfig';

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  return (
    <div
      className={`fixed md:static inset-y-0 left-0 z-40 w-[232px] shrink-0 bg-surface-900 flex flex-col overflow-y-auto transition-transform md:translate-x-0 ${
        open ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div className="px-4 py-4 flex items-center gap-2.5 border-b border-surface-border/70">
        <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-sm shrink-0">
          <Wheat size={16} strokeWidth={2.25} />
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-surface-text truncate">Tsion Rice ERP</div>
          <div className="text-[10px] text-surface-text-tertiary truncate">Distribution & Credit</div>
        </div>
      </div>

      <div className="flex-1 py-2">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label} className="py-2 px-2.5">
            <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-surface-text-tertiary">
              {section.label}
            </div>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `group flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[12.5px] transition-colors ${
                    isActive
                      ? 'bg-brand-700 text-white font-medium shadow-sm'
                      : 'text-surface-text-secondary hover:bg-surface-700 hover:text-surface-text'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon size={15} strokeWidth={2} className={isActive ? 'text-white' : 'text-surface-text-tertiary group-hover:text-surface-text-secondary'} />
                    {item.label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
