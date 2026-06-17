import React, { useState } from 'react';
import { useAppContext } from '../context/AppContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal, ConfirmDialog } from '../components/ui/Modal';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Plus, Edit2, Trash2, CalendarIcon, Clock } from 'lucide-react';
import { Task } from '../types';
import { toast } from 'sonner';
import { formatDate } from '../lib/utils';
import { differenceInDays, isBefore, isAfter, parseISO } from 'date-fns';

export function Schedule() {
  const { selectedProject, state, updateState, logActivity, user } = useAppContext();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingRecord, setEditingRecord] = useState<Task | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    assignee: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
    progress: '0',
    status: 'Not Started' as Task['status']
  });

  if (!selectedProject) return null;

  const records = state.tasks
    .filter(t => t.projectId === selectedProject.id)
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

  const canEdit = user?.role === 'Admin' || user?.role === 'Project Manager';

  const handleOpenModal = (record?: Task) => {
    if (record) {
      setEditingRecord(record);
      setFormData({
        title: record.title,
        description: record.description || '',
        assignee: record.assignee,
        startDate: record.startDate,
        endDate: record.endDate,
        progress: record.progress.toString(),
        status: record.status,
      });
    } else {
      setEditingRecord(null);
      setFormData({
        title: '',
        description: '',
        assignee: '',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
        progress: '0',
        status: 'Not Started'
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.assignee || !formData.startDate || !formData.endDate) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (new Date(formData.endDate) < new Date(formData.startDate)) {
      toast.error('End date cannot be before start date');
      return;
    }

    setIsSubmitting(true);
    const numProgress = Math.min(100, Math.max(0, parseInt(formData.progress) || 0));

    // Auto-update status based on progress
    let newStatus = formData.status;
    if (numProgress === 100) newStatus = 'Completed';
    else if (numProgress > 0 && formData.status === 'Not Started') newStatus = 'In Progress';

    try {
      const { supabase } = await import('../lib/supabase');

      if (editingRecord) {
        const { data, error } = await supabase.from('tasks').update({
          title: formData.title,
          description: formData.description,
          start_date: formData.startDate,
          end_date: formData.endDate,
          progress: numProgress,
          status: newStatus,
          assignee: formData.assignee
        }).eq('id', editingRecord.id).select().single();

        if (error) {
          console.error('Supabase update error [tasks]:', error);
          toast.error(`Failed to update task: ${error.message}`);
          setIsSubmitting(false);
          return;
        }

        updateState(s => ({
          ...s,
          tasks: s.tasks.map(t => 
            t.id === editingRecord.id ? { 
              ...t, 
              title: data.title,
              description: data.description || '',
              startDate: data.start_date,
              endDate: data.end_date,
              progress: Number(data.progress), 
              status: data.status as Task['status'],
              assignee: data.assignee
            } : t
          )
        }));

        logActivity('Updated task', 'Schedule', editingRecord.id, data.title);
        toast.success('Task updated successfully');
      } else {
        const { data, error } = await supabase.from('tasks').insert({
          project_id: selectedProject.id,
          title: formData.title,
          description: formData.description,
          start_date: formData.startDate,
          end_date: formData.endDate,
          progress: numProgress,
          status: newStatus,
          assignee: formData.assignee
        }).select().single();

        if (error) {
          console.error('Supabase insert error [tasks]:', error);
          toast.error(`Failed to create task: ${error.message}`);
          setIsSubmitting(false);
          return;
        }

        const newTask: Task = {
          id: data.id,
          projectId: data.project_id,
          title: data.title,
          description: data.description || '',
          startDate: data.start_date,
          endDate: data.end_date,
          progress: Number(data.progress),
          status: data.status as Task['status'],
          assignee: data.assignee
        };
        updateState(s => ({ ...s, tasks: [...s.tasks, newTask] }));
        
        logActivity('Added new task', 'Schedule', newTask.id, data.title);
        toast.success('Task created successfully');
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
      const { error } = await supabase.from('tasks').delete().eq('id', isDeleting);

      if (error) {
        console.error('Supabase delete error [tasks]:', error);
        toast.error(`Failed to delete task: ${error.message}`);
        setIsDeleting(null);
        return;
      }

      updateState(s => ({
        ...s,
        tasks: s.tasks.filter(t => t.id !== isDeleting)
      }));
      
      logActivity('Deleted task', 'Schedule', isDeleting, record?.title);
      toast.success('Task deleted successfully');
      setIsDeleting(null);
    } catch (err) {
      console.error('Unexpected error:', err);
      toast.error('An unexpected error occurred.');
      setIsDeleting(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Completed': return 'text-emerald-600 bg-emerald-50 ring-emerald-500/20';
      case 'In Progress': return 'text-indigo-600 bg-indigo-50 ring-indigo-500/20';
      case 'On Hold': return 'text-orange-600 bg-orange-50 ring-orange-500/20';
      default: return 'text-slate-600 bg-slate-50 ring-slate-500/20';
    }
  };

  const getProgressColor = (status: string) => {
    switch (status) {
      case 'Completed': return 'bg-emerald-500';
      case 'In Progress': return 'bg-indigo-500';
      case 'On Hold': return 'bg-orange-500';
      default: return 'bg-slate-300';
    }
  };

  const today = new Date();
  
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Project Schedule</h2>
          <p className="text-slate-500">Timeline and task tracking for {selectedProject.name}</p>
        </div>
        {canEdit && (
          <Button className="gap-2" onClick={() => handleOpenModal()}>
            <Plus className="w-4 h-4" />
            Add Task
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-1 border-slate-200">
          <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-white rounded-t-xl">
            <h3 className="font-semibold text-slate-800">Task List</h3>
            <Badge variant="secondary">{records.length} tasks</Badge>
          </div>
          <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
            {records.length > 0 ? records.map((task) => {
              const isOverdue = task.status !== 'Completed' && isBefore(parseISO(task.endDate), today);
              return (
                <div key={task.id} className="p-4 hover:bg-slate-50 transition-colors group relative">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-medium text-slate-900 pr-10">{task.title}</h4>
                    {canEdit && (
                       <div className="absolute right-4 top-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white/80 p-0.5 rounded backdrop-blur-sm">
                         <button onClick={() => handleOpenModal(task)} className="p-1.5 text-slate-400 hover:text-indigo-600 rounded">
                           <Edit2 className="w-3.5 h-3.5" />
                         </button>
                         <button onClick={() => setIsDeleting(task.id)} className="p-1.5 text-slate-400 hover:text-red-600 rounded">
                           <Trash2 className="w-3.5 h-3.5" />
                         </button>
                       </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mb-3 mt-1">
                     <span className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${getStatusColor(task.status)}`}>
                        {task.status}
                     </span>
                     {isOverdue && (
                       <span className="inline-flex items-center rounded-md px-2 py-1 text-xs font-medium text-red-600 bg-red-50 ring-1 ring-inset ring-red-500/20">
                         Overdue
                       </span>
                     )}
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                    <div className="flex items-center gap-1.5">
                      <CalendarIcon className="w-3.5 h-3.5" />
                      {formatDate(task.startDate)} - {formatDate(task.endDate)}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span>Progress</span>
                    <span className="font-medium text-slate-700">{task.progress}%</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div 
                      className={`h-1.5 rounded-full ${getProgressColor(task.status)} transition-all duration-500`} 
                      style={{ width: `${task.progress}%` }}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                     <div className="text-xs font-medium text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full flex items-center gap-1.5 border border-slate-200/60">
                       <div className="w-4 h-4 rounded-full bg-indigo-100 text-indigo-600 flex justify-center items-center font-bold text-[9px]">{task.assignee.charAt(0)}</div>
                       {task.assignee}
                     </div>
                  </div>
                </div>
              );
            }) : (
              <div className="p-8 text-center text-slate-500 text-sm">
                No schedule tasks found.
              </div>
            )}
          </div>
        </Card>

        <Card className="xl:col-span-2 flex flex-col min-h-[400px]">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle>Timeline Visualization</CardTitle>
          </CardHeader>
          <CardContent className="p-0 flex-1 overflow-x-auto bg-slate-50/50">
            {records.length > 0 ? (
              <div className="min-w-[600px] p-6 space-y-6">
                {records.map((task) => {
                  return (
                    <div key={task.id} className="relative bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                      <div className="flex items-center justify-between mb-3">
                        <div className="font-semibold text-slate-800 text-sm sm:text-base">{task.title}</div>
                        <div className="text-xs text-slate-500 bg-slate-100 px-2 py-1 rounded font-medium border border-slate-200">
                          {formatDate(task.startDate)} <span className="mx-1 text-slate-400">→</span> {formatDate(task.endDate)}
                        </div>
                      </div>
                      
                      <div className="w-full bg-slate-100 h-6 sm:h-8 rounded overflow-hidden relative flex items-center shadow-inner">
                        <div 
                          className={`absolute left-0 top-0 bottom-0 ${getProgressColor(task.status)} transition-all`}
                          style={{ width: `${task.progress}%` }}
                        />
                        <div className="relative z-10 text-xs font-semibold px-3 flex justify-between w-full mix-blend-difference text-white">
                           <span>{task.progress}% Complete</span>
                           <span>{task.status !== 'Completed' && task.status}</span>
                        </div>
                      </div>
                      
                      {task.description && (
                        <p className="text-sm text-slate-500 mt-3 border-t border-slate-100 pt-3">{task.description}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 py-20 bg-white m-4 rounded-xl border border-slate-100 border-dashed">
                <div className="text-center">
                  <Clock className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                  <p className="font-medium text-slate-600">No timeline data</p>
                  <p className="text-sm">Add tasks to visualize schedule.</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Modal isOpen={isModalOpen} onClose={() => !isSubmitting && setIsModalOpen(false)} title={editingRecord ? 'Edit Task' : 'Add New Task'} className="max-w-xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Task Name" required value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} placeholder="e.g. Site Preparation" disabled={isSubmitting} />
          <Input label="Description (Optional)" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} disabled={isSubmitting} />
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Assignee" required value={formData.assignee} onChange={e => setFormData({...formData, assignee: e.target.value})} placeholder="e.g. John Doe" disabled={isSubmitting} />
            <Select 
              label="Status" 
              value={formData.status} 
              onChange={e => setFormData({...formData, status: e.target.value as any})}
              options={[
                { label: 'Not Started', value: 'Not Started' },
                { label: 'In Progress', value: 'In Progress' },
                { label: 'On Hold', value: 'On Hold' },
                { label: 'Completed', value: 'Completed' },
              ]}
              disabled={isSubmitting}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Start Date" type="date" required value={formData.startDate} onChange={e => setFormData({...formData, startDate: e.target.value})} disabled={isSubmitting} />
            <Input label="End Date" type="date" required value={formData.endDate} onChange={e => setFormData({...formData, endDate: e.target.value})} disabled={isSubmitting} />
          </div>

          <div>
             <div className="flex justify-between items-center mb-1">
               <label className="block text-sm font-medium text-slate-700">Progress ({formData.progress}%)</label>
             </div>
             <input 
               type="range" 
               min="0" 
               max="100" 
               value={formData.progress} 
               onChange={e => setFormData({...formData, progress: e.target.value})}
               className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
               disabled={isSubmitting}
             />
          </div>

          <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : (editingRecord ? 'Save Changes' : 'Create Task')}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog 
        isOpen={!!isDeleting} 
        onClose={() => setIsDeleting(null)}
        onConfirm={handleDelete}
        title="Delete Task"
        description="Are you sure you want to delete this task? This action cannot be undone."
        confirmText="Delete Task"
      />
    </div>
  );
}
