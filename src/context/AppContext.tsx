import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import {
  User,
  Project,
  Activity,
  AppState,
  Role,
} from '../types';
import { getDb, saveDb } from '../lib/storage';
import { supabase } from '../lib/supabase';
import { toast } from 'sonner';

interface AppContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<boolean>;
  signup: (fullName: string, email: string, password: string) => Promise<boolean>;
  resetPassword: (email: string) => Promise<boolean>;
  logout: () => Promise<void>;
  selectedProject: Project | null;
  setSelectedProject: (project: Project | null) => void;
  state: AppState;
  updateState: (updater: (previous: AppState) => AppState) => void;
  logActivity: (
    action: string,
    entityType: Activity['entityType'],
    entityId?: string,
    details?: string
  ) => void;
  isAddProjectModalOpen: boolean;
  setIsAddProjectModalOpen: (open: boolean) => void;
  isDbLoading: boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

function normalizeRole(value: unknown): Role {
  const normalized = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');

  switch (normalized) {
    case 'admin':
    case 'administrator':
      return 'Admin';
    case 'project manager':
    case 'projectmanager':
      return 'Project Manager';
    case 'procurement staff':
    case 'procurement':
      return 'Procurement Staff';
    case 'payroll staff':
    case 'payroll':
      return 'Payroll Staff';
    case 'viewer':
    case 'read only':
    case 'readonly':
      return 'Viewer';
    default:
      return 'Pending';
  }
}

function normalizeStatus(value: unknown): User['status'] {
  const normalized = String(value || '').trim().toLowerCase();

  if (normalized === 'active' || normalized === 'approved') return 'Active';
  if (normalized === 'inactive' || normalized === 'disabled') return 'Inactive';
  return 'Pending';
}

function mapProfile(profile: Record<string, unknown>): User {
  return {
    id: String(profile.id),
    name: String(profile.full_name || profile.name || ''),
    email: String(profile.email || ''),
    role: normalizeRole(profile.role),
    status: normalizeStatus(profile.status),
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(getDb());
  const [user, setUser] = useState<User | null>(null);
  const [selectedProject, setSelectedProjectState] = useState<Project | null>(null);
  const [isAddProjectModalOpen, setIsAddProjectModalOpen] = useState(false);
  const [isDbLoading, setIsDbLoading] = useState(true);

  const updateState = (updater: (previous: AppState) => AppState) => {
    setState((previous) => {
      const nextState = updater(previous);
      saveDb(nextState);
      return nextState;
    });
  };

  const loadProfile = async (authUserId: string): Promise<User | null> => {
    const { data, error } = await supabase
      .from('user_profiles')
      .select('id, email, full_name, role, status')
      .eq('id', authUserId)
      .maybeSingle();

    if (error) {
      console.error('Profile fetch error:', error);
      return null;
    }

    return data ? mapProfile(data) : null;
  };

  const fetchApplicationData = async () => {
    try {
      const results = await Promise.all([
        supabase.from('user_profiles').select('id, email, full_name, role, status'),
        supabase.from('projects').select('*'),
        supabase.from('procurements').select('*'),
        supabase.from('payrolls').select('*'),
        supabase.from('tasks').select('*'),
        supabase.from('reports').select('*'),
        supabase.from('activities').select('*'),
      ]);

      results.forEach((result, index) => {
        if (result.error) {
          console.error(`Supabase query ${index} failed:`, result.error);
        }
      });

      const [usersRes, projectsRes, procurementsRes, payrollsRes, tasksRes, reportsRes, activitiesRes] = results;

      const mappedState: AppState = {
        users: (usersRes.data || []).map(mapProfile),
        projects: (projectsRes.data || []).map((project) => ({
          id: project.id,
          name: project.name,
          description: project.description || '',
          type: project.type,
          location: project.location,
          status: project.status,
          startDate: project.start_date,
          endDate: project.end_date,
          budget: Number(project.budget),
        })),
        procurements: (procurementsRes.data || []).map((record) => ({
          id: record.id,
          projectId: record.project_id,
          itemDescription: record.item_description,
          supplier: record.supplier,
          requestDate: record.request_date,
          cost: Number(record.cost),
          status: record.status,
          paymentStatus: record.payment_status,
          remarks: record.remarks || '',
        })),
        payrolls: (payrollsRes.data || []).map((record) => ({
          id: record.id,
          projectId: record.project_id,
          employeeName: record.employee_name,
          role: record.role,
          period: record.period,
          workDays: Number(record.work_days),
          dailyRate: Number(record.daily_rate),
          deductions: Number(record.deductions),
          totalPay: Number(record.total_pay),
          status: record.status,
        })),
        tasks: (tasksRes.data || []).map((task) => ({
          id: task.id,
          projectId: task.project_id,
          title: task.title,
          description: task.description || '',
          startDate: task.start_date,
          endDate: task.end_date,
          progress: Number(task.progress),
          status: task.status,
          assignee: task.assignee,
        })),
        reports: (reportsRes.data || []).map((report) => ({
          id: report.id,
          projectId: report.project_id,
          title: report.title,
          type: report.type,
          generatedDate: report.generated_date,
          generatedBy: report.generated_by,
          url: report.url || '',
          format: report.format,
          data: report.data,
        })),
        activities: (activitiesRes.data || [])
          .map((activity) => ({
            id: activity.id,
            projectId: activity.project_id,
            userId: activity.user_id,
            userName: activity.user_name,
            action: activity.action,
            entityType: activity.entity_type,
            entityId: activity.entity_id || '',
            timestamp: activity.timestamp,
            details: activity.details || '',
          }))
          .sort(
            (first, second) =>
              new Date(second.timestamp).getTime() - new Date(first.timestamp).getTime()
          ),
      };

      setState(mappedState);
      saveDb(mappedState);
    } catch (error) {
      console.error('Error loading Supabase data:', error);
    }
  };

  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      try {
        await fetchApplicationData();

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (mounted && session?.user) {
          const profile = await loadProfile(session.user.id);
          if (profile?.status === 'Active') {
            setUser(profile);
          } else if (profile) {
            await supabase.auth.signOut();
          }
        }
      } finally {
        if (mounted) setIsDbLoading(false);
      }
    };

    initialize();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;

      if (!session?.user) {
        setUser(null);
        return;
      }

      const profile = await loadProfile(session.user.id);
      setUser(profile?.status === 'Active' ? profile : null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (state.projects.length === 0) return;

    const savedProjectId = localStorage.getItem('promonitor_project');
    const savedProject = state.projects.find((project) => project.id === savedProjectId);
    setSelectedProjectState(savedProject || state.projects[0]);
  }, [state.projects]);

  const login = async (email: string, password: string): Promise<boolean> => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error) {
      toast.error(error.message);
      return false;
    }

    if (!data.user) {
      toast.error('Unable to sign in.');
      return false;
    }

    const profile = await loadProfile(data.user.id);

    if (!profile) {
      await supabase.auth.signOut();
      toast.error('Your user profile was not found. Contact the administrator.');
      return false;
    }

    if (profile.status !== 'Active') {
      await supabase.auth.signOut();
      toast.error('Your account is pending administrator approval.');
      return false;
    }

    setUser(profile);
    updateState((previous) => ({
      ...previous,
      users: previous.users.some((item) => item.id === profile.id)
        ? previous.users.map((item) => (item.id === profile.id ? profile : item))
        : [...previous.users, profile],
    }));

    return true;
  };

  const signup = async (
    fullName: string,
    email: string,
    password: string
  ): Promise<boolean> => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
      },
    });

    if (error) {
      toast.error(error.message);
      return false;
    }

    if (!data.user) {
      toast.error('Unable to create the account.');
      return false;
    }

    if (data.session) {
      await supabase.auth.signOut();
    }

    toast.success(
      'Account created. Check your email if confirmation is enabled, then wait for administrator approval.'
    );
    return true;
  };

  const resetPassword = async (email: string): Promise<boolean> => {
    const redirectTo = `${window.location.origin}/login`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });

    if (error) {
      toast.error(error.message);
      return false;
    }

    toast.success(`Password reset instructions were sent to ${email}.`);
    return true;
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) console.error('Logout error:', error);
    setUser(null);
  };

  const setSelectedProject = (project: Project | null) => {
    setSelectedProjectState(project);
    if (project) {
      localStorage.setItem('promonitor_project', project.id);
    } else {
      localStorage.removeItem('promonitor_project');
    }
  };

  const logActivity = async (
    action: string,
    entityType: Activity['entityType'],
    entityId?: string,
    details?: string
  ) => {
    if (!user || !selectedProject) return;

    const { data, error } = await supabase
      .from('activities')
      .insert({
        project_id: selectedProject.id,
        user_id: user.id,
        user_name: user.name,
        action,
        entity_type: entityType,
        entity_id: entityId,
        timestamp: new Date().toISOString(),
        details,
      })
      .select()
      .single();

    if (error) {
      console.error('Activity insert error:', error);
      return;
    }

    const newActivity: Activity = {
      id: data.id,
      projectId: data.project_id || '',
      userId: data.user_id || '',
      userName: data.user_name,
      action: data.action,
      entityType: data.entity_type as Activity['entityType'],
      entityId: data.entity_id || '',
      timestamp: data.timestamp,
      details: data.details || '',
    };

    updateState((previous) => ({
      ...previous,
      activities: [newActivity, ...previous.activities],
    }));
  };

  return (
    <AppContext.Provider
      value={{
        user,
        login,
        signup,
        resetPassword,
        logout,
        selectedProject,
        setSelectedProject,
        state,
        updateState,
        logActivity,
        isAddProjectModalOpen,
        setIsAddProjectModalOpen,
        isDbLoading,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
}
