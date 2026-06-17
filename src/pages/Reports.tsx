import { useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { ConfirmDialog } from '../components/ui/Modal';
import { FileText, Download, TrendingUp, Users, ShoppingCart, Trash2, Loader2 } from 'lucide-react';
import { Report } from '../types';
import { toast } from 'sonner';
import Papa from 'papaparse';
import { formatDate, formatCurrency } from '../lib/utils';

export function Reports() {
  const { selectedProject, state, updateState, logActivity, user } = useAppContext();
  
  const [generatingType, setGeneratingType] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  if (!selectedProject) return null;

  const records = state.reports.filter(r => r.projectId === selectedProject.id).sort((a,b) => new Date(b.generatedDate).getTime() - new Date(a.generatedDate).getTime());

  const handleGenerate = async (typeStr: string, typeCode: string) => {
    setGeneratingType(typeStr);

    try {
      const { supabase } = await import('../lib/supabase');
      
      const title = `${typeStr} - ${selectedProject.name}`;
      const genDate = new Date().toISOString();
      const genBy = user?.name || 'Unknown';

      const { data, error } = await supabase.from('reports').insert({
        project_id: selectedProject.id,
        title: title,
        type: typeCode,
        generated_date: genDate,
        generated_by: genBy,
        format: 'CSV'
      }).select().single();

      if (error) {
        console.error('Supabase insert error [reports]:', error);
        toast.error(`Failed to generate report: ${error.message}`);
        setGeneratingType(null);
        return;
      }

      const newReport: Report = {
        id: data.id,
        projectId: data.project_id,
        title: data.title,
        type: data.type as Report['type'],
        generatedBy: data.generated_by,
        generatedDate: data.generated_date,
        format: data.format as Report['format']
      };
      
      updateState(s => ({
        ...s,
        reports: [newReport, ...s.reports]
      }));

      logActivity(`Generated ${typeStr}`, 'Report', newReport.id, newReport.title);
      toast.success(`${typeStr} generated successfully!`);
      setGeneratingType(null);
    } catch (err) {
      console.error('Unexpected error:', err);
      toast.error('An unexpected error occurred.');
      setGeneratingType(null);
    }
  };

  const handleDelete = async () => {
    if (!isDeleting) return;
    const report = records.find(r => r.id === isDeleting);
    
    try {
      const { supabase } = await import('../lib/supabase');
      const { error } = await supabase.from('reports').delete().eq('id', isDeleting);

      if (error) {
        console.error('Supabase delete error [reports]:', error);
        toast.error(`Failed to delete report: ${error.message}`);
        setIsDeleting(null);
        return;
      }

      updateState(s => ({
        ...s,
        reports: s.reports.filter(r => r.id !== isDeleting)
      }));

      logActivity('Deleted report', 'Report', isDeleting, report?.title);
      toast.success('Report deleted successfully');
      setIsDeleting(null);
    } catch (err) {
      console.error('Unexpected error:', err);
      toast.error('An unexpected error occurred.');
      setIsDeleting(null);
    }
  };

  const handleDownload = (report: Report) => {
    let dataToExport: any[] = [];
    let filename = '';

    if (report.type === 'Summary') {
       const tasks = state.tasks.filter(t => t.projectId === report.projectId);
       const procurements = state.procurements.filter(p => p.projectId === report.projectId);
       const payrolls = state.payrolls.filter(p => p.projectId === report.projectId);
       
       dataToExport = [{
         'Project Name': selectedProject.name,
         'Status': selectedProject.status,
         'Total Tasks': tasks.length,
         'Completed Tasks': tasks.filter(t => t.status === 'Completed').length,
         'Total Procurement Cost (PHP)': procurements.reduce((acc, curr) => acc + curr.cost, 0).toFixed(2),
         'Total Payroll Cost (PHP)': payrolls.reduce((acc, curr) => acc + curr.totalPay, 0).toFixed(2),
         'Generated On': formatDate(report.generatedDate)
       }];
       filename = `Project_Summary_${selectedProject.name.replace(/\s+/g, '_')}`;
    } 
    else if (report.type === 'Procurement') {
       const procurements = state.procurements.filter(p => p.projectId === report.projectId);
       dataToExport = procurements.map(p => ({
         'Item': p.itemDescription,
         'Supplier': p.supplier,
         'Date': formatDate(p.requestDate),
         'Cost (PHP)': p.cost.toFixed(2),
         'Status': p.status,
         'Payment': p.paymentStatus
       }));
       filename = `Procurement_Report_${selectedProject.name.replace(/\s+/g, '_')}`;
    } 
    else if (report.type === 'Payroll') {
       const payrolls = state.payrolls.filter(p => p.projectId === report.projectId);
       dataToExport = payrolls.map(p => ({
         'Employee': p.employeeName,
         'Role': p.role,
         'Period': p.period,
         'Work Days': p.workDays,
         'Daily Rate (PHP)': p.dailyRate.toFixed(2),
         'Total Pay (PHP)': p.totalPay.toFixed(2)
       }));
       filename = `Payroll_Summary_${selectedProject.name.replace(/\s+/g, '_')}`;
    }

    if (dataToExport.length === 0) {
      toast.error('No data available for this report type.');
      return;
    }

    const csvStr = Papa.unparse(dataToExport);
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.setAttribute('download', `${filename}_${report.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Report downloaded');
  };

  const reportTypes = [
    { title: 'Project Summary', typeCode: 'Summary', icon: TrendingUp, color: 'text-indigo-600', bg: 'bg-indigo-50' },
    { title: 'Procurement Report', typeCode: 'Procurement', icon: ShoppingCart, color: 'text-blue-600', bg: 'bg-blue-50' },
    { title: 'Payroll Summary', typeCode: 'Payroll', icon: Users, color: 'text-emerald-600', bg: 'bg-emerald-50' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">Reports Generator</h2>
        <p className="text-slate-500">Generate and download reports for {selectedProject.name}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {reportTypes.map((rt, i) => (
          <Card key={i} className="hover:border-indigo-200 transition-colors group border-slate-200/60 shadow-sm relative overflow-hidden">
             {generatingType === rt.title && (
               <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] flex items-center justify-center z-10 transition-all">
                 <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
               </div>
             )}
            <div className="p-6 flex flex-col items-center text-center space-y-4">
              <div className={`w-14 h-14 rounded-full flex items-center justify-center ${rt.bg} group-hover:scale-110 transition-transform duration-300`}>
                <rt.icon className={`w-7 h-7 ${rt.color}`} />
              </div>
              <div>
                <h3 className="font-semibold text-slate-800">{rt.title}</h3>
                <p className="text-xs text-slate-500 mt-1">Export detailed CSV dataset</p>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full mt-2" 
                onClick={() => handleGenerate(rt.title, rt.typeCode)}
                disabled={generatingType !== null}
              >
                Generate Data
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <h3 className="text-lg font-semibold text-slate-800 mb-4">Saved Reports Record</h3>
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Report Title</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Generated By</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.length > 0 ? records.map((record) => (
              <TableRow key={record.id}>
                <TableCell className="font-medium text-slate-900">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate max-w-[200px]" title={record.title}>{record.title}</span>
                  </div>
                </TableCell>
                <TableCell>{record.type}</TableCell>
                <TableCell>{record.generatedBy}</TableCell>
                <TableCell>{formatDate(record.generatedDate)}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-600" onClick={() => handleDownload(record)}>
                      <Download className="w-4 h-4" />
                      <span className="sr-only">Download</span>
                    </Button>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-red-600" onClick={() => setIsDeleting(record.id)}>
                      <Trash2 className="w-4 h-4" />
                      <span className="sr-only">Delete</span>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-slate-500">
                  No reports generated yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>
      
      <ConfirmDialog 
        isOpen={!!isDeleting} 
        onClose={() => setIsDeleting(null)}
        onConfirm={handleDelete}
        title="Delete Report Record"
        description="Are you sure you want to delete this report reference? The actual historic snapshot context will be lost."
        confirmText="Delete Record"
      />
    </div>
  );
}

