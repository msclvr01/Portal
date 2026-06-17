import { AppState } from '../types';

const STORAGE_KEY = 'promonitor_db_v1';

const emptyDb: AppState = {
  users: [],
  projects: [],
  procurements: [],
  payrolls: [],
  tasks: [],
  reports: [],
  activities: [],
};

export function getDb(): AppState {
  const data = localStorage.getItem(STORAGE_KEY);
  if (data) {
    try {
      return JSON.parse(data) as AppState;
    } catch {
      return emptyDb;
    }
  }
  return emptyDb;
}

export function saveDb(state: AppState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetDb() {
  localStorage.removeItem(STORAGE_KEY);
  window.location.reload();
}

