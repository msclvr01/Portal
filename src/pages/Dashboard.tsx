import { useAppContext } from '../context/AppContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { FolderKanban, ShoppingBag, Wallet, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { formatCurrency, formatDateTime } from '../lib/utils';
import { useMemo } from 'react';

export function Dashboard() {
  const { selectedProject, state, user, setIsAddProjectModalOpen } = useAppContext();

  const data = useMemo(() => {
    if (!selectedProject) return null;

    const projectTasks = state.tasks.filter(t => t.projectId === selectedProject.id);
    const projectProcurements = state.procurements.filter(p => p.projectId === selectedProject.id);
    const projectPayrolls = state.payrolls.filter(p => p.projectId === selectedProject.id);
    const recentActivities = state.activities
        .filter(a => a.projectId === selectedProject.id)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 5);

    const completedTasks = projectTasks.filter(t => t.status === 'Completed').length;
    const pendingTasks = projectTasks.filter(t => t.status !== 'Completed').length;
    
    // Expenses
    const totalProcurementCost = projectProcurements.reduce((acc, curr) => acc + curr.cost, 0);
    const totalPayrollCost = projectPayrolls.reduce((acc, curr) => acc + curr.totalPay, 0);
    const totalExpenses = totalProcurementCost + totalPayrollCost;
    const pendingProcurements = projectProcurements.filter(p => p.status === 'Pending').length;

    // Real charting: group expenses by month string (YYYY-MM)
    const expenseByMonth: Record<string, number> = {};
    
    projectProcurements.forEach(p => {
       const monthStr = p.requestDate.substring(0, 7); // YYYY-MM
       if (!expenseByMonth[monthStr]) expenseByMonth[monthStr] = 0;
       expenseByMonth[monthStr] += (p.cost || 0);
    });

    projectPayrolls.forEach(p => {
       const monthStr = (p.period || '').substring(0, 7);
       if(monthStr.length === 7) {
         if (!expenseByMonth[monthStr]) expenseByMonth[monthStr] = 0;
         expenseByMonth[monthStr] += (p.totalPay || 0);
       }
    });

    const sortedMonths = Object.keys(expenseByMonth).sort();
    const chartData = sortedMonths.map(month => ({
       name: month,
       exp: expenseByMonth[month]
    }));

    return {
      projectTasks,
      completedTasks,
      pendingTasks,
      totalExpenses,
      pendingProcurements,
      totalProcurements: projectProcurements.length,
      recentActivities,
      chartData
    };
  }, [selectedProject, state]);

  if (!selectedProject || !data) {
    const canCreate = user?.role === 'Admin' || user?.role === 'Project Manager';
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-white rounded-xl border border-slate-200 shadow-sm min-h-[400px]">
        <FolderKanban className="w-16 h-16 text-slate-300 mx-auto mb-4" />
        <h3 className="text-xl font-semibold text-slate-900 mb-2">
          {state.projects.length === 0 ? "No projects yet" : "No Project Selected"}
        </h3>
        <p className="text-slate-500 mb-8 max-w-md">
          {state.projects.length === 0 
            ? "Create your first project to start tracking tasks, managing procurements, and monitoring expenses." 
            : "Please select a project from the top menu or create a new one to view the dashboard."}
        </p>
        
        {state.projects.length === 0 && canCreate && (
          <button 
            onClick={() => setIsAddProjectModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-md font-medium hover:bg-indigo-700 transition-colors shadow-sm"
          >
            Create First Project
          </button>
        )}
      </div>
    );
  }

  const stats = [
    { title: 'Total Tasks', value: data.projectTasks.length, icon: FolderKanban, color: 'text-indigo-600', bg: 'bg-indigo-100' },
    { title: 'Pending Tasks', value: data.pendingTasks, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-100' },
    { title: 'Completed Tasks', value: data.completedTasks, icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-100' },
    { title: 'Total Expenses', value: formatCurrency(data.totalExpenses), icon: Wallet, color: 'text-rose-600', bg: 'bg-rose-100' },
    { title: 'Procurement Requests', value: data.totalProcurements, icon: ShoppingBag, color: 'text-blue-600', bg: 'bg-blue-100' },
    { title: 'Pending Procurements', value: data.pendingProcurements, icon: AlertCircle, color: 'text-orange-600', bg: 'bg-orange-100' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">{selectedProject.name} Dashboard</h2>
        <p className="text-slate-500 mt-1">{selectedProject.description}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {stats.map((stat, i) => (
          <Card key={i}>
            <CardContent className="p-6 flex items-center gap-4">
              <div className={`w-12 h-12 rounded-full shrink-0 flex items-center justify-center ${stat.bg}`}>
                <stat.icon className={`w-6 h-6 ${stat.color}`} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-500 truncate">{stat.title}</p>
                <h4 className="text-2xl font-bold text-slate-800 truncate" title={stat.value.toString()}>{stat.value}</h4>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Expenditure Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              {data.totalExpenses > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.chartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748B', fontSize: 12}} dy={10} />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{fill: '#64748B', fontSize: 12}} 
                      tickFormatter={(val) => `₱${val > 1000 ? (val/1000).toFixed(0) + 'k' : val}`}
                      width={60}
                    />
                    <Tooltip 
                      cursor={{fill: '#F1F5F9'}} 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                      formatter={(val: number) => [formatCurrency(val), 'Expenses']}
                    />
                    <Bar dataKey="exp" name="Expenses (₱)" fill="#4F46E5" radius={[4, 4, 0, 0]} barSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400">
                  No expenditure data available to visualize.
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto">
            {data.recentActivities.length > 0 ? (
              <div className="space-y-6">
                {data.recentActivities.map((activity, i) => (
                  <div key={activity.id} className="flex gap-4">
                    <div className="relative mt-1 shrink-0">
                      <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 ring-4 ring-indigo-50" />
                      {i !== data.recentActivities.length - 1 && <div className="absolute top-3 bottom-[-24px] left-[4px] w-[2px] bg-slate-100" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm text-slate-800 leading-tight">
                        <span className="font-medium text-slate-900">{activity.userName}</span>{' '}
                        {activity.action}
                      </p>
                      {activity.details && <p className="text-xs text-slate-500 truncate mt-0.5">{activity.details}</p>}
                      <p className="text-[11px] text-slate-400 mt-1">{formatDateTime(activity.timestamp)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10 text-slate-500 text-sm">
                No recent activity recorded for this project.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

