import { User, Lead, Project, Task, AppRole } from '@/types';

// Get current user from localStorage (from API response)
export const getCurrentUser = (): User | null => {
  const stored = localStorage.getItem('user');
  if (stored) {
    try {
      const userData = JSON.parse(stored);
      // Map backend user structure to frontend User type
      return {
        id: userData._id || userData.id,
        name: userData.name,
        email: userData.email,
        role: userData.roleId?.roleName || 'developer', // Fallback role
        active: userData.status === 'active',
        created_at: userData.createdAt,
        updated_at: userData.updatedAt
      } as User;
    } catch (e) {
      return null;
    }
  }
  return null;
};

// Get current role and permissions
export const getCurrentRole = () => {
  const stored = localStorage.getItem('role');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (e) {
      return null;
    }
  }
  return null;
};

// Get permissions from localStorage
export const getPermissions = (): Record<string, boolean> => {
  const stored = localStorage.getItem('permissions');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (e) {
      return {};
    }
  }
  return {};
};

export const setCurrentUser = (user: User) => {
  localStorage.setItem('user', JSON.stringify(user));
};

export const logout = () => {
  localStorage.removeItem('user');
  localStorage.removeItem('role');
  localStorage.removeItem('permissions');
  localStorage.removeItem('token');
};

// Mock users
export const mockUsers: User[] = [
  {
    id: '1',
    name: 'John Admin',
    email: 'admin@sisgain.com',
    role: 'super_admin',
    active: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '2',
    name: 'Sarah Manager',
    email: 'sarah@sisgain.com',
    role: 'manager',
    active: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '3',
    name: 'Mike BD',
    email: 'mike@sisgain.com',
    role: 'bd_executive',
    active: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '4',
    name: 'Lisa PM',
    email: 'lisa@sisgain.com',
    role: 'project_manager',
    active: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
  {
    id: '5',
    name: 'David Tech',
    email: 'david@sisgain.com',
    role: 'tech_lead',
    active: true,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
  },
];

// Mock leads
export const mockLeads: Lead[] = [
  {
    id: '1',
    client_name: 'Tech Corp Inc',
    contact_name: 'Robert Johnson',
    email: 'robert@techcorp.com',
    phone: '+1-555-0101',
    account_manager_id: '3',
    account_manager: mockUsers[2],
    country: 'USA',
    lead_status: 'dead',
    lead_source: 'website',
    estimated_value: 150000,
    next_action_at: '2024-12-25T10:00:00Z',
    created_by: '3',
    created_at: '2024-11-15T00:00:00Z',
    updated_at: '2024-11-20T00:00:00Z',
    archived: false,
  },
  {
    id: '2',
    client_name: 'Healthcare Solutions',
    contact_name: 'Emily Davis',
    email: 'emily@healthcaresol.com',
    phone: '+1-555-0102',
    account_manager_id: '3',
    account_manager: mockUsers[2],
    country: 'Canada',
    lead_status: 'contacted',
    lead_source: 'referral',
    estimated_value: 200000,
    next_action_at: '2024-12-22T14:00:00Z',
    created_by: '3',
    created_at: '2024-11-18T00:00:00Z',
    updated_at: '2024-11-19T00:00:00Z',
    archived: false,
  },
  {
    id: '3',
    client_name: 'FinTech Innovations',
    contact_name: 'Michael Chen',
    email: 'michael@fintech.com',
    phone: '+1-555-0103',
    account_manager_id: '3',
    account_manager: mockUsers[2],
    country: 'USA',
    lead_status: 'negotiation',
    lead_source: 'linkedin',
    estimated_value: 300000,
    next_action_at: '2024-12-21T16:00:00Z',
    created_by: '3',
    created_at: '2024-10-20T00:00:00Z',
    updated_at: '2024-11-20T00:00:00Z',
    archived: false,
  },
];

// Mock projects
export const mockProjects: Project[] = [
  {
    id: '1',
    project_code: 'PRJ-2024-001',
    lead_id: '1',
    name: 'E-Commerce Platform',
    client_name: 'Retail Giant',
    pm_id: '4',
    pm: mockUsers[3],
    tech_lead_id: '5',
    tech_lead: mockUsers[4],
    status: 'active',
    start_date: '2024-09-01T00:00:00Z',
    end_date: '2025-03-01T00:00:00Z',
    contract_value: 500000,
    billing_cycle: 'monthly',
    milestones: [
      {
        id: 'm1',
        name: 'MVP Launch',
        date: '2024-12-15T00:00:00Z',
        deliverable: 'Core shopping features',
        percent: 40,
        invoice_trigger: true,
      },
      {
        id: 'm2',
        name: 'Payment Integration',
        date: '2025-01-15T00:00:00Z',
        deliverable: 'Payment gateway setup',
        percent: 30,
        invoice_trigger: true,
      },
      {
        id: 'm3',
        name: 'Final Launch',
        date: '2025-03-01T00:00:00Z',
        deliverable: 'Production deployment',
        percent: 30,
        invoice_trigger: true,
      },
    ],
    created_at: '2024-08-15T00:00:00Z',
    updated_at: '2024-11-20T00:00:00Z',
  },
  {
    id: '2',
    project_code: 'PRJ-2024-002',
    name: 'Mobile Banking App',
    client_name: 'Global Bank',
    pm_id: '4',
    pm: mockUsers[3],
    tech_lead_id: '5',
    tech_lead: mockUsers[4],
    status: 'active',
    start_date: '2024-10-01T00:00:00Z',
    end_date: '2025-06-01T00:00:00Z',
    contract_value: 800000,
    billing_cycle: 'milestone',
    created_at: '2024-09-15T00:00:00Z',
    updated_at: '2024-11-20T00:00:00Z',
  },
];

// Mock tasks
export const mockTasks: Task[] = [
  {
    id: '1',
    project_id: '1',
    title: 'Setup project infrastructure',
    description: 'Initialize repo, CI/CD, and development environment',
    assignee_id: '5',
    assignee: mockUsers[4],
    reporter_id: '4',
    reporter: mockUsers[3],
    priority: 'high',
    status: 'done',
    estimated_hours: 16,
    logged_hours: 15,
    start_date: '2024-09-01T00:00:00Z',
    due_date: '2024-09-05T00:00:00Z',
    created_at: '2024-09-01T00:00:00Z',
    updated_at: '2024-09-05T00:00:00Z',
  },
  {
    id: '2',
    project_id: '1',
    title: 'Design product catalog UI',
    description: 'Create responsive product listing and detail pages',
    assignee_id: '5',
    assignee: mockUsers[4],
    reporter_id: '4',
    reporter: mockUsers[3],
    priority: 'high',
    status: 'in_progress',
    estimated_hours: 40,
    logged_hours: 25,
    start_date: '2024-11-10T00:00:00Z',
    due_date: '2024-12-01T00:00:00Z',
    created_at: '2024-11-10T00:00:00Z',
    updated_at: '2024-11-20T00:00:00Z',
  },
  {
    id: '3',
    project_id: '1',
    title: 'Implement shopping cart',
    description: 'Add to cart, update quantities, remove items',
    assignee_id: '5',
    assignee: mockUsers[4],
    reporter_id: '4',
    reporter: mockUsers[3],
    priority: 'medium',
    status: 'todo',
    estimated_hours: 24,
    logged_hours: 0,
    start_date: '2024-12-01T00:00:00Z',
    due_date: '2024-12-10T00:00:00Z',
    created_at: '2024-11-15T00:00:00Z',
    updated_at: '2024-11-15T00:00:00Z',
  },
  {
    id: '4',
    project_id: '2',
    title: 'User authentication flow',
    description: 'Implement biometric and PIN authentication',
    assignee_id: '5',
    assignee: mockUsers[4],
    reporter_id: '4',
    reporter: mockUsers[3],
    priority: 'urgent',
    status: 'in_progress',
    sla_hours: 48,
    estimated_hours: 32,
    logged_hours: 20,
    start_date: '2024-11-15T00:00:00Z',
    due_date: '2024-11-30T00:00:00Z',
    created_at: '2024-11-15T00:00:00Z',
    updated_at: '2024-11-20T00:00:00Z',
  },
];

// Role permissions helper
export const hasPermission = (role: AppRole, permission: string): boolean => {
  const permissions: Record<AppRole, string[]> = {
    super_admin: ['*'],
    manager: ['view_all', 'manage_leads', 'manage_projects', 'approve_conversions', 'view_financials'],
    bd_executive: ['create_leads', 'edit_leads', 'view_own_leads', 'convert_leads'],
    project_manager: ['manage_projects', 'create_tasks', 'assign_tasks', 'view_resources'],
    tech_lead: ['assign_tasks', 'approve_estimates', 'view_technical'],
    resource: ['view_own_tasks', 'log_time', 'update_task_status'],
    finance: ['view_financials', 'manage_invoices', 'export_reports'],
    auditor: ['view_only'],
  };

  const userPermissions = permissions[role];
  return userPermissions.includes('*') || userPermissions.includes(permission);
};