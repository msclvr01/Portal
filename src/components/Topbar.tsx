import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Menu, Plus } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { Project } from '../types';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

export function Topbar({ onMenuToggle }: { onMenuToggle?: () => void }) {
  const { user, selectedProject, setSelectedProject, state, updateState, logActivity, isAddProjectModalOpen, setIsAddProjectModalOpen } = useAppContext();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const [isSubmitting, setIsSubmitting] = useState(false);

  // New Project Form State
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    type: '',
    location: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 86400000 * 30).toISOString().split('T')[0],
    budget: '',
    status: 'In Bidding' as Project['status']
  });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (p: Project) => {
    setSelectedProject(p);
    setIsOpen(false);
  };

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name.trim() || !formData.type || !formData.location || !formData.startDate || !formData.endDate || !formData.budget) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (state.projects.some(p => p.name.toLowerCase() === formData.name.trim().toLowerCase())) {
      toast.error('A project with this name already exists');
      return;
    }

    if (Number(formData.budget) < 0) {
      toast.error('Total budget cannot be negative');
      return;
    }

    if (new Date(formData.endDate) < new Date(formData.startDate)) {
      toast.error('Target Completion Date cannot be earlier than Start Date');
      return;
    }

    setIsSubmitting(true);

    try {
      const { supabase } = await import('../lib/supabase');
      const { data: projectData, error: projectError } = await supabase.from('projects').insert({
        name: formData.name.trim(),
        description: formData.description.trim(),
        type: formData.type.trim(),
        location: formData.location.trim(),
        start_date: formData.startDate,
        end_date: formData.endDate,
        budget: Number(formData.budget),
        status: formData.status
      }).select().single();

      if (projectError) {
        console.error('Supabase insert error [projects]:', projectError);
        toast.error(`Fail to add project: ${projectError.message}`);
        setIsSubmitting(false);
        return;
      }

      const newProject: Project = {
        id: projectData.id,
        name: projectData.name,
        description: projectData.description || '',
        type: projectData.type,
        location: projectData.location,
        startDate: projectData.start_date,
        endDate: projectData.end_date,
        budget: Number(projectData.budget),
        status: projectData.status as Project['status']
      };

      updateState(s => ({
        ...s,
        projects: [...s.projects, newProject]
      }));

      // Log the activity
      if (user) {
         const { data: activityData, error: activityError } = await supabase.from('activities').insert({
           project_id: newProject.id,
           user_id: user.id,
           user_name: user.name,
           action: 'Created new project',
           entity_type: 'Project',
           timestamp: new Date().toISOString()
         }).select().single();

         if (!activityError && activityData) {
           updateState(s => ({ 
             ...s, 
             activities: [{
                id: activityData.id,
                projectId: activityData.project_id || '',
                userId: activityData.user_id || '',
                userName: activityData.user_name,
                action: activityData.action,
                entityType: activityData.entity_type as any,
                timestamp: activityData.timestamp,
                details: activityData.details || ''
             }, ...s.activities] 
           }));
         } else {
             console.error('Supabase insert error [activities]:', activityError);
         }
      }

      toast.success('Project created successfully');
      setSelectedProject(newProject);
      setIsSubmitting(false);
      setIsAddProjectModalOpen(false);
      navigate('/'); // Go to dashboard
      
      // Reset form
      setFormData({
        name: '',
        description: '',
        type: '',
        location: '',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 86400000 * 30).toISOString().split('T')[0],
        budget: '',
        status: 'In Bidding'
      });
    } catch (err) {
      console.error('Unexpected error:', err);
      toast.error('An unexpected error occurred.');
      setIsSubmitting(false);
    }
  };

  const canAddProject = user?.role === 'Admin' || user?.role === 'Project Manager';

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6 z-20 w-full relative shrink-0">
      <div className="flex items-center gap-4">
        {onMenuToggle && (
          <button onClick={onMenuToggle} className="md:hidden p-2 text-slate-500 hover:bg-slate-100 rounded-md">
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="hidden sm:block text-sm font-medium text-slate-500">Active Project:</div>
        <div className="flex items-center gap-2">
          <div className="relative" ref={dropdownRef}>
            <button 
              onClick={() => setIsOpen(!isOpen)}
              className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <span className="max-w-[150px] sm:max-w-xs truncate">
                {selectedProject ? selectedProject.name : 'Select a project'}
              </span>
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
            
            {isOpen && (
              <div className="absolute left-0 top-full mt-1 w-64 bg-white border border-slate-200 rounded-md shadow-lg transition-all z-50 py-1">
                {state.projects.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-slate-500">No projects available</div>
                ) : (
                  state.projects.map((p) => (
                    <button
                      key={p.id}
                      className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-50 ${p.id === selectedProject?.id ? 'text-indigo-600 font-medium bg-indigo-50/50' : 'text-slate-700'}`}
                      onClick={() => handleSelect(p)}
                    >
                      <div className="flex justify-between items-center">
                        <span className="truncate pr-2">{p.name}</span>
                        {p.status === 'Ongoing' && <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />}
                        {p.status === 'Completed' && <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />}
                        {p.status === 'On Hold' && <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />}
                        {p.status === 'Awarded' && <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />}
                        {p.status === 'In Bidding' && <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />}
                        {p.status === 'Cancelled' && <span className="w-2 h-2 rounded-full bg-red-500 shrink-0" />}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
          {canAddProject && (
            <Button size="sm" variant="outline" className="gap-1 px-2 h-9 border-dashed" onClick={() => setIsAddProjectModalOpen(true)}>
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add New Project</span>
            </Button>
          )}
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        {selectedProject && (
          <div className="flex items-center gap-2 text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
            <span className="hidden sm:inline">Status:</span> 
            <span className={
              selectedProject.status === 'Ongoing' ? 'text-emerald-600' :
              selectedProject.status === 'On Hold' ? 'text-orange-600' :
              selectedProject.status === 'Cancelled' ? 'text-red-600' :
              'text-indigo-600'
            }>
              {selectedProject.status}
            </span>
          </div>
        )}
      </div>

      <Modal isOpen={isAddProjectModalOpen} onClose={() => !isSubmitting && setIsAddProjectModalOpen(false)} title="Create New Project" className="max-w-2xl">
        <form onSubmit={handleAddProject} className="space-y-4">
          <Input label="Project Name" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. Skyline Tower" disabled={isSubmitting} />
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
             <Input label="Project Type" required value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})} placeholder="e.g. Commercial" disabled={isSubmitting} />
             <Input label="Location" required value={formData.location} onChange={e => setFormData({...formData, location: e.target.value})} placeholder="e.g. New York, NY" disabled={isSubmitting} />
          </div>

          <Input label="Project Description" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Brief overview of the project..." disabled={isSubmitting} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Start Date" type="date" required value={formData.startDate} onChange={e => setFormData({...formData, startDate: e.target.value})} disabled={isSubmitting} />
            <Input label="Target Completion Date" type="date" required value={formData.endDate} onChange={e => setFormData({...formData, endDate: e.target.value})} disabled={isSubmitting} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Total Budget (PHP)" type="number" required min="0" value={formData.budget} onChange={e => setFormData({...formData, budget: e.target.value})} placeholder="0.00" disabled={isSubmitting} />
            <Select 
              label="Project Status" 
              value={formData.status} 
              onChange={e => setFormData({...formData, status: e.target.value as any})}
              options={[
                { label: 'In Bidding', value: 'In Bidding' },
                { label: 'Awarded', value: 'Awarded' },
                { label: 'Ongoing', value: 'Ongoing' },
                { label: 'On Hold', value: 'On Hold' },
                { label: 'Completed', value: 'Completed' },
                { label: 'Cancelled', value: 'Cancelled' },
              ]}
              disabled={isSubmitting}
            />
          </div>

          <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={() => setIsAddProjectModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving Project...' : 'Save Project'}
            </Button>
          </div>
        </form>
      </Modal>
    </header>
  );
}

