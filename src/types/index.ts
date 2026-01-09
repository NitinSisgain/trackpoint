export type AppRole = 
  | 'super_admin'
  | 'manager'
  | 'bd_executive'
  | 'project_manager'
  | 'tech_lead'
  | 'resource'
  | 'finance'
  | 'auditor';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: AppRole;
  team_id?: string;
  country?: string;
  ctc?: number;
  hourly_rate?: number;
  active: boolean;
  avatar?: string;
  created_at: string;
  updated_at: string;
}

export type LeadStatus =
  | 'new'
  | 'contacted'
  | 'dead'
  | 'proposal_submitted'
  | 'negotiation'
  | 'won'
  | 'lost';

export type LeadSource =
  | 'website'
  | 'referral'
  | 'cold_call'
  | 'linkedin'
  | 'email_campaign'
  | 'trade_show'
  | 'other';

export interface FollowUp {
  id: string;
  lead_id: string;
  scheduled_at: string;
  completed_at?: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'overdue';
  notes: string;
  outcome?: string;
  next_follow_up_at?: string;
  created_by: string;
  created_by_user?: User;
  completed_by?: string;
  completed_by_user?: User;
  created_at: string;
  updated_at: string;
}

export interface Lead {
  id: string;
  client_name: string;
  contact_name: string;
  email: string;
  phone?: string;
  account_manager_id: string;
  account_manager?: User;
  country?: string;
  lead_status: LeadStatus;
  lead_source: LeadSource;
  proposal_submission_date?: string;
  lead_received_date?: string;
  domain?: string;
  domain_details?: Domain;
  next_action_at?: string;
  estimated_value?: number;
  notes?: string;
  follow_ups?: FollowUp[];
  created_by: string;
  created_at: string;
  updated_at: string;
  archived: boolean;
}

export interface Domain {
  id: string;
  name: string;
  displayName: string;
  color: string;
  createdBy?: string;
  isDefault: boolean;
  created_at: string;
  updated_at: string;
}

export type ProjectStatus = 
  | 'planning'
  | 'active'
  | 'on_hold'
  | 'completed'
  | 'cancelled';

export interface Project {
  id: string;
  project_code: string;
  lead_id?: string;
  name: string;
  client_name: string;
  pm_id: string;
  pm?: User;
  tech_lead_id?: string;
  tech_lead?: User;
  status: ProjectStatus;
  start_date: string;
  end_date?: string;
  contract_value: number;
  milestones?: Milestone[];
  billing_cycle?: string;
  created_at: string;
  updated_at: string;
}

export interface Milestone {
  id: string;
  name: string;
  date: string;
  deliverable: string;
  percent: number;
  invoice_trigger: boolean;
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'review' | 'qa' | 'done';

export interface Task {
  id: string;
  project_id: string;
  project?: Project;
  parent_task_id?: string;
  title: string;
  description?: string;
  assignee_id?: string;
  assignee?: User;
  reporter_id: string;
  reporter?: User;
  priority: TaskPriority;
  status: TaskStatus;
  sla_hours?: number;
  estimated_hours?: number;
  logged_hours?: number;
  start_date?: string;
  due_date?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface Comment {
  id: string;
  lead_id: string;
  user_id: string;
  user?: User;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface Activity {
  id: string;
  entity_type: string;
  entity_id: string;
  activity_type: string;
  notes?: string;
  performed_by: string;
  user?: User;
  timestamp: string;
}