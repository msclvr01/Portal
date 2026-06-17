import { NavLink } from 'react-router-dom';
import { LayoutDashboard, ShoppingCart, Users, Calendar, FileText, Shield, LogOut } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { toast } from 'sonner';

export function Sidebar() {
  const { logout, user } = useAppContext();

  const handleLogout = () => {
    logout();
    toast.success('Logged out successfully');
  };

  const links = [
    { to: '/', label: 'Overview', icon: LayoutDashboard },
    { to: '/procurement', label: 'Procurement', icon: ShoppingCart },
    { to: '/payroll', label: 'Payroll', icon: Users },
    { to: '/schedule', label: 'Schedule', icon: Calendar },
    { to: '/reports', label: 'Reports', icon: FileText },
  ];

  if (user?.role === 'Admin') {
    links.push({ to: '/access', label: 'User Access', icon: Shield });
  }

  return (
    <aside className="w-64 bg-slate-900 text-white flex flex-col h-full shrink-0">
      <div className="h-16 flex items-center px-6 border-b border-slate-800 shrink-0">
        <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
          <span className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center text-sm">PM</span>
          ProMonitor
        </h1>
      </div>
      <div className="flex-1 py-6 px-4 space-y-1 overflow-y-auto">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {link.label}
            </NavLink>
          );
        })}
      </div>
      <div className="p-4 border-t border-slate-800 shrink-0">
        <div className="flex items-center gap-3 mb-4 px-2">
          <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center font-semibold text-xs shrink-0">
            {user?.name.charAt(0)}
          </div>
          <div className="text-sm overflow-hidden whitespace-nowrap">
            <div className="font-medium truncate" title={user?.name}>{user?.name}</div>
            <div className="text-xs text-slate-400 truncate" title={user?.role}>{user?.role}</div>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}

