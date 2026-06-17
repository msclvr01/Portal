import React, { useState, useMemo } from 'react';
import { useAppContext } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal, ConfirmDialog } from '../components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { Plus, Download, Edit2, Trash2, Eye } from 'lucide-react';
import { formatCurrency } from '../lib/utils';
import { PayrollRecord } from '../types';
import { toast } from 'sonner';
import Papa from 'papaparse';

export function Payroll() {
  const { selectedProject, state, updateState, logActivity, user } = useAppContext();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingRecord, setEditingRecord] = useState<PayrollRecord | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    employeeName: '',
    role: '',
    period: new Date().toISOString().substring(0, 7), // YYYY-MM
    workDays: '',
    dailyRate: '',
    deductions: '',
    status: 'Draft' as PayrollRecord['status']
  });

  if (!selectedProject) return null;

  const records = state.payrolls.filter(p => p.projectId === selectedProject.id);

  const canEdit = user?.role === 'Admin' || user?.role === 'Project Manager' || user?.role === 'Payroll Staff';

  const handleOpenModal = (record?: PayrollRecord) => {
    if (record) {
      setEditingRecord(record);
      setFormData({
        employeeName: record.employeeName,
        role: record.role,
        period: record.period,
        workDays: record.workDays.toString(),
        dailyRate: record.dailyRate.toString(),
        deductions: record.deductions.toString(),
        status: record.status,
      });
    } else {
      setEditingRecord(null);
      setFormData({
        employeeName: '',
        role: '',
        period: new Date().toISOString().substring(0, 7),
        workDays: '',
        dailyRate: '',
        deductions: '0',
        status: 'Draft'
      });
    }
    setIsModalOpen(true);
  };

  const handleView = (record: PayrollRecord) => {
    setEditingRecord(record);
    setIsViewOpen(true);
  };

  // Auto calculate total
  const workDaysVal = Math.max(0, parseFloat(formData.workDays) || 0);
  const dailyRateVal = Math.max(0, parseFloat(formData.dailyRate) || 0);
  const deductionsVal = Math.max(0, parseFloat(formData.deductions) || 0);
  const totalPayCalc = Math.max(0, (workDaysVal * dailyRateVal) - deductionsVal);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.employeeName || !formData.role || !formData.period || formData.workDays === '' || formData.dailyRate === '') {
      toast.error('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);

    try {
      const { supabase } = await import('../lib/supabase');

      if (editingRecord) {
        const { data, error } = await supabase.from('payrolls').update({
          employee_name: formData.employeeName,
          role: formData.role,
          period: formData.period,
          work_days: workDaysVal,
          daily_rate: dailyRateVal,
          deductions: deductionsVal,
          total_pay: totalPayCalc,
          status: formData.status
        }).eq('id', editingRecord.id).select().single();

        if (error) {
          console.error('Supabase update error [payrolls]:', error);
          toast.error(`Failed to update record: ${error.message}`);
          setIsSubmitting(false);
          return;
        }

        updateState(s => ({
          ...s,
          payrolls: s.payrolls.map(p => 
            p.id === editingRecord.id ? { 
              ...p, 
              employeeName: data.employee_name,
              role: data.role,
              period: data.period,
              workDays: Number(data.work_days), 
              dailyRate: Number(data.daily_rate), 
              deductions: Number(data.deductions), 
              totalPay: Number(data.total_pay),
              status: data.status as PayrollRecord['status']
            } : p
          )
        }));
        
        logActivity('Updated payroll record', 'Payroll', editingRecord.id, data.employee_name);
        toast.success('Record updated successfully');
      } else {
        const { data, error } = await supabase.from('payrolls').insert({
          project_id: selectedProject.id,
          employee_name: formData.employeeName,
          role: formData.role,
          period: formData.period,
          work_days: workDaysVal,
          daily_rate: dailyRateVal,
          deductions: deductionsVal,
          total_pay: totalPayCalc,
          status: formData.status
        }).select().single();

        if (error) {
          console.error('Supabase insert error [payrolls]:', error);
          toast.error(`Failed to create record: ${error.message}`);
          setIsSubmitting(false);
          return;
        }

        const newRecord: PayrollRecord = {
          id: data.id,
          projectId: data.project_id,
          employeeName: data.employee_name,
          role: data.role,
          period: data.period,
          workDays: Number(data.work_days),
          dailyRate: Number(data.daily_rate),
          deductions: Number(data.deductions),
          totalPay: Number(data.total_pay),
          status: data.status as PayrollRecord['status']
        };
        updateState(s => ({ ...s, payrolls: [newRecord, ...s.payrolls] }));
        
        logActivity('Created payroll record', 'Payroll', newRecord.id, data.employee_name);
        toast.success('Record created successfully');
      }
      setIsSubmitting(false);
      setIsModalOpen(false);
    } catch (err) {
      console.error('Unexpected error:', err);
      toast.error('An unexpected error occurred.');
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!isDeleting) return;
    const record = records.find(r => r.id === isDeleting);

    try {
      const { supabase } = await import('../lib/supabase');
      const { error } = await supabase.from('payrolls').delete().eq('id', isDeleting);

      if (error) {
        console.error('Supabase delete error [payrolls]:', error);
        toast.error(`Failed to delete record: ${error.message}`);
        setIsDeleting(null);
        return;
      }

      updateState(s => ({
        ...s,
        payrolls: s.payrolls.filter(p => p.id !== isDeleting)
      }));
      
      logActivity('Deleted payroll record', 'Payroll', isDeleting, record?.employeeName);
      toast.success('Record deleted successfully');
      setIsDeleting(null);
    } catch (err) {
      console.error('Unexpected error:', err);
      toast.error('An unexpected error occurred.');
      setIsDeleting(null);
    }
  };

  const handleExportCSV = () => {
    if (records.length === 0) {
      toast.error('No records available to export');
      return;
    }
    const csvData = records.map(r => ({
      'Employee Name': r.employeeName,
      'Role': r.role,
      'Period': r.period,
      'Work Days': r.workDays,
      'Daily Rate (PHP)': r.dailyRate,
      'Deductions (PHP)': r.deductions,
      'Total Pay (PHP)': r.totalPay,
      'Status': r.status
    }));

    const csvStr = Papa.unparse(csvData);
    const blob = new Blob([csvStr], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.setAttribute('download', `payroll_${selectedProject.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('CSV exported successfully');
    logActivity('Exported payroll records', 'Report', undefined, 'CSV format');
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Paid': return <Badge variant="success">Paid</Badge>;
      case 'Approved': return <Badge variant="info">Approved</Badge>;
      case 'Draft': return <Badge variant="warning">Draft</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Payroll Management</h2>
          <p className="text-slate-500">Manage employee salaries and records for {selectedProject.name}</p>
        </div>
        <div className="flex gap-3 w-full sm:w-auto">
          <Button variant="outline" className="gap-2 flex-1 sm:flex-none" onClick={handleExportCSV}>
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Export</span> CSV
          </Button>
          {canEdit && (
            <Button className="gap-2 flex-1 sm:flex-none" onClick={() => handleOpenModal()}>
              <Plus className="w-4 h-4" />
              New Entry
            </Button>
          )}
        </div>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee Name</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Period</TableHead>
              <TableHead className="text-right">Work Days</TableHead>
              <TableHead className="text-right">Daily Rate</TableHead>
              <TableHead className="text-right">Total Pay</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.length > 0 ? records.map((record) => (
              <TableRow key={record.id}>
                <TableCell className="font-medium text-slate-900">{record.employeeName}</TableCell>
                <TableCell className="text-slate-500">{record.role}</TableCell>
                <TableCell>{record.period}</TableCell>
                <TableCell className="text-right">{record.workDays}</TableCell>
                <TableCell className="text-right">{formatCurrency(record.dailyRate)}</TableCell>
                <TableCell className="text-right font-medium text-slate-900 bg-slate-50/50">{formatCurrency(record.totalPay)}</TableCell>
                <TableCell>{getStatusBadge(record.status)}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1 sm:gap-2">
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-600" onClick={() => handleView(record)}>
                      <Eye className="w-4 h-4" />
                      <span className="sr-only">View</span>
                    </Button>
                    {canEdit && (
                      <>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-600" onClick={() => handleOpenModal(record)}>
                          <Edit2 className="w-4 h-4" />
                          <span className="sr-only">Edit</span>
                        </Button>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-red-600" onClick={() => setIsDeleting(record.id)}>
                          <Trash2 className="w-4 h-4" />
                          <span className="sr-only">Delete</span>
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-slate-500">
                  No payroll entries found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Modal isOpen={isModalOpen} onClose={() => !isSubmitting && setIsModalOpen(false)} title={editingRecord ? 'Edit Payroll Record' : 'New Payroll Entry'} className="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Employee Name" required value={formData.employeeName} onChange={e => setFormData({...formData, employeeName: e.target.value})} placeholder="Full Name" disabled={isSubmitting} />
            <Input label="Role / Position" required value={formData.role} onChange={e => setFormData({...formData, role: e.target.value})} placeholder="e.g. Foreman" disabled={isSubmitting} />
            <Input label="Payroll Period" type="month" required value={formData.period} onChange={e => setFormData({...formData, period: e.target.value})} disabled={isSubmitting} />
            <Select 
              label="Status" 
              value={formData.status} 
              onChange={e => setFormData({...formData, status: e.target.value as any})}
              options={[
                { label: 'Draft', value: 'Draft' },
                { label: 'Approved', value: 'Approved' },
                { label: 'Paid', value: 'Paid' },
              ]}
              disabled={isSubmitting}
            />
            <div className="sm:col-span-2 border-t border-slate-100 pt-4 mt-2">
              <h4 className="font-semibold text-slate-800 mb-3 text-sm">Compensation Details</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input label="Work Days" type="number" step="0.5" min="0" required value={formData.workDays} onChange={e => setFormData({...formData, workDays: e.target.value})} placeholder="0" disabled={isSubmitting} />
                <Input label="Daily Rate (PHP)" type="number" step="0.01" min="0" required value={formData.dailyRate} onChange={e => setFormData({...formData, dailyRate: e.target.value})} placeholder="0.00" disabled={isSubmitting} />
                <Input label="Deductions (PHP)" type="number" step="0.01" min="0" value={formData.deductions} onChange={e => setFormData({...formData, deductions: e.target.value})} placeholder="0.00" disabled={isSubmitting} />
              </div>
            </div>
          </div>
          
          <div className="bg-slate-50 p-4 rounded-md border border-slate-200 flex justify-between items-center mt-6">
            <span className="font-medium text-slate-700">Calculated Total Pay:</span>
            <span className="text-xl font-bold text-slate-900">{formatCurrency(totalPayCalc)}</span>
          </div>
          
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : (editingRecord ? 'Save Changes' : 'Create Entry')}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={isViewOpen} onClose={() => setIsViewOpen(false)} title="Payroll Details" className="max-w-md">
        {editingRecord && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{editingRecord.employeeName}</h3>
                <p className="text-sm text-slate-500">{editingRecord.role}</p>
              </div>
              {getStatusBadge(editingRecord.status)}
            </div>
            <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm py-2">
              <div>
                <p className="text-slate-500 mb-1">Period</p>
                <p className="font-medium text-slate-900">{editingRecord.period}</p>
              </div>
              <div>
                <p className="text-slate-500 mb-1">Work Days</p>
                <p className="font-medium text-slate-900">{editingRecord.workDays} days</p>
              </div>
              <div>
                <p className="text-slate-500 mb-1">Daily Rate</p>
                <p className="font-medium text-slate-900">{formatCurrency(editingRecord.dailyRate)}</p>
              </div>
              <div>
                <p className="text-slate-500 mb-1">Gross Pay</p>
                <p className="font-medium text-slate-900">{formatCurrency(editingRecord.workDays * editingRecord.dailyRate)}</p>
              </div>
              <div>
                <p className="text-slate-500 mb-1 text-red-500">Deductions</p>
                <p className="font-medium text-red-600">-{formatCurrency(editingRecord.deductions)}</p>
              </div>
            </div>
            <div className="bg-slate-50 p-4 rounded-md border border-slate-200 flex justify-between items-center mt-4">
              <span className="font-semibold text-slate-700">Net Total Pay</span>
              <span className="text-xl font-bold text-indigo-600">{formatCurrency(editingRecord.totalPay)}</span>
            </div>
            <div className="flex justify-end pt-4">
              <Button onClick={() => setIsViewOpen(false)}>Close</Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog 
        isOpen={!!isDeleting} 
        onClose={() => setIsDeleting(null)}
        onConfirm={handleDelete}
        title="Delete Record"
        description="Are you sure you want to delete this payroll record? This action cannot be undone."
        confirmText="Delete Record"
      />
    </div>
  );
}

