import React, { useState, useMemo } from 'react';
import { useAppContext } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Badge } from '../components/ui/Badge';
import { Modal, ConfirmDialog } from '../components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { Plus, Search, Filter, X, Trash2, Edit2 } from 'lucide-react';
import { formatCurrency, formatDate } from '../lib/utils';
import { ProcurementRecord } from '../types';
import { toast } from 'sonner';

export function Procurement() {
  const { selectedProject, state, updateState, logActivity, user } = useAppContext();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filters, setFilters] = useState({
    status: '',
    paymentStatus: '',
    supplier: '',
  });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ProcurementRecord | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    itemDescription: '',
    supplier: '',
    requestDate: new Date().toISOString().split('T')[0],
    cost: '',
    status: 'Pending' as ProcurementRecord['status'],
    paymentStatus: 'Unpaid' as ProcurementRecord['paymentStatus'],
    remarks: ''
  });

  if (!selectedProject) {
    return <div className="p-8 text-center text-slate-500">Please select a project to view procurements.</div>;
  }

  // Check read-only
  const isReadOnly = user?.role === 'Viewer';
  // Payroll staff can view but not edit procurement by standard RBAC (usually). Let's restrict edits to Admin, PM, Proc Staff.
  const canEdit = user?.role === 'Admin' || user?.role === 'Project Manager' || user?.role === 'Procurement Staff';

  const rawRecords = state.procurements.filter(p => p.projectId === selectedProject.id);

  const filteredRecords = rawRecords.filter((p) => {
    const matchesSearch = 
      p.itemDescription.toLowerCase().includes(searchTerm.toLowerCase()) || 
      p.supplier.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.remarks || '').toLowerCase().includes(searchTerm.toLowerCase());
      
    const matchesStatus = filters.status ? p.status === filters.status : true;
    const matchesPayment = filters.paymentStatus ? p.paymentStatus === filters.paymentStatus : true;
    const matchesSupplier = filters.supplier ? p.supplier.toLowerCase().includes(filters.supplier.toLowerCase()) : true;

    return matchesSearch && matchesStatus && matchesPayment && matchesSupplier;
  });

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const handleOpenModal = (record?: ProcurementRecord) => {
    if (record) {
      setEditingRecord(record);
      setFormData({
        itemDescription: record.itemDescription,
        supplier: record.supplier,
        requestDate: record.requestDate,
        cost: record.cost.toString(),
        status: record.status,
        paymentStatus: record.paymentStatus,
        remarks: record.remarks || ''
      });
    } else {
      setEditingRecord(null);
      setFormData({
        itemDescription: '',
        supplier: '',
        requestDate: new Date().toISOString().split('T')[0],
        cost: '',
        status: 'Pending',
        paymentStatus: 'Unpaid',
        remarks: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.itemDescription || !formData.supplier || !formData.requestDate || !formData.cost) {
      toast.error('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    const newCost = parseFloat(formData.cost);

    try {
      const { supabase } = await import('../lib/supabase');

      if (editingRecord) {
        const { data, error } = await supabase.from('procurements').update({
          item_description: formData.itemDescription,
          supplier: formData.supplier,
          request_date: formData.requestDate,
          cost: newCost,
          status: formData.status,
          payment_status: formData.paymentStatus,
          remarks: formData.remarks
        }).eq('id', editingRecord.id).select().single();

        if (error) {
          console.error('Supabase update error [procurements]:', error);
          toast.error(`Failed to update record: ${error.message}`);
          setIsSubmitting(false);
          return;
        }

        updateState(s => ({
          ...s,
          procurements: s.procurements.map(p => 
            p.id === editingRecord.id ? { 
              ...p, 
              itemDescription: data.item_description,
              supplier: data.supplier,
              requestDate: data.request_date,
              cost: Number(data.cost),
              status: data.status as ProcurementRecord['status'],
              paymentStatus: data.payment_status as ProcurementRecord['paymentStatus'],
              remarks: data.remarks || ''
            } : p
          )
        }));

        logActivity('Updated procurement record', 'Procurement', editingRecord.id, data.item_description);
        toast.success('Record updated successfully');
      } else {
        const { data, error } = await supabase.from('procurements').insert({
          project_id: selectedProject.id,
          item_description: formData.itemDescription,
          supplier: formData.supplier,
          request_date: formData.requestDate,
          cost: newCost,
          status: formData.status,
          payment_status: formData.paymentStatus,
          remarks: formData.remarks
        }).select().single();

        if (error) {
          console.error('Supabase insert error [procurements]:', error);
          toast.error(`Failed to create record: ${error.message}`);
          setIsSubmitting(false);
          return;
        }

        const newRecord: ProcurementRecord = {
          id: data.id,
          projectId: data.project_id,
          itemDescription: data.item_description,
          supplier: data.supplier,
          requestDate: data.request_date,
          cost: Number(data.cost),
          status: data.status as ProcurementRecord['status'],
          paymentStatus: data.payment_status as ProcurementRecord['paymentStatus'],
          remarks: data.remarks || ''
        };
        updateState(s => ({ ...s, procurements: [newRecord, ...s.procurements] }));
        
        logActivity('Created procurement record', 'Procurement', newRecord.id, data.item_description);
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
    const record = rawRecords.find(r => r.id === isDeleting);
    
    try {
      const { supabase } = await import('../lib/supabase');
      const { error } = await supabase.from('procurements').delete().eq('id', isDeleting);

      if (error) {
        console.error('Supabase delete error [procurements]:', error);
        toast.error(`Failed to delete record: ${error.message}`);
        setIsDeleting(null);
        return;
      }

      updateState(s => ({
        ...s,
        procurements: s.procurements.filter(p => p.id !== isDeleting)
      }));

      logActivity('Deleted procurement record', 'Procurement', isDeleting, record?.itemDescription);
      toast.success('Record deleted successfully');
      setIsDeleting(null);
    } catch (err) {
      console.error('Unexpected error:', err);
      toast.error('An unexpected error occurred.');
      setIsDeleting(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Delivered': return <Badge variant="success">Delivered</Badge>;
      case 'Approved': return <Badge variant="info">Approved</Badge>;
      case 'Pending': return <Badge variant="warning">Pending</Badge>;
      case 'Cancelled': return <Badge variant="error">Cancelled</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  const getPaymentBadge = (status: string) => {
    switch (status) {
      case 'Paid': return <Badge variant="success">Paid</Badge>;
      case 'Unpaid': return <Badge variant="error">Unpaid</Badge>;
      case 'Partial': return <Badge variant="warning">Partial</Badge>;
      default: return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Procurement</h2>
          <p className="text-slate-500">Manage purchase requests and suppliers for {selectedProject.name}</p>
        </div>
        {canEdit && (
          <Button className="gap-2 shrink-0" onClick={() => handleOpenModal()}>
            <Plus className="w-4 h-4" />
            New Request
          </Button>
        )}
      </div>

      <Card>
        <div className="p-4 border-b border-slate-100 flex flex-col gap-4 bg-white rounded-t-xl">
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-center w-full">
            <div className="relative w-full sm:max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input 
                placeholder="Search items, suppliers, remarks..." 
                className="pl-9 bg-slate-50/50"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <Button 
                variant={activeFilterCount > 0 ? "primary" : "outline"}
                className="gap-2 w-full sm:w-auto justify-center"
                onClick={() => setIsFilterOpen(!isFilterOpen)}
              >
                <Filter className="w-4 h-4" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="ml-1 bg-white/20 px-1.5 rounded-full text-xs">{activeFilterCount}</span>
                )}
              </Button>
            </div>
          </div>
          
          {isFilterOpen && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
              <Select 
                label="Status"
                value={filters.status}
                onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
                options={[
                  { label: 'All Statuses', value: '' },
                  { label: 'Pending', value: 'Pending' },
                  { label: 'Approved', value: 'Approved' },
                  { label: 'Delivered', value: 'Delivered' },
                  { label: 'Cancelled', value: 'Cancelled' },
                ]}
              />
              <Select 
                label="Payment Status"
                value={filters.paymentStatus}
                onChange={e => setFilters(f => ({ ...f, paymentStatus: e.target.value }))}
                options={[
                  { label: 'All Payments', value: '' },
                  { label: 'Unpaid', value: 'Unpaid' },
                  { label: 'Partial', value: 'Partial' },
                  { label: 'Paid', value: 'Paid' },
                ]}
              />
              <div className="flex items-end flex-col sm:flex-row gap-2">
                <div className="w-full">
                  <Input 
                    label="Supplier filter"
                    placeholder="E.g. BuildMat" 
                    value={filters.supplier} 
                    onChange={e => setFilters(f => ({...f, supplier: e.target.value}))} 
                  />
                </div>
                {activeFilterCount > 0 && (
                  <Button variant="ghost" onClick={() => setFilters({status: '', paymentStatus: '', supplier: ''})} className="mt-6">
                    Clear
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
        
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Req. Date</TableHead>
              <TableHead className="text-right">Cost</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Payment</TableHead>
              {canEdit && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRecords.length > 0 ? filteredRecords.map((record) => (
              <TableRow key={record.id}>
                <TableCell className="font-medium text-slate-900">
                  <div className="truncate max-w-[200px]" title={record.itemDescription}>{record.itemDescription}</div>
                  {record.remarks && <div className="text-xs text-slate-500 truncate max-w-[200px]" title={record.remarks}>{record.remarks}</div>}
                </TableCell>
                <TableCell>{record.supplier}</TableCell>
                <TableCell>{formatDate(record.requestDate)}</TableCell>
                <TableCell className="text-right font-medium">{formatCurrency(record.cost)}</TableCell>
                <TableCell>{getStatusBadge(record.status)}</TableCell>
                <TableCell>{getPaymentBadge(record.paymentStatus)}</TableCell>
                {canEdit && (
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-600" onClick={() => handleOpenModal(record)}>
                        <Edit2 className="w-4 h-4" />
                        <span className="sr-only">Edit</span>
                      </Button>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-red-600" onClick={() => setIsDeleting(record.id)}>
                        <Trash2 className="w-4 h-4" />
                        <span className="sr-only">Delete</span>
                      </Button>
                    </div>
                  </TableCell>
                )}
              </TableRow>
            )) : (
              <TableRow>
                <TableCell colSpan={canEdit ? 7 : 6} className="h-32 text-center text-slate-500">
                  {rawRecords.length === 0 ? "No procurement requests found." : "No records match your search filters."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Modal isOpen={isModalOpen} onClose={() => !isSubmitting && setIsModalOpen(false)} title={editingRecord ? 'Edit Request' : 'New Procurement Request'} className="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Item Description" required value={formData.itemDescription} onChange={e => setFormData({...formData, itemDescription: e.target.value})} placeholder="e.g. Steel Beams 50x" disabled={isSubmitting} />
            <Input label="Supplier" required value={formData.supplier} onChange={e => setFormData({...formData, supplier: e.target.value})} placeholder="Company Name" disabled={isSubmitting} />
            <Input label="Request Date" type="date" required value={formData.requestDate} onChange={e => setFormData({...formData, requestDate: e.target.value})} disabled={isSubmitting} />
            <Input label="Cost (PHP)" type="number" step="0.01" min="0" required value={formData.cost} onChange={e => setFormData({...formData, cost: e.target.value})} placeholder="0.00" disabled={isSubmitting} />
            <Select 
              label="Procurement Status" 
              value={formData.status} 
              onChange={e => setFormData({...formData, status: e.target.value as any})}
              options={[
                { label: 'Pending', value: 'Pending' },
                { label: 'Approved', value: 'Approved' },
                { label: 'Delivered', value: 'Delivered' },
                { label: 'Cancelled', value: 'Cancelled' },
              ]}
              disabled={isSubmitting}
            />
            <Select 
              label="Payment Status" 
              value={formData.paymentStatus} 
              onChange={e => setFormData({...formData, paymentStatus: e.target.value as any})}
              options={[
                { label: 'Unpaid', value: 'Unpaid' },
                { label: 'Partial', value: 'Partial' },
                { label: 'Paid', value: 'Paid' },
              ]}
              disabled={isSubmitting}
            />
          </div>
          <Input label="Remarks (Optional)" value={formData.remarks} onChange={e => setFormData({...formData, remarks: e.target.value})} placeholder="Additional notes..." disabled={isSubmitting} />
          
          <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : (editingRecord ? 'Save Changes' : 'Create Record')}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog 
        isOpen={!!isDeleting} 
        onClose={() => setIsDeleting(null)}
        onConfirm={handleDelete}
        title="Delete Record"
        description="Are you sure you want to delete this procurement record? This action cannot be undone and will affect project expense totals."
        confirmText="Delete Record"
      />
    </div>
  );
}

