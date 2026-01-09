const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:9300/api';

interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: any[];
}

class ApiClient {
  private baseURL: string;
  private token: string | null;

  constructor() {
    this.baseURL = API_BASE_URL;
    this.token = localStorage.getItem('token');
  }

  private clearAuth() {
    this.setToken(null);
    localStorage.removeItem('user');
    localStorage.removeItem('role');
    localStorage.removeItem('permissions');
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('token', token);
    } else {
      localStorage.removeItem('token');
    }
  }

  private getHeaders(): HeadersInit {
    const headers: HeadersInit = {
      'Content-Type': 'application/json'
    };
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    return headers;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    const config: RequestInit = {
      ...options,
      headers: {
        ...this.getHeaders(),
        ...options.headers
      }
    };

    try {
      const response = await fetch(url, config);
      
      // Handle non-JSON responses
      let data;
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        data = await response.json();
      } else {
        data = { message: response.statusText || 'Request failed' };
      }

      // Handle 401 Unauthorized - token expired or invalid
      if (response.status === 401) {
        // Clear auth data on 401 (but don't recursively call logout())
        this.clearAuth();
        const error = new Error(data.message || 'Session expired. Please login again.');
        (error as any).status = 401;
        throw error;
      }

      if (!response.ok) {
        const error = new Error(data.message || 'Request failed');
        (error as any).status = response.status;
        throw error;
      }

      return data;
    } catch (error) {
      throw error;
    }
  }

  // Auth endpoints
  async login(email: string, password: string, roleId?: string) {
    const response = await this.request<{ token: string; user: any; role: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, roleId })
    });
    if (response.data?.token) {
      this.setToken(response.data.token);
    }
    return response;
  }

  async forgotPassword(email: string) {
    return this.request('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  }

  async resetPassword(token: string, password: string, confirmPassword: string) {
    return this.request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password, confirmPassword })
    });
  }

  async changePassword(currentPassword: string, newPassword: string, confirmPassword: string) {
    return this.request('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
    });
  }

  async getMe() {
    return this.request<{ user: any; role: any }>('/auth/me');
  }

  async initiateLogin(email: string, password: string, roleId?: string) {
    const response = await this.request<{ userId?: string; requiresVerification: boolean }>('/auth/initiate-login', {
      method: 'POST',
      body: JSON.stringify({ email, password, roleId })
    });
    return response;
  }

  async verifyCode(userId: string, code: string, roleId?: string) {
    const response = await this.request<{ token: string; user: any; role: any }>('/auth/verify-code', {
      method: 'POST',
      body: JSON.stringify({ userId, code, roleId })
    });
    if (response.data?.token) {
      this.setToken(response.data.token);
    }
    return response;
  }

  async resendCode(userId: string) {
    return this.request('/auth/resend-code', {
      method: 'POST',
      body: JSON.stringify({ userId })
    });
  }

  async logout() {
    try {
      // Invalidate token on backend (revoke access token)
      await this.request('/auth/logout', {
        method: 'POST',
      });
    } catch (e) {
      // Ignore network/auth errors on logout; still clear local state
      console.error('Logout error:', e);
    } finally {
      this.clearAuth();
    }
  }

  // User endpoints
  async getUsers() {
    return this.request<any[]>('/users');
  }

  async getUser(id: string) {
    return this.request(`/users/${id}`);
  }

  async createUser(userData: any) {
    return this.request('/users', {
      method: 'POST',
      body: JSON.stringify({
        ...userData,
        auditDescription: this.generateAuditDescription('CREATE', 'User', userData)
      })
    });
  }

  async updateUser(id: string, userData: any, oldUserData?: any) {
    return this.request(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...userData,
        auditDescription: this.generateAuditDescription('UPDATE', 'User', userData, oldUserData)
      })
    });
  }

  async updateUserStatus(id: string, status: 'active' | 'inactive', userData?: any) {
    return this.request(`/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        auditDescription: this.generateAuditDescription('UPDATE_STATUS', 'User', { status, ...userData })
      })
    });
  }

  async deleteUser(id: string, userData?: any) {
    return this.request(`/users/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({
        auditDescription: this.generateAuditDescription('DELETE', 'User', userData || {})
      })
    });
  }

  // Role endpoints
  async getRoles() {
    return this.request<any[]>('/roles');
  }

  // Public role endpoint (for login dropdown, no auth required)
  async getRolesPublic() {
    const url = `${this.baseURL}/roles/public`;
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        // Try to parse error message
        try {
          const data = await response.json();
          throw new Error(data.message || 'Request failed');
        } catch (parseError) {
          throw new Error(`Failed to fetch roles: ${response.status} ${response.statusText}`);
        }
      }
      
      const data = await response.json();
      return data;
    } catch (error: any) {
      // Log error but don't prevent page from rendering
      console.error('getRolesPublic error:', error);
      throw error;
    }
  }

  async getRole(id: string) {
    return this.request(`/roles/${id}`);
  }

  async createRole(roleData: any) {
    return this.request('/roles', {
      method: 'POST',
      body: JSON.stringify({
        ...roleData,
        auditDescription: this.generateAuditDescription('CREATE', 'Role', roleData)
      })
    });
  }

  async updateRole(id: string, roleData: any, oldRoleData?: any) {
    return this.request(`/roles/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...roleData,
        auditDescription: this.generateAuditDescription('UPDATE', 'Role', roleData, oldRoleData)
      })
    });
  }

  async updateRolePermissions(id: string, permissions: Record<string, boolean>, roleData?: any) {
    return this.request(`/roles/${id}/permissions`, {
      method: 'PATCH',
      body: JSON.stringify({
        permissions,
        auditDescription: this.generateAuditDescription('UPDATE_PERMISSIONS', 'Role', { permissions, ...roleData })
      })
    });
  }

  // Calendar endpoints
  async getCalendarEvents(filters: {
    from?: string;
    to?: string;
    eventType?: string;
    status?: string;
    page?: number;
    limit?: number;
  } = {}) {
    const queryParams = new URLSearchParams();
    if (filters.from) queryParams.append('from', filters.from);
    if (filters.to) queryParams.append('to', filters.to);
    if (filters.eventType) queryParams.append('eventType', filters.eventType);
    if (filters.status) queryParams.append('status', filters.status);
    if (filters.page) queryParams.append('page', String(filters.page));
    if (filters.limit) queryParams.append('limit', String(filters.limit));
    const query = queryParams.toString();
    return this.request<{ data: any[]; pagination: any }>(
      `/calendar-events${query ? `?${query}` : ''}`,
    );
  }

  async getCalendarEvent(id: string) {
    return this.request(`/calendar-events/${id}`);
  }

  async createCalendarEvent(eventData: any) {
    return this.request('/calendar-events', {
      method: 'POST',
      body: JSON.stringify({
        ...eventData,
        auditDescription: this.generateAuditDescription('CREATE', 'Calendar', eventData)
      }),
    });
  }

  async updateCalendarEvent(id: string, eventData: any, oldEventData?: any) {
    return this.request(`/calendar-events/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...eventData,
        auditDescription: this.generateAuditDescription('UPDATE', 'Calendar', eventData, oldEventData)
      }),
    });
  }

  async deleteCalendarEvent(id: string, eventData?: any) {
    return this.request(`/calendar-events/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({
        auditDescription: this.generateAuditDescription('DELETE', 'Calendar', eventData || {})
      }),
    });
  }

  // Settings endpoints
  async getSettings() {
    return this.request('/settings');
  }

  async updateSettings(payload: any) {
    return this.request('/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  // Audit log endpoints
  async getAuditLogs(filters: any = {}) {
    const queryParams = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== '' && value !== 'all') {
        queryParams.append(key, String(value));
      }
    });
    const query = queryParams.toString();
    return this.request<{ data: any[]; pagination: any }>(
      `/audit-logs${query ? `?${query}` : ''}`,
    );
  }

  async getAuditStats(filters: { from?: string; to?: string } = {}) {
    const queryParams = new URLSearchParams();
    if (filters.from) queryParams.append('from', filters.from);
    if (filters.to) queryParams.append('to', filters.to);
    const query = queryParams.toString();
    return this.request(`/audit-logs/stats${query ? `?${query}` : ''}`);
  }

  // Helper function to generate audit descriptions
  private generateAuditDescription(actionType: string, entityType: string, data: any, oldData?: any): string {
    switch (entityType) {
      case 'Lead':
        return this.generateLeadAuditDescription(actionType, data, oldData);
      case 'FollowUp':
        return this.generateFollowUpAuditDescription(actionType, data, oldData);
      case 'User':
        return this.generateUserAuditDescription(actionType, data, oldData);
      case 'Project':
        return this.generateProjectAuditDescription(actionType, data, oldData);
      case 'Task':
        return this.generateTaskAuditDescription(actionType, data, oldData);
      case 'Role':
        return this.generateRoleAuditDescription(actionType, data, oldData);
      case 'Calendar':
        return this.generateCalendarAuditDescription(actionType, data, oldData);
      case 'Client':
        return this.generateClientAuditDescription(actionType, data, oldData);
      default:
        return `${actionType} performed on ${entityType}`;
    }
  }

  private generateLeadAuditDescription(actionType: string, data: any, oldData?: any): string {
    switch (actionType) {
      case 'CREATE':
        return `Created lead "${data.clientName || 'Unknown'}" with value $${data.estimatedValue || 0}`;
      case 'UPDATE':
        const changes = this.compareObjects(oldData || {}, data);
        if (changes.length === 0) return 'Lead updated (no changes detected)';
        return `Updated lead "${data.clientName || oldData?.clientName || 'Unknown'}": ${changes.join(', ')}`;
      case 'DELETE':
        return `Deleted lead "${data.clientName || 'Unknown'}"`;
      case 'CHANGE_STATUS':
        return `Changed lead status to "${data.status}"`;
      default:
        return `${actionType} performed on lead`;
    }
  }

  private generateFollowUpAuditDescription(actionType: string, data: any, oldData?: any): string {
    switch (actionType) {
      case 'CREATE':
        return `Created follow-up scheduled for ${new Date(data.scheduledAt).toLocaleDateString()}`;
      case 'UPDATE':
        const changes = this.compareObjects(oldData || {}, data);
        return `Updated follow-up: ${changes.join(', ')}`;
      case 'DELETE':
        return `Deleted follow-up scheduled for ${new Date(data.scheduledAt || oldData?.scheduledAt).toLocaleDateString()}`;
      case 'COMPLETE':
        return `Completed follow-up ${data.outcome ? `with outcome: "${data.outcome}"` : ''}`;
      default:
        return `${actionType} performed on follow-up`;
    }
  }

  private generateUserAuditDescription(actionType: string, data: any, oldData?: any): string {
    switch (actionType) {
      case 'CREATE':
        return `Created user "${data.name || 'Unknown'}" with role "${data.role || 'Unknown'}"`;
      case 'UPDATE':
        const changes = this.compareObjects(oldData || {}, data);
        return `Updated user "${data.name || oldData?.name || 'Unknown'}": ${changes.join(', ')}`;
      case 'UPDATE_STATUS':
        return `Changed user status to "${data.status}"`;
      case 'DELETE':
        return `Deleted user "${data.name || 'Unknown'}"`;
      default:
        return `${actionType} performed on user`;
    }
  }

  private generateProjectAuditDescription(actionType: string, data: any, oldData?: any): string {
    switch (actionType) {
      case 'CREATE':
        return `Created project "${data.name || 'Unknown'}" with value $${data.contractValue || 0}`;
      case 'UPDATE':
        const changes = this.compareObjects(oldData || {}, data);
        return `Updated project "${data.name || oldData?.name || 'Unknown'}": ${changes.join(', ')}`;
      case 'UPDATE_STATUS':
        return `Changed project status to "${data.status}"`;
      case 'DELETE':
        return `Deleted project "${data.name || 'Unknown'}"`;
      default:
        return `${actionType} performed on project`;
    }
  }

  private generateTaskAuditDescription(actionType: string, data: any, oldData?: any): string {
    switch (actionType) {
      case 'CREATE':
        return `Created task "${data.title || 'Unknown'}"`;
      case 'UPDATE':
        const changes = this.compareObjects(oldData || {}, data);
        return `Updated task "${data.title || oldData?.title || 'Unknown'}": ${changes.join(', ')}`;
      case 'UPDATE_STATUS':
        return `Changed task "${data.title || 'Unknown'}" status to "${data.status}"`;
      case 'ASSIGN':
        return `Assigned task to user`;
      case 'LOG_HOURS':
        return `Logged ${data.hours} hours on task`;
      case 'DELETE':
        return `Deleted task "${data.title || 'Unknown'}"`;
      default:
        return `${actionType} performed on task`;
    }
  }

  private generateRoleAuditDescription(actionType: string, data: any, oldData?: any): string {
    switch (actionType) {
      case 'CREATE':
        return `Created role "${data.roleName || 'Unknown'}"`;
      case 'UPDATE':
        const changes = this.compareObjects(oldData || {}, data);
        return `Updated role "${data.roleName || oldData?.roleName || 'Unknown'}": ${changes.join(', ')}`;
      case 'UPDATE_PERMISSIONS':
        return `Updated permissions for role "${data.roleName || 'Unknown'}"`;
      default:
        return `${actionType} performed on role`;
    }
  }

  private generateCalendarAuditDescription(actionType: string, data: any, oldData?: any): string {
    switch (actionType) {
      case 'CREATE':
        return `Created calendar event "${data.title || 'Unknown'}"`;
      case 'UPDATE':
        const changes = this.compareObjects(oldData || {}, data);
        return `Updated calendar event "${data.title || oldData?.title || 'Unknown'}": ${changes.join(', ')}`;
      case 'DELETE':
        return `Deleted calendar event "${data.title || 'Unknown'}"`;
      default:
        return `${actionType} performed on calendar event`;
    }
  }

  private generateClientAuditDescription(actionType: string, data: any, oldData?: any): string {
    switch (actionType) {
      case 'CREATE':
        return `Created client "${data.name || data.clientName || 'Unknown'}"`;
      case 'UPDATE':
        const changes = this.compareObjects(oldData || {}, data);
        return `Updated client "${data.name || data.clientName || oldData?.name || oldData?.clientName || 'Unknown'}": ${changes.join(', ')}`;
      case 'UPDATE_STATUS':
        return `Changed client status to "${data.status}"`;
      case 'DELETE':
        return `Deleted client "${data.name || data.clientName || 'Unknown'}"`;
      default:
        return `${actionType} performed on client`;
    }
  }

  private compareObjects(oldObj: any, newObj: any): string[] {
    const changes: string[] = [];

    // Handle specific field mappings for better descriptions
    const fieldLabels: Record<string, string> = {
      clientName: 'client name',
      contactName: 'contact name',
      email: 'email',
      phone: 'phone',
      country: 'country',
      leadSource: 'lead source',
      status: 'status',
      estimatedValue: 'estimated value',
      nextActionAt: 'next action date',
      notes: 'notes',
      followUpNotes: 'follow-up notes',
      assignedTo: 'assigned to',
      name: 'name',
      role: 'role',
      active: 'active status',
      contractValue: 'contract value',
      startDate: 'start date',
      endDate: 'end date',
      title: 'title',
      description: 'description',
      priority: 'priority',
      slaHours: 'SLA hours',
      estimatedHours: 'estimated hours',
      loggedHours: 'logged hours',
      
      dueDate: 'due date',
      assigneeId: 'assignee',
      roleName: 'role name',
      permissions: 'permissions',
      scheduledAt: 'scheduled date',
      completedAt: 'completed date',
      outcome: 'outcome',
      nextFollowUpAt: 'next follow-up date',
    };

    const keys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);

    for (const key of keys) {
      const oldValue = oldObj[key];
      const newValue = newObj[key];

      // Skip internal fields and unchanged values
      if (key.startsWith('_') || key === 'updatedAt' || key === 'createdAt' || key === 'id' || key === '_id') {
        continue;
      }

      if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
        const label = fieldLabels[key] || key;

        if (oldValue === undefined || oldValue === null || oldValue === '') {
          changes.push(`${label} set to "${this.formatValue(newValue)}"`);
        } else if (newValue === undefined || newValue === null || newValue === '') {
          changes.push(`${label} cleared (was "${this.formatValue(oldValue)}")`);
        } else {
          changes.push(`${label} changed from "${this.formatValue(oldValue)}" to "${this.formatValue(newValue)}"`);
        }
      }
    }

    return changes;
  }

  private formatValue(value: any): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (value instanceof Date) return value.toLocaleDateString();
    if (typeof value === 'object' && value.toISOString) return new Date(value).toLocaleDateString();
    if (typeof value === 'number' && (value > 1000)) return `$${value.toLocaleString()}`; // Assume currency for large numbers
    return String(value);
  }

  // Lead endpoints
  async getLeads(filters: { status?: string; assignedTo?: string; page?: number; limit?: number } = {}) {
    const queryParams = new URLSearchParams();
    if (filters.status) queryParams.append('status', filters.status);
    if (filters.assignedTo) queryParams.append('assignedTo', filters.assignedTo);
    if (filters.page) queryParams.append('page', String(filters.page));
    if (filters.limit) queryParams.append('limit', String(filters.limit));
    const query = queryParams.toString();
    return this.request<{ data: any[]; pagination?: { total: number; page: number; pages: number } }>(`/leads${query ? `?${query}` : ''}`);
  }

  async getLead(id: string) {
    return this.request(`/leads/${id}`);
  }

  async createLead(leadData: any) {
    return this.request('/leads', {
      method: 'POST',
      body: JSON.stringify({
        ...leadData,
        auditDescription: this.generateAuditDescription('CREATE', 'Lead', leadData)
      })
    });
  }

  async updateLead(id: string, leadData: any, oldLeadData?: any) {
    return this.request(`/leads/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...leadData,
        auditDescription: this.generateAuditDescription('UPDATE', 'Lead', leadData, oldLeadData)
      })
    });
  }

  async assignLead(id: string, assignedTo: string) {
    return this.request(`/leads/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ assignedTo })
    });
  }

  async changeLeadStatus(id: string, status: string, leadData?: any) {
    return this.request(`/leads/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        auditDescription: this.generateAuditDescription('CHANGE_STATUS', 'Lead', { status, ...leadData })
      })
    });
  }

  async deleteLead(id: string, leadData?: any) {
    return this.request(`/leads/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({
        auditDescription: this.generateAuditDescription('DELETE', 'Lead', leadData || {})
      })
    });
  }

  // Project endpoints
  async getProjects(filters: {
    page?: number;
    limit?: number;
    status?: string;
    clientName?: string;
    projectManager?: string;
    search?: string;
  } = {}) {
    const queryParams = new URLSearchParams();
    if (filters.page) queryParams.append('page', String(filters.page));
    if (filters.limit) queryParams.append('limit', String(filters.limit));
    if (filters.status) queryParams.append('status', filters.status);
    if (filters.clientName) queryParams.append('clientName', filters.clientName);
    if (filters.projectManager) queryParams.append('projectManager', filters.projectManager);
    if (filters.search) queryParams.append('search', filters.search);
    const query = queryParams.toString();
    return this.request<{ data: any[]; pagination: any }>(`/projects${query ? `?${query}` : ''}`);
  }

  async getProject(id: string) {
    return this.request(`/projects/${id}`);
  }

  async getProjectStats() {
    return this.request('/projects/stats');
  }

  async createProject(projectData: any) {
    return this.request('/projects', {
      method: 'POST',
      body: JSON.stringify({
        ...projectData,
        auditDescription: this.generateAuditDescription('CREATE', 'Project', projectData)
      })
    });
  }

  async updateProject(id: string, projectData: any, oldProjectData?: any) {
    return this.request(`/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...projectData,
        auditDescription: this.generateAuditDescription('UPDATE', 'Project', projectData, oldProjectData)
      })
    });
  }

  async updateProjectStatus(id: string, status: string, projectData?: any) {
    return this.request(`/projects/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        auditDescription: this.generateAuditDescription('UPDATE_STATUS', 'Project', { status, ...projectData })
      })
    });
  }

  async updateProjectProgress(id: string, progress: number, projectData?: any) {
    return this.request(`/projects/${id}/progress`, {
      method: 'PATCH',
      body: JSON.stringify({
        progress,
        auditDescription: this.generateAuditDescription('CHANGE_PROGRESS', 'Project', { progress, ...projectData })
      })
    });
  }

  async deleteProject(id: string, projectData?: any) {
    return this.request(`/projects/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({
        auditDescription: this.generateAuditDescription('DELETE', 'Project', projectData || {})
      })
    });
  }

  // Task endpoints
  async getTasks(filters: {
    page?: number;
    limit?: number;
    status?: string;
    priority?: string;
    projectId?: string;
    assigneeId?: string;
    search?: string;
  } = {}) {
    const queryParams = new URLSearchParams();
    if (filters.page) queryParams.append('page', String(filters.page));
    if (filters.limit) queryParams.append('limit', String(filters.limit));
    if (filters.status) queryParams.append('status', filters.status);
    if (filters.priority) queryParams.append('priority', filters.priority);
    if (filters.projectId) queryParams.append('projectId', filters.projectId);
    if (filters.assigneeId) queryParams.append('assigneeId', filters.assigneeId);
    if (filters.search) queryParams.append('search', filters.search);
    const query = queryParams.toString();
    return this.request<{ data: any[]; pagination: any }>(`/tasks${query ? `?${query}` : ''}`);
  }

  async getTask(id: string) {
    return this.request(`/tasks/${id}`);
  }

  async createTask(taskData: any) {
    return this.request('/tasks', {
      method: 'POST',
      body: JSON.stringify({
        ...taskData,
        auditDescription: this.generateAuditDescription('CREATE', 'Task', taskData)
      })
    });
  }

  async updateTask(id: string, taskData: any, oldTaskData?: any) {
    return this.request(`/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...taskData,
        auditDescription: this.generateAuditDescription('UPDATE', 'Task', taskData, oldTaskData)
      })
    });
  }

  async updateTaskStatus(id: string, status: string, taskData?: any) {
    return this.request(`/tasks/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        auditDescription: this.generateAuditDescription('UPDATE_STATUS', 'Task', { status, ...taskData })
      })
    });
  }

  async assignTask(id: string, assigneeId: string, taskData?: any) {
    return this.request(`/tasks/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({
        assigneeId,
        auditDescription: this.generateAuditDescription('ASSIGN', 'Task', { assigneeId, ...taskData })
      })
    });
  }

  async logTaskHours(id: string, hours: number, taskData?: any) {
    return this.request(`/tasks/${id}/log-hours`, {
      method: 'POST',
      body: JSON.stringify({
        hours,
        auditDescription: this.generateAuditDescription('LOG_HOURS', 'Task', { hours, ...taskData })
      })
    });
  }

  async deleteTask(id: string, taskData?: any) {
    return this.request(`/tasks/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({
        auditDescription: this.generateAuditDescription('DELETE', 'Task', taskData || {})
      })
    });
  }

  // Resource endpoints
  async getResources(filters: {
    page?: number;
    limit?: number;
    roleId?: string;
    search?: string;
    status?: string;
  } = {}) {
    const queryParams = new URLSearchParams();
    if (filters.page) queryParams.append('page', String(filters.page));
    if (filters.limit) queryParams.append('limit', String(filters.limit));
    if (filters.roleId) queryParams.append('roleId', filters.roleId);
    if (filters.search) queryParams.append('search', filters.search);
    if (filters.status) queryParams.append('status', filters.status);
    const query = queryParams.toString();
    return this.request<{ data: any[]; pagination: any }>(`/resources${query ? `?${query}` : ''}`);
  }

  async getResource(id: string) {
    return this.request(`/resources/${id}`);
  }

  async getResourceStats() {
    return this.request('/resources/stats');
  }

  async getResourcesByRole(roleId: string) {
    return this.request(`/resources/by-role/${roleId}`);
  }

  // Client endpoints
  async getClients(filters: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
  } = {}) {
    const queryParams = new URLSearchParams();
    if (filters.page) queryParams.append('page', String(filters.page));
    if (filters.limit) queryParams.append('limit', String(filters.limit));
    if (filters.search) queryParams.append('search', filters.search);
    if (filters.status) queryParams.append('status', filters.status);
    const query = queryParams.toString();
    return this.request<{ data: any[]; pagination: any }>(`/clients${query ? `?${query}` : ''}`);
  }

  async getClient(id: string) {
    return this.request(`/clients/${id}`);
  }

  async createClient(clientData: any) {
    return this.request('/clients', {
      method: 'POST',
      body: JSON.stringify({
        ...clientData,
        auditDescription: this.generateAuditDescription('CREATE', 'Client', clientData)
      })
    });
  }

  async updateClient(id: string, clientData: any, oldClientData?: any) {
    return this.request(`/clients/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...clientData,
        auditDescription: this.generateAuditDescription('UPDATE', 'Client', clientData, oldClientData)
      })
    });
  }

  async updateClientStatus(id: string, status: string, clientData?: any) {
    return this.request(`/clients/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        auditDescription: this.generateAuditDescription('UPDATE_STATUS', 'Client', { status, ...clientData })
      })
    });
  }

  async deleteClient(id: string, clientData?: any) {
    return this.request(`/clients/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({
        auditDescription: this.generateAuditDescription('DELETE', 'Client', clientData || {})
      })
    });
  }

  async getClientStats() {
    return this.request('/clients/stats');
  }

  // Notification endpoints
  async getNotifications(filters: { page?: number; limit?: number; onlyUnread?: boolean } = {}) {
    const queryParams = new URLSearchParams();
    if (filters.page) queryParams.append('page', String(filters.page));
    if (filters.limit) queryParams.append('limit', String(filters.limit));
    if (filters.onlyUnread !== undefined) queryParams.append('onlyUnread', String(filters.onlyUnread));
    const query = queryParams.toString();
    return this.request<{ data: any[]; pagination: any }>(`/notifications${query ? `?${query}` : ''}`);
  }

  async markNotificationRead(id: string) {
    return this.request(`/notifications/${id}/read`, {
      method: 'PATCH',
    });
  }

  async markAllNotificationsRead() {
    return this.request('/notifications/read-all', {
      method: 'PATCH',
    });
  }

  async createManualNotification(payload: any) {
    return this.request('/notifications/manual', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Alerts endpoints
  async getAlerts() {
    return this.request<{
      missed: { tasks: any[]; followups: any[]; total: number };
      today: { tasks: any[]; followups: any[]; total: number };
      upcoming: { tasks: any[]; followups: any[]; total: number };
      summary: { totalMissed: number; totalToday: number; totalUpcoming: number; totalAlerts: number };
    }>('/alerts');
  }

  // Follow-up endpoints
  async getFollowUps(leadId: string) {
    return this.request<any[]>(`/leads/${leadId}/follow-ups`);
  }

  async createFollowUp(leadId: string, followUpData: {
    scheduledAt: string;
    notes: string;
    nextFollowUpAt?: string;
  }) {
    return this.request('/leads/' + leadId + '/follow-ups', {
      method: 'POST',
      body: JSON.stringify({
        ...followUpData,
        auditDescription: this.generateAuditDescription('CREATE', 'FollowUp', followUpData)
      })
    });
  }

  async updateFollowUp(id: string, followUpData: {
    scheduledAt?: string;
    notes?: string;
    nextFollowUpAt?: string;
  }) {
    return this.request(`/follow-ups/${id}`, {
      method: 'PUT',
      body: JSON.stringify(followUpData)
    });
  }

  async completeFollowUp(id: string, data?: {
    outcome?: string;
    nextFollowUpAt?: string;
  }, followUpData?: any) {
    return this.request(`/follow-ups/${id}/complete`, {
      method: 'PATCH',
      body: JSON.stringify({
        ...(data || {}),
        auditDescription: this.generateAuditDescription('COMPLETE', 'FollowUp', data || {}, followUpData)
      })
    });
  }

  async deleteFollowUp(id: string, followUpData?: any) {
    return this.request(`/follow-ups/${id}`, {
      method: 'DELETE',
      body: JSON.stringify({
        auditDescription: this.generateAuditDescription('DELETE', 'FollowUp', followUpData || {})
      })
    });
  }

  // Financials endpoints
  async getFinancialOverview() {
    return this.request('/financials/overview');
  }

  async getFinancialInvoices(filters: { status?: string; limit?: number } = {}) {
    const queryParams = new URLSearchParams();
    if (filters.status) queryParams.append('status', filters.status);
    if (filters.limit) queryParams.append('limit', String(filters.limit));
    const query = queryParams.toString();
    return this.request(`/financials/invoices${query ? `?${query}` : ''}`);
  }

  // Domain endpoints
  async getDomains() {
    return this.request<any[]>('/domains');
  }

  async createDomain(domainData: { name: string; displayName: string; color?: string }) {
    return this.request('/domains', {
      method: 'POST',
      body: JSON.stringify(domainData)
    });
  }

  async updateDomain(id: string, domainData: { name?: string; displayName?: string; color?: string }) {
    return this.request(`/domains/${id}`, {
      method: 'PUT',
      body: JSON.stringify(domainData)
    });
  }

  async deleteDomain(id: string) {
    return this.request(`/domains/${id}`, {
      method: 'DELETE'
    });
  }

  // Comment endpoints
  async getComments(leadId: string) {
    // Backend exposes /api/comments/:leadId
    return this.request<any[]>(`/comments/${leadId}`);
  }

  async createComment(leadId: string, content: string) {
    return this.request('/comments', {
      method: 'POST',
      body: JSON.stringify({ leadId, content })
    });
  }

  async updateComment(id: string, content: string) {
    return this.request(`/comments/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ content })
    });
  }

  async deleteComment(id: string) {
    return this.request(`/comments/${id}`, {
      method: 'DELETE'
    });
  }

  // Chat endpoints
  async getChats(params: { page?: number; limit?: number } = {}) {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.append('page', String(params.page));
    if (params.limit) queryParams.append('limit', String(params.limit));
    const query = queryParams.toString();
    return this.request(`/chats${query ? `?${query}` : ''}`);
  }

  async createDirectChat(participantId: string) {
    return this.request('/chats/direct', {
      method: 'POST',
      body: JSON.stringify({ participantId })
    });
  }

  async getChatMessages(chatId: string, params: { page?: number; limit?: number } = {}) {
    const queryParams = new URLSearchParams();
    if (params.page) queryParams.append('page', String(params.page));
    if (params.limit) queryParams.append('limit', String(params.limit));
    const query = queryParams.toString();
    return this.request(`/chats/${chatId}/messages${query ? `?${query}` : ''}`);
  }

  async searchChatUsers(query: string) {
    return this.request(`/chats/users/search?query=${encodeURIComponent(query)}`);
  }
}

export const api = new ApiClient();
export default api;


