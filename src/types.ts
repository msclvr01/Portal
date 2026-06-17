export type Role =
  | 'Pending'
  | 'Admin'
  | 'Project Manager'
  | 'Procurement Staff'
  | 'Payroll Staff'
  | 'Viewer';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: 'Pending' | 'Active' | 'Inactive';
}

export interface Project {
  id: string;
  name: string;
  description: string;
  type: string;
  location: string;
  status: 'In Bidding' | 'Awarded' | 'Ongoing' | 'On Hold' | 'Completed' | 'Cancelled';
  startDate: string;
  endDate: string;
  budget: number;
}

export interface ProcurementRecord {
  id: string;
  projectId: string;
  itemDescription: string;
  supplier: string;
  requestDate: string;
  cost: number;
  status: 'Pending' | 'Approved' | 'Delivered' | 'Cancelled';
  paymentStatus: 'Unpaid' | 'Partial' | 'Paid';
  remarks?: string;
}

export interface PayrollRecord {
  id: string;
  projectId: string;
  employeeName: string;
  role: string;
  period: string;
  workDays: number;
  dailyRate: number;
  deductions: number;
  totalPay: number;
  status: 'Draft' | 'Approved' | 'Paid';
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  progress: number;
  status: 'Not Started' | 'In Progress' | 'Completed' | 'Issues';
  assignee: string;
}

export interface Report {
  id: string;
  projectId: string;
  title: string;
  type: 'Summary' | 'Procurement' | 'Payroll' | 'Schedule';
  generatedDate: string;
  generatedBy: string;
  url?: string;
  format: 'PDF' | 'CSV';
  data?: unknown;
}

export interface Activity {
  id: string;
  projectId: string;
  userId: string;
  userName: string;
  action: string;
  entityType: 'Project' | 'Procurement' | 'Payroll' | 'Task' | 'Report' | 'User' | 'System';
  entityId?: string;
  timestamp: string;
  details?: string;
}

export interface AppState {
  users: User[];
  projects: Project[];
  procurements: ProcurementRecord[];
  payrolls: PayrollRecord[];
  tasks: Task[];
  reports: Report[];
  activities: Activity[];
}
