import React, { useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';
import { ShieldAlert, Edit2, Shield, Search } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { User, Role } from '../types';
import { toast } from 'sonner';

export function UserAccess() {
  const { user: currentUser, state, updateState, logActivity } = useAppContext();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingRecord, setEditingRecord] = useState<User | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'Viewer' as Role,
    status: 'Active' as User['status']
  });

  if (currentUser?.role !== 'Admin') {
    return <Navigate to="/" replace />;
  }

  const filteredUsers = state.users.filter((u) => {
    const matchesSearch = u.name.toLowerCase().includes(searchTerm.toLowerCase()) || u.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter ? u.role === roleFilter : true;
    return matchesSearch && matchesRole;
  });

  const handleOpenModal = (record?: User) => {
    if (record) {
      setEditingRecord(record);
      setFormData({
        name: record.name,
        email: record.email,
        role: record.role,
        status: record.status || 'Active',
      });
    } else {
      setEditingRecord(null);
      setFormData({
        name: '',
        email: '',
            role: 'Viewer',
        status: 'Active'
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (editingRecord && editingRecord.id === currentUser.id && formData.role !== 'Admin') {
       toast.error('You cannot change your own role from Admin.');
       return;
    }
    if (editingRecord && editingRecord.id === currentUser.id && formData.status !== 'Active') {
       toast.error('You cannot deactivate your own account.');
       return;
    }

    setIsSubmitting(true);

    try {
      const { supabase } = await import('../lib/supabase');

      if (!editingRecord) {
        toast.error('New users must create an account from the Sign Up page first.');
        setIsSubmitting(false);
        return;
      }

      const { data, error } = await supabase
        .from('user_profiles')
        .update({
          full_name: formData.name.trim(),
          role: formData.role,
          status: formData.status,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingRecord.id)
        .select('id, email, full_name, role, status')
        .single();

      if (error) {
        console.error('Supabase update error [user_profiles]:', error);
        toast.error(`Failed to update user: ${error.message}`);
        setIsSubmitting(false);
        return;
      }

      const updatedUser: User = {
        id: data.id,
        name: data.full_name || '',
        email: data.email || formData.email,
        role: data.role as Role,
        status: data.status as User['status'],
      };

      updateState((state) => ({
        ...state,
        users: state.users.map((user) =>
          user.id === editingRecord.id ? updatedUser : user
        ),
      }));

      logActivity(
        'Updated user profile',
        'System',
        editingRecord.id,
        updatedUser.email
      );
      toast.success('User role and status updated successfully');
      setIsSubmitting(false);
      setIsModalOpen(false);
    } catch (err) {
      console.error('Unexpected error:', err);
      toast.error('An unexpected error occurred.');
      setIsSubmitting(false);
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'Admin': return <Badge variant="error" className="gap-1"><Shield className="w-3 h-3" />Admin</Badge>;
      case 'Project Manager': return <Badge variant="info">Project Manager</Badge>;
      case 'Procurement Staff': return <Badge variant="warning">Procurement</Badge>;
      case 'Payroll Staff': return <Badge variant="success">Payroll</Badge>;
      default: return <Badge>{role}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">User Access Control</h2>
          <p className="text-slate-500">Manage platform users and role-based permissions.</p>
        </div>
        <div className="text-sm text-slate-500">
          New users must register through the Sign Up page.
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-md p-4 flex gap-3 text-amber-800 mb-6">
        <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
        <div className="text-sm">
          <p className="font-semibold">Security Note</p>
          <p>Admin privileges grant full access to all projects and sensitive modules. Ensure you only assign this role to authorized personnel.</p>
        </div>
      </div>

      <Card>
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-4 justify-between items-center bg-white rounded-t-xl">
           <div className="relative w-full sm:max-w-md">
             <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
             <Input 
               placeholder="Search names or emails..." 
               className="pl-9 bg-slate-50/50"
               value={searchTerm}
               onChange={(e) => setSearchTerm(e.target.value)}
             />
           </div>
           <div className="w-full sm:w-auto min-w-[200px]">
             <Select
               value={roleFilter}
               onChange={(e) => setRoleFilter(e.target.value)}
               options={[
                 { label: 'All Roles', value: '' },
                 { label: 'Admin', value: 'Admin' },
                 { label: 'Project Manager', value: 'Project Manager' },
                 { label: 'Procurement Staff', value: 'Procurement Staff' },
                 { label: 'Payroll Staff', value: 'Payroll Staff' },
                 { label: 'Viewer', value: 'Viewer' },
               ]}
             />
           </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUsers.length > 0 ? filteredUsers.map((u) => (
              <TableRow key={u.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold text-xs border border-slate-200 shrink-0">
                      {u.name.charAt(0)}
                    </div>
                    <div>
                      <div className="font-medium text-slate-900">{u.name} {u.id === currentUser.id && <span className="text-xs text-indigo-600 font-normal ml-1">(You)</span>}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{getRoleBadge(u.role)}</TableCell>
                <TableCell>
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${u.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}>
                    {u.status || 'Active'}
                  </span>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-slate-500 hover:text-indigo-600" onClick={() => handleOpenModal(u)}>
                      <Edit2 className="w-4 h-4" />
                      <span className="sr-only">Edit Role</span>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )) : (
              <TableRow>
                 <TableCell colSpan={4} className="h-32 text-center text-slate-500">
                   No users found matching your search.
                 </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Modal isOpen={isModalOpen} onClose={() => !isSubmitting && setIsModalOpen(false)} title="Edit User" className="max-w-md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Full Name" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Jane Doe" disabled={isSubmitting} />
          <Input label="Email Address" type="email" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="jane@company.com" disabled={isSubmitting} />
          
          <Select 
            label="System Role" 
            value={formData.role} 
            onChange={e => setFormData({...formData, role: e.target.value as any})}
            options={[
              { label: 'Viewer (Read Only)', value: 'Viewer' },
              { label: 'Project Manager', value: 'Project Manager' },
              { label: 'Procurement Staff', value: 'Procurement Staff' },
              { label: 'Payroll Staff', value: 'Payroll Staff' },
              { label: 'Admin (Full Access)', value: 'Admin' },
            ]}
            disabled={isSubmitting || (editingRecord?.id === currentUser.id)}
          />

          {editingRecord && editingRecord.id !== currentUser.id && (
            <Select 
              label="Account Status" 
              value={formData.status} 
              onChange={e => setFormData({...formData, status: e.target.value as any})}
              options={[
                { label: 'Active', value: 'Active' },
                { label: 'Inactive', value: 'Inactive' },
              ]}
              disabled={isSubmitting}
            />
          )}

          <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

