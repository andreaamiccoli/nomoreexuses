import { NavLink } from 'react-router-dom';
import { CalendarDays, Package, ShoppingCart, Settings } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';

export function BottomNav() {
  const activeShoppingCount =
    useLiveQuery(() => db.shoppingList.where('status').equals('active').count(), [], 0) ?? 0;

  const navItems = [
    { to: '/settimana', label: 'Settimana', icon: CalendarDays },
    { to: '/', label: 'Dispensa', icon: Package, end: true },
    { to: '/lista', label: 'Lista', icon: ShoppingCart, badge: activeShoppingCount },
    { to: '/impostazioni', label: 'Impostazioni', icon: Settings },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-800 bg-zinc-950/95 pb-safe backdrop-blur-md">
      <div className="mx-auto flex max-w-2xl items-center justify-around px-2 py-2">
        {navItems.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `relative flex min-w-[68px] flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                isActive ? 'bg-zinc-800/80 text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`
            }
          >
            <div className="relative">
              <Icon className="h-5 w-5" />
              {typeof badge === 'number' && badge > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold text-zinc-950">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </div>
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
