import { Link, NavLink, useLocation } from 'react-router';
import logo from '../assets/logo-light.png';
import { useSession } from '../lib/session.ts';
import { navigation } from './navigation.ts';

export function Sidebar() {
  const { pathname } = useLocation();
  const { role } = useSession().me;
  return (
    <nav aria-label="Menyja kryesore" className="flex h-full flex-col overflow-y-auto bg-navy text-white">
      <Link to="/" className="flex h-20 shrink-0 items-center border-b border-white/10 px-5">
        <img src={logo} alt="Energo Sys, paneli" width={84} className="h-auto" />
      </Link>
      <ul className="py-3">
        {navigation.filter((item) => !item.adminOnly || role === 'admin').map(({ to, label, icon: Icon, children }) => {
          const isOpen = to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);
          return (
            <li key={to}>
              <Link
                to={to}
                aria-current={pathname === to ? 'page' : undefined}
                className={`flex min-h-11 items-center gap-3 border-l-3 px-4 outline-offset-[-2px] transition-colors focus-visible:outline-white ${isOpen ? 'border-[#079af9] bg-navy-soft font-semibold' : 'border-transparent text-white/85 hover:bg-white/5 hover:text-white'}`}
              >
                <Icon size={18} aria-hidden />
                {label}
              </Link>
              {isOpen && children && (
                <ul className="bg-black/15 py-2">
                  {children.map((child) => (
                    <li key={child.to}>
                      <NavLink
                        to={child.to}
                        end
                        className={({ isActive }) =>
                          `flex min-h-9 max-lg:min-h-11 items-center pr-4 pl-[3.2rem] text-sm outline-offset-[-2px] focus-visible:outline-white ${isActive ? 'font-semibold text-white' : 'text-white/75 hover:text-white'}`
                        }
                      >
                        {child.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
