import { useEffect, useState } from 'react';
import { Plus, Search, MoreVertical, Calendar, DollarSign, Users, TrendingUp, ChevronLeft, ChevronRight, CheckCircle2, ListFilter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Project, ProjectStatus } from '@/types';
import { toast } from 'sonner';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { ConfirmationDialog, useConfirmationDialog } from '@/components/ConfirmationDialog';
import { FilterPanel, FilterOption, FilterValues } from '@/components/FilterPanel';
import { ExportPanel } from '@/components/ExportPanel';
import api from '@/lib/api';
import { getCurrentUser, getPermissions } from '@/lib/mockData';

const statusColors: Record<ProjectStatus, string> = {
  planning: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  active: 'bg-success/10 text-success border-success/20',
  on_hold: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  completed: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
  cancelled: 'bg-muted text-muted-foreground border-border',
};

// Filter options for Projects
const projectFilterOptions: FilterOption[] = [
  {
    key: 'search',
    label: 'Search',
    type: 'text',
    placeholder: 'Search by project name, code, or client',
  },
  {
    key: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'planning', label: 'Planning' },
      { value: 'active', label: 'Active' },
      { value: 'on_hold', label: 'On Hold' },
      { value: 'completed', label: 'Completed' },
      { value: 'cancelled', label: 'Cancelled' },
    ],
  },
  {
    key: 'projectManager',
    label: 'Project Manager',
    type: 'select',
    options: [], // Will be populated with users
  },
  {
    key: 'client',
    label: 'Client',
    type: 'select',
    options: [], // Will be populated with clients
  },
  {
    key: 'dateRange',
    label: 'Start Date',
    type: 'daterange',
  },
];

const Projects = () => {
  const [projects, setProjects] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const confirmationDialog = useConfirmationDialog();
  const [stats, setStats] = useState({
    totalProjects: 0,
    active: 0,
    totalValue: 0,
    avgProgress: 0
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    pages: 0
  });

  // Filter state
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [filterValues, setFilterValues] = useState<FilterValues>({
    search: '',
    status: 'all',
    projectManager: 'all',
    client: 'all',
    dateRange: null,
  });

  // Dynamic filter options
  const [dynamicFilterOptions, setDynamicFilterOptions] = useState<FilterOption[]>(projectFilterOptions);

  // Filter handlers
  const handleFilterChange = (key: string, value: any) => {
    setFilterValues(prev => ({ ...prev, [key]: value }));
  };

  const handleFilterReset = () => {
    setFilterValues({
      search: '',
      status: 'all',
      projectManager: 'all',
      client: 'all',
      dateRange: null,
    });
  };

  // Export columns for Projects
  const projectExportColumns = [
    { key: 'project_code', label: 'Project Code' },
    { key: 'name', label: 'Project Name' },
    { key: 'client_name', label: 'Client Name' },
    { key: 'status', label: 'Status' },
    { key: 'contract_value', label: 'Contract Value', format: (value: number) => `$${(value || 0).toLocaleString()}` },
    { key: 'start_date', label: 'Start Date', format: (value: string) => value ? new Date(value).toLocaleDateString() : '' },
    { key: 'end_date', label: 'End Date', format: (value: string) => value ? new Date(value).toLocaleDateString() : '' },
    { key: 'pm', label: 'Project Manager', format: (value: any) => value?.name || '' },
    { key: 'created_at', label: 'Created Date', format: (value: string) => new Date(value).toLocaleDateString() },
  ];

  const [newProject, setNewProject] = useState({
    projectCode: '',
    name: '',
    clientId: '',
    clientName: '',
    leadId: '',
    description: '',
    status: 'planning',
    contractValue: '',
    duration: '',
    startDate: undefined as Date | undefined,
    endDate: undefined as Date | undefined,
    progress: 0,
    projectManager: '',
    technicalLead: '',
    designer: '',
    frontendDeveloper: '',
    backendDeveloper: '',
    qa: '',
    billingCycle: 'milestone'
  });

  const [editProject, setEditProject] = useState({
    projectCode: '',
    name: '',
    clientId: '',
    clientName: '',
    leadId: '',
    description: '',
    status: 'planning',
    contractValue: '',
    duration: '',
    startDate: undefined as Date | undefined,
    endDate: undefined as Date | undefined,
    progress: 0,
    projectManager: '',
    technicalLead: '',
    designer: '',
    frontendDeveloper: '',
    backendDeveloper: '',
    qa: '',
    billingCycle: 'milestone'
  });

  const currentUser = getCurrentUser();
  const permissions = getPermissions();
  const hasAdminAccess = permissions['*'] === true || permissions['all'] === true;
  const canCreateProject = hasAdminAccess || permissions['projects.create'] === true;
  const canUpdateAnyProject = hasAdminAccess || permissions['projects.update'] === true;
  const canDeleteAnyProject = hasAdminAccess || permissions['projects.delete'] === true;

  const canEditProjectEntity = (project: any) => {
    if (canUpdateAnyProject) return true;
    const userId = currentUser?.id;
    if (!userId) return false;
    return (
      project.pm_id === userId ||
      project.tech_lead_id === userId ||
      project.created_by === userId
    );
  };

  const canDeleteProjectEntity = (project: any) => {
    if (canDeleteAnyProject) return true;
    const userId = currentUser?.id;
    if (!userId) return false;
    return project.created_by === userId;
  };

  // Map API project to UI project shape
  const mapProject = (apiProject: any) => ({
    id: apiProject._id,
    project_code: apiProject.projectCode,
    name: apiProject.name,
    client_id: apiProject.clientId?._id || apiProject.clientId,
    client_name: apiProject.clientName || apiProject.clientId?.name,
    lead_id: apiProject.leadId?._id || apiProject.leadId,
    description: apiProject.description,
    status: apiProject.status,
    contract_value: apiProject.contractValue,
    duration: apiProject.duration,
    start_date: apiProject.startDate,
    end_date: apiProject.endDate,
    progress: apiProject.progress || 0,
    pm_id: apiProject.projectManager?._id || apiProject.projectManager,
    pm: apiProject.projectManager,
    tech_lead_id: apiProject.technicalLead?._id || apiProject.technicalLead,
    tech_lead: apiProject.technicalLead,
    designer: apiProject.designer,
    frontend_developer: apiProject.frontendDeveloper,
    backend_developer: apiProject.backendDeveloper,
    qa: apiProject.qa,
    team_members: apiProject.teamMembers || [],
    milestones: apiProject.milestones || [],
    billing_cycle: apiProject.billingCycle,
    created_by: apiProject.createdBy,
    created_at: apiProject.createdAt,
    updated_at: apiProject.updatedAt,
    // Task counts
    taskCount: apiProject.taskCount || 0,
    completedTaskCount: apiProject.completedTaskCount || 0,
    activeTaskCount: apiProject.activeTaskCount || 0
  });

  const loadUsers = async () => {
    try {
      const response = await api.getUsers();
      if (response.success && Array.isArray(response.data)) {
        setUsers(response.data);
        // Update filter options with PM options
        setDynamicFilterOptions(prev => prev.map(option => {
          if (option.key === 'projectManager') {
            return {
              ...option,
              options: response.data.map((user: any) => ({
                value: user._id,
                label: user.name
              }))
            };
          }
          return option;
        }));
      }
    } catch (error: any) {
      console.error('Failed to fetch users', error);
    }
  };

  const loadRoles = async () => {
    try {
      const response = await api.getRoles();
      if (response.success && Array.isArray(response.data)) {
        setRoles(response.data);
      }
    } catch (error: any) {
      console.error('Failed to fetch roles', error);
    }
  };

  // Helper function to get role ID by role name
  const getRoleIdByName = (roleName: string): string | null => {
    const role = roles.find(r => r.roleName === roleName);
    return role?._id || role?.id || null;
  };

  // Helper function to filter users by role name
  const getUsersByRoleName = (roleName: string) => {
    const roleId = getRoleIdByName(roleName);
    if (!roleId) return users.filter(u => u.status === 'active');
    return users.filter(u => (u.roleId?._id || u.roleId) === roleId && u.status === 'active');
  };

  const loadProjects = async (page = 1) => {
    try {
      setLoading(true);
      const filters: any = {
        page,
        limit: pagination.limit
      };

      if (filterValues.status !== 'all') {
        filters.status = filterValues.status;
      }

      if (filterValues.search) {
        filters.search = filterValues.search;
      }

      if (filterValues.projectManager !== 'all') {
        filters.pm_id = filterValues.projectManager;
      }

      if (filterValues.client !== 'all') {
        filters.client_id = filterValues.client;
      }

      // Date range filtering (client-side for now, could be moved to server)
      if (filterValues.dateRange?.start) {
        filters.start_date_from = filterValues.dateRange.start;
      }
      if (filterValues.dateRange?.end) {
        filters.start_date_to = filterValues.dateRange.end;
      }

      const [projectsResponse, statsResponse] = await Promise.all([
        api.getProjects(filters),
        api.getProjectStats()
      ]);

      if (projectsResponse.success && Array.isArray(projectsResponse.data)) {
        setProjects(projectsResponse.data.map(mapProject));
        if ((projectsResponse as any).pagination) {
          setPagination({
            page: (projectsResponse as any).pagination.page,
            limit: (projectsResponse as any).pagination.limit,
            total: (projectsResponse as any).pagination.total,
            pages: (projectsResponse as any).pagination.pages
          });
        }
      }

      if (statsResponse.success && statsResponse.data) {
        setStats(statsResponse.data as any);
      }
    } catch (error: any) {
      console.error('Failed to fetch projects', error);
      toast.error(error.message || 'Failed to fetch projects');
      setProjects([]);
    } finally {
      setLoading(false);
    }
  };

  const loadClients = async () => {
    try {
      const response = await api.getClients({ limit: 1000, status: 'active' });
      if (response.success && Array.isArray(response.data)) {
        setClients(response.data);
        // Update filter options with client options
        setDynamicFilterOptions(prev => prev.map(option => {
          if (option.key === 'client') {
            return {
              ...option,
              options: Array.isArray(response.data) ? response.data.map((client: any) => ({
                value: client._id,
                label: client.name
              })) : []
            };
          }
          return option;
        }));
      }
    } catch (error: any) {
      console.error('Failed to fetch clients', error);
    }
  };

  useEffect(() => {
    loadUsers();
    loadRoles();
    loadClients();
  }, []);

  useEffect(() => {
    loadProjects(pagination.page);
  }, [filterValues, pagination.page]);

  const handleAddProject = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setLoading(true);
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
      const payload = {
        projectCode: newProject.projectCode.toUpperCase(),
        name: newProject.name,
        clientId: newProject.clientId,
        leadId: newProject.leadId || undefined,
        description: newProject.description || undefined,
        status: newProject.status,
        contractValue: Number(newProject.contractValue) || 0,
        duration: Number(newProject.duration) || 0,
        startDate: newProject.startDate ? newProject.startDate.toISOString() : new Date().toISOString(),
        progress: 0,
        projectManager: newProject.projectManager,
        technicalLead: (newProject.technicalLead && newProject.technicalLead !== '__none__') ? newProject.technicalLead : undefined,
        designer: (newProject.designer && newProject.designer !== '__none__') ? newProject.designer : undefined,
        frontendDeveloper: (newProject.frontendDeveloper && newProject.frontendDeveloper !== '__none__') ? newProject.frontendDeveloper : undefined,
        backendDeveloper: (newProject.backendDeveloper && newProject.backendDeveloper !== '__none__') ? newProject.backendDeveloper : undefined,
        qa: (newProject.qa && newProject.qa !== '__none__') ? newProject.qa : undefined,
        billingCycle: newProject.billingCycle
      };

      const response = await api.createProject(payload);
      if (response.success) {
        toast.success('Project created successfully');
        setIsAddDialogOpen(false);
        setNewProject({
          projectCode: '',
          name: '',
          clientId: '',
          clientName: '',
          leadId: '',
          description: '',
          status: 'planning',
          contractValue: '',
          duration: '',
          startDate: undefined,
          endDate: undefined,
          progress: 0,
          projectManager: '',
          technicalLead: '',
          designer: '',
          frontendDeveloper: '',
          backendDeveloper: '',
          qa: '',
          billingCycle: 'milestone'
        });
        await loadProjects(pagination.page);
        await loadProjects(1); // Reload stats
      } else {
        toast.error(response.message || 'Failed to create project');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to create project');
    } finally {
      setLoading(false);
    }
  };

  const openViewProject = (project: any) => {
    setSelectedProject(project);
    setIsViewDialogOpen(true);
  };

  const openEditProject = (project: any) => {
    setSelectedProject(project);
    setEditProject({
      projectCode: project.project_code,
      name: project.name,
      clientId: project.client_id || '',
      clientName: project.client_name,
      leadId: project.lead_id || '',
      description: project.description || '',
      status: project.status,
      contractValue: String(project.contract_value || ''),
      duration: String(project.duration || ''),
      startDate: project.start_date ? new Date(project.start_date) : undefined,
      endDate: project.end_date ? new Date(project.end_date) : undefined,
      progress: project.progress || 0,
      projectManager: project.pm_id || '',
      technicalLead: project.tech_lead_id || '__none__',
      designer: project.designer?._id || project.designer || '__none__',
      frontendDeveloper: project.frontend_developer?._id || project.frontend_developer || '__none__',
      backendDeveloper: project.backend_developer?._id || project.backend_developer || '__none__',
      qa: project.qa?._id || project.qa || '__none__',
      billingCycle: project.billing_cycle || 'milestone'
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateProject = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedProject) return;
    try {
      setLoading(true);
      const payload: any = {};

      // Required fields - always send current values
      payload.name = editProject.name || selectedProject.name;
      payload.status = editProject.status || selectedProject.status;
      payload.contractValue = editProject.contractValue !== '' ? Number(editProject.contractValue) : (selectedProject.contract_value || 0);
      payload.duration = editProject.duration !== '' ? Number(editProject.duration) : (selectedProject.duration || 1);
      payload.projectManager = editProject.projectManager || selectedProject.pm_id;

      // Client ID - handle carefully
      if (editProject.clientId && editProject.clientId !== selectedProject.client_id) {
        payload.clientId = editProject.clientId;
      } else if (selectedProject.client_id) {
        payload.clientId = selectedProject.client_id;
      }

      // Optional fields - only send if changed
      if (editProject.projectCode && editProject.projectCode !== selectedProject.project_code) {
        payload.projectCode = editProject.projectCode.toUpperCase();
      }
      if (editProject.leadId !== selectedProject.lead_id) {
        payload.leadId = editProject.leadId || null;
      }
      if (editProject.description !== selectedProject.description) {
        payload.description = editProject.description || null;
      }
      if (editProject.startDate && editProject.startDate.toISOString() !== selectedProject.start_date) {
        payload.startDate = editProject.startDate.toISOString();
      }
      if (editProject.endDate && editProject.endDate.toISOString() !== selectedProject.end_date) {
        payload.endDate = editProject.endDate.toISOString();
      }
      if (Number(editProject.progress) !== selectedProject.progress) {
        payload.progress = Number(editProject.progress);
      }
      if (editProject.billingCycle && editProject.billingCycle !== selectedProject.billing_cycle) {
        payload.billingCycle = editProject.billingCycle;
      }

      // Team members - handle changes and clearing
      if (editProject.technicalLead !== (selectedProject.tech_lead_id || '__none__')) {
        payload.technicalLead = editProject.technicalLead === '__none__' ? null : editProject.technicalLead;
      }
      if (editProject.designer !== (selectedProject.designer?._id || selectedProject.designer || '__none__')) {
        payload.designer = editProject.designer === '__none__' ? null : editProject.designer;
      }
      if (editProject.frontendDeveloper !== (selectedProject.frontend_developer?._id || selectedProject.frontend_developer || '__none__')) {
        payload.frontendDeveloper = editProject.frontendDeveloper === '__none__' ? null : editProject.frontendDeveloper;
      }
      if (editProject.backendDeveloper !== (selectedProject.backend_developer?._id || selectedProject.backend_developer || '__none__')) {
        payload.backendDeveloper = editProject.backendDeveloper === '__none__' ? null : editProject.backendDeveloper;
      }
      if (editProject.qa !== (selectedProject.qa?._id || selectedProject.qa || '__none__')) {
        payload.qa = editProject.qa === '__none__' ? null : editProject.qa;
      }

      // Ensure we have at least one field to update (required by validation)
      if (Object.keys(payload).length === 0) {
        toast.error('No changes detected. Please modify at least one field.');
        return;
      }

      const response = await api.updateProject(selectedProject.id, payload, {
        name: selectedProject.name,
        clientName: selectedProject.client_name,
        status: selectedProject.status,
        contractValue: selectedProject.contract_value,
        startDate: selectedProject.start_date,
        endDate: selectedProject.end_date,
        progress: selectedProject.progress,
        description: selectedProject.description,
        billingCycle: selectedProject.billing_cycle,
        projectManager: selectedProject.pm?.name,
        technicalLead: selectedProject.tech_lead?.name,
      });
      if (response.success) {
        toast.success('Project updated successfully');
        setIsEditDialogOpen(false);
        setSelectedProject(null);
        await loadProjects(pagination.page);
        await loadProjects(1); // Reload stats
      } else {
        toast.error(response.message || 'Failed to update project');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update project');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProject = async (projectId: string, projectName: string) => {
    confirmationDialog.openDialog({
      title: 'Archive Project',
      description: `Are you sure you want to archive "${projectName}"? This will archive all associated tasks and cannot be undone.`,
      confirmText: 'Archive Project',
      cancelText: 'Cancel',
      type: 'danger',
      onConfirm: async () => {
        try {
          setLoading(true);
          const project = projects.find(p => p.id === projectId);
          const response = await api.deleteProject(projectId, project ? {
            name: project.name,
            clientName: project.client_name
          } : { name: projectName });
          if (response.success) {
            toast.success('Project archived successfully');
            await loadProjects(pagination.page);
            await loadProjects(1); // Reload stats
          } else {
            toast.error(response.message || 'Failed to archive project');
          }
        } catch (error: any) {
          toast.error(error.message || 'Failed to archive project');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const handleStatusChange = async (projectId: string, status: ProjectStatus) => {
    try {
      const project = projects.find(p => p.id === projectId);
      const response = await api.updateProjectStatus(projectId, status, project ? {
        name: project.name,
        status: status
      } : { status });
      if (response.success) {
        toast.success(`Status changed to ${status}`);
        await loadProjects(pagination.page);
        await loadProjects(1); // Reload stats
      } else {
        toast.error(response.message || 'Failed to update status');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update status');
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Projects</h1>
          <p className="text-muted-foreground mt-1">
            Manage and track your active projects
          </p>
        </div>
        {canCreateProject && (
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                New Project
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Project</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddProject} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="project_code">Project Code</Label>
                  <Input
                    id="project_code"
                    placeholder="PRJ-001"
                    required
                    value={newProject.projectCode}
                    onChange={(e) => setNewProject(prev => ({ ...prev, projectCode: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="project_name">Project Name</Label>
                  <Input
                    id="project_name"
                    placeholder="Enter project name"
                    required
                    value={newProject.name}
                    onChange={(e) => setNewProject(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="client_id">Client</Label>
                <Select
                  value={newProject.clientId}
                  onValueChange={(value) => {
                    const selectedClient = clients.find(c => (c._id || c.id) === value);
                    setNewProject(prev => ({ 
                      ...prev, 
                      clientId: value,
                      clientName: selectedClient?.name || ''
                    }));
                  }}
                  required
                >
                  <SelectTrigger id="client_id">
                    <SelectValue placeholder="Select a client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.length === 0 ? (
                      <SelectItem value="__no_clients__" disabled>
                        No clients available. Please create a client first.
                      </SelectItem>
                    ) : (
                      clients
                        .filter(client => client.status === 'active' && !client.archived)
                        .map(client => (
                          <SelectItem key={client._id || client.id} value={client._id || client.id}>
                            {client.name} {client.email ? `(${client.email})` : ''}
                          </SelectItem>
                        ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="contract_value">Contract Value ($)</Label>
                  <Input
                    id="contract_value"
                    type="number"
                    placeholder="100000"
                    required
                    value={newProject.contractValue}
                    onChange={(e) => setNewProject(prev => ({ ...prev, contractValue: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="duration">Duration (days)</Label>
                  <Input
                    id="duration"
                    type="number"
                    placeholder="180"
                    required
                    value={newProject.duration}
                    onChange={(e) => setNewProject(prev => ({ ...prev, duration: e.target.value }))}
                  />
                  {newProject.duration && Number(newProject.duration) > 0 && (
                    <p className="text-xs text-muted-foreground">
                      ≈ {(Number(newProject.duration) / 30).toFixed(1)} months
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start_date">Start Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !newProject.startDate && "text-muted-foreground"
                        )}
                      >
                        <Calendar className="mr-2 h-4 w-4" />
                        {newProject.startDate ? format(newProject.startDate, "PPP") : <span>Pick a date</span>}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <CalendarComponent
                        mode="single"
                        selected={newProject.startDate}
                        onSelect={(date) => setNewProject(prev => ({ ...prev, startDate: date }))}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Select
                    required
                    value={newProject.status}
                    onValueChange={(v) => setNewProject(prev => ({ ...prev, status: v }))}
                  >
                    <SelectTrigger id="status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="planning">Planning</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="on_hold">On Hold</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-sm font-semibold">Team Assignment</h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="project_manager">Project Manager *</Label>
                    <Select
                      required
                      value={newProject.projectManager}
                      onValueChange={(v) => setNewProject(prev => ({ ...prev, projectManager: v }))}
                    >
                      <SelectTrigger id="project_manager">
                        <SelectValue placeholder="Select PM" />
                      </SelectTrigger>
                      <SelectContent>
                        {getUsersByRoleName('Project Manager').map(user => (
                          <SelectItem key={user._id || user.id} value={user._id || user.id}>
                            {user.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="tech_lead">Technical Lead</Label>
                    <Select
                      value={newProject.technicalLead || undefined}
                      onValueChange={(v) => setNewProject(prev => ({ ...prev, technicalLead: v }))}
                    >
                      <SelectTrigger id="tech_lead">
                        <SelectValue placeholder="Select Tech Lead" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
                        {getUsersByRoleName('Tech Lead').map(user => (
                          <SelectItem key={user._id || user.id} value={user._id || user.id}>
                            {user.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="designer">Designer</Label>
                    <Select
                      value={newProject.designer || undefined}
                      onValueChange={(v) => setNewProject(prev => ({ ...prev, designer: v }))}
                    >
                      <SelectTrigger id="designer">
                        <SelectValue placeholder="Select Designer" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
                        {users.filter(u => u.status === 'active').map(user => (
                          <SelectItem key={user._id || user.id} value={user._id || user.id}>
                            {user.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="frontend_dev">Frontend Developer</Label>
                    <Select
                      value={newProject.frontendDeveloper || undefined}
                      onValueChange={(v) => setNewProject(prev => ({ ...prev, frontendDeveloper: v }))}
                    >
                      <SelectTrigger id="frontend_dev">
                        <SelectValue placeholder="Select Frontend Dev" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
                        {users.filter(u => u.status === 'active').map(user => (
                          <SelectItem key={user._id || user.id} value={user._id || user.id}>
                            {user.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="backend_dev">Backend Developer</Label>
                    <Select
                      value={newProject.backendDeveloper || undefined}
                      onValueChange={(v) => setNewProject(prev => ({ ...prev, backendDeveloper: v }))}
                    >
                      <SelectTrigger id="backend_dev">
                        <SelectValue placeholder="Select Backend Dev" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
                        {users.filter(u => u.status === 'active').map(user => (
                          <SelectItem key={user._id || user.id} value={user._id || user.id}>
                            {user.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="qa">QA</Label>
                    <Select
                      value={newProject.qa || undefined}
                      onValueChange={(v) => setNewProject(prev => ({ ...prev, qa: v }))}
                    >
                      <SelectTrigger id="qa">
                        <SelectValue placeholder="Select QA" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
                        {users.filter(u => u.status === 'active').map(user => (
                          <SelectItem key={user._id || user.id} value={user._id || user.id}>
                            {user.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="billing_cycle">Billing Cycle</Label>
                <Select
                  value={newProject.billingCycle}
                  onValueChange={(v) => setNewProject(prev => ({ ...prev, billingCycle: v }))}
                >
                  <SelectTrigger id="billing_cycle">
                    <SelectValue placeholder="Select billing cycle" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="milestone">Milestone</SelectItem>
                    <SelectItem value="one-time">One-time</SelectItem>
                    <SelectItem value="hourly">Hourly</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Enter project description..."
                  rows={4}
                  value={newProject.description}
                  onChange={(e) => setNewProject(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Creating...' : 'Add Project'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Projects
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalProjects}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">
              {stats.active}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${(stats.totalValue || 0).toLocaleString()}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg. Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgProgress}%</div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Panel */}
      <FilterPanel
        filters={dynamicFilterOptions}
        values={filterValues}
        onChange={handleFilterChange}
        onReset={handleFilterReset}
        isOpen={filtersVisible}
        onToggle={() => setFiltersVisible(!filtersVisible)}
        className="mb-6"
      />

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              {/* Quick search input for backward compatibility */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Quick search..."
                  value={filterValues.search || ''}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFiltersVisible(!filtersVisible)}
              >
                <ListFilter className="h-4 w-4 mr-2" />
                {filtersVisible ? 'Hide' : 'Show'} Filters
              </Button>
              <ExportPanel
                data={projects}
                columns={projectExportColumns}
                filename="projects"
                title="Export Projects"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Loading projects...</div>
          ) : projects.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No projects found. Create your first project to get started.
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {projects.map((project) => {
                  const durationMonths = project.end_date
                    ? Math.ceil(
                        (new Date(project.end_date).getTime() -
                          new Date(project.start_date).getTime()) /
                          (1000 * 60 * 60 * 24 * 30)
                      )
                    : Math.ceil((project.duration || 0) / 30);

                  return (
                    <Card key={project.id} className="hover:shadow-lg transition-shadow">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div className="space-y-1 flex-1">
                            <Badge variant="outline" className="text-xs">
                              {project.project_code}
                            </Badge>
                            <CardTitle className="text-lg">{project.name}</CardTitle>
                            <p className="text-sm text-muted-foreground">{project.client_name}</p>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openViewProject(project)}>
                                View Details
                              </DropdownMenuItem>
                              {canEditProjectEntity(project) && (
                                <DropdownMenuItem onClick={() => openEditProject(project)}>
                                  Edit Project
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem onClick={() => handleStatusChange(project.id, 'active')}>
                                Mark as Active
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleStatusChange(project.id, 'completed')}>
                                Mark as Completed
                              </DropdownMenuItem>
                              {canDeleteProjectEntity(project) && (
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={() => handleDeleteProject(project.id, project.name)}
                                >
                                  Archive
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <Badge className={statusColors[project.status as ProjectStatus]}>
                          {project.status.replace('_', ' ')}
                        </Badge>

                        <div className="space-y-2">
                          <div className="flex justify-between text-xs text-muted-foreground">
                            <span>Progress</span>
                            <span>{project.progress || 0}%</span>
                          </div>
                          <Progress value={project.progress || 0} />
                        </div>

                        {/* Task Count Overview */}
                        <div className="flex items-center justify-between pt-2 border-t">
                          <div className="flex items-center space-x-1 text-xs text-muted-foreground">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Tasks</span>
                          </div>
                          <div className="flex items-center space-x-3 text-xs">
                            <span className="text-muted-foreground">
                              Total: <span className="font-semibold text-foreground">{project.taskCount || 0}</span>
                            </span>
                            <span className="text-success">
                              Done: <span className="font-semibold">{project.completedTaskCount || 0}</span>
                            </span>
                            <span className="text-amber-600">
                              Active: <span className="font-semibold">{project.activeTaskCount || 0}</span>
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 pt-2 border-t">
                          <div className="space-y-1">
                            <div className="flex items-center text-xs text-muted-foreground">
                              <DollarSign className="h-3 w-3 mr-1" />
                              Value
                            </div>
                            <p className="text-sm font-semibold">
                              ${(project.contract_value || 0).toLocaleString()}
                            </p>
                          </div>
                          <div className="space-y-1">
                            <div className="flex items-center text-xs text-muted-foreground">
                              <Calendar className="h-3 w-3 mr-1" />
                              Duration
                            </div>
                            <p className="text-sm font-semibold">
                              {durationMonths} {durationMonths === 1 ? 'month' : 'months'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t">
                          <div className="flex items-center space-x-1">
                            <Users className="h-4 w-4 text-muted-foreground" />
                            <span className="text-xs text-muted-foreground">Team</span>
                          </div>
                          <div className="flex -space-x-2">
                            {project.pm && (
                              <Avatar className="h-6 w-6 border-2 border-background">
                                <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                                  {getInitials(project.pm.name || project.pm)}
                                </AvatarFallback>
                              </Avatar>
                            )}
                            {project.tech_lead && (
                              <Avatar className="h-6 w-6 border-2 border-background">
                                <AvatarFallback className="text-xs bg-success text-success-foreground">
                                  {getInitials(project.tech_lead.name || project.tech_lead)}
                                </AvatarFallback>
                              </Avatar>
                            )}
                          </div>
                        </div>

                        {project.milestones && project.milestones.length > 0 && (
                          <div className="pt-2 border-t">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-muted-foreground">Next Milestone</span>
                              <TrendingUp className="h-3 w-3 text-muted-foreground" />
                            </div>
                            <p className="text-sm font-medium mt-1">
                              {project.milestones[0].name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(project.milestones[0].date).toLocaleDateString()}
                            </p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {/* Pagination */}
              {pagination.pages > 1 && (
                <div className="flex items-center justify-between mt-6 pt-4 border-t">
                  <div className="text-sm text-muted-foreground">
                    Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                    {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                    {pagination.total} projects
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPagination(prev => ({ ...prev, page: prev.page - 1 }));
                        loadProjects(pagination.page - 1);
                      }}
                      disabled={pagination.page === 1 || loading}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <div className="text-sm">
                      Page {pagination.page} of {pagination.pages}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPagination(prev => ({ ...prev, page: prev.page + 1 }));
                        loadProjects(pagination.page + 1);
                      }}
                      disabled={pagination.page === pagination.pages || loading}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* View Project Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Project Details</DialogTitle>
          </DialogHeader>
          {selectedProject && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Project Code</Label>
                  <p className="font-semibold">{selectedProject.project_code}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Status</Label>
                  <Badge className={statusColors[selectedProject.status as ProjectStatus]}>
                    {selectedProject.status.replace('_', ' ')}
                  </Badge>
                </div>
                <div>
                  <Label className="text-muted-foreground">Project Name</Label>
                  <p className="font-semibold">{selectedProject.name}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Client Name</Label>
                  <p className="font-semibold">{selectedProject.client_name}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Contract Value</Label>
                  <p className="font-semibold">${(selectedProject.contract_value || 0).toLocaleString()}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Progress</Label>
                  <p className="font-semibold">{selectedProject.progress || 0}%</p>
                  <Progress value={selectedProject.progress || 0} className="mt-2" />
                  
                  {/* Task Count in View Dialog */}
                  <div className="mt-4 pt-4 border-t">
                    <Label className="text-muted-foreground mb-2 block">Task Overview</Label>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="text-center">
                        <p className="text-2xl font-bold">{selectedProject.taskCount || 0}</p>
                        <p className="text-xs text-muted-foreground">Total Tasks</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-success">{selectedProject.completedTaskCount || 0}</p>
                        <p className="text-xs text-muted-foreground">Completed</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-amber-600">{selectedProject.activeTaskCount || 0}</p>
                        <p className="text-xs text-muted-foreground">Active</p>
                      </div>
                    </div>
                  </div>
                </div>
                <div>
                  <Label className="text-muted-foreground">Start Date</Label>
                  <p className="font-semibold">
                    {selectedProject.start_date ? new Date(selectedProject.start_date).toLocaleDateString() : 'N/A'}
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">End Date</Label>
                  <p className="font-semibold">
                    {selectedProject.end_date ? new Date(selectedProject.end_date).toLocaleDateString() : 'N/A'}
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Duration</Label>
                  <p className="font-semibold">
                    {selectedProject.duration ? Math.ceil(selectedProject.duration / 30) : 0} months
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Billing Cycle</Label>
                  <p className="font-semibold">{selectedProject.billing_cycle || 'N/A'}</p>
                </div>
              </div>

              {selectedProject.description && (
                <div>
                  <Label className="text-muted-foreground">Description</Label>
                  <p className="text-sm mt-1">{selectedProject.description}</p>
                </div>
              )}

              <div>
                <Label className="text-muted-foreground mb-2 block">Team Members</Label>
                <div className="space-y-2">
                  {selectedProject.pm && (
                    <div className="flex items-center gap-2">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback>{getInitials(selectedProject.pm.name || selectedProject.pm)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-semibold">{selectedProject.pm.name || selectedProject.pm}</p>
                        <p className="text-xs text-muted-foreground">Project Manager</p>
                      </div>
                    </div>
                  )}
                  {selectedProject.tech_lead && (
                    <div className="flex items-center gap-2">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback>{getInitials(selectedProject.tech_lead.name || selectedProject.tech_lead)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-semibold">{selectedProject.tech_lead.name || selectedProject.tech_lead}</p>
                        <p className="text-xs text-muted-foreground">Technical Lead</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {selectedProject.milestones && selectedProject.milestones.length > 0 && (
                <div>
                  <Label className="text-muted-foreground mb-2 block">Milestones</Label>
                  <div className="space-y-2">
                    {selectedProject.milestones.map((milestone: any, index: number) => (
                      <div key={index} className="p-3 border rounded-lg">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-semibold">{milestone.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {milestone.deliverable || 'No deliverable specified'}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {new Date(milestone.date).toLocaleDateString()}
                            </p>
                          </div>
                          <Badge variant={milestone.completed ? 'default' : 'outline'}>
                            {milestone.percent}%
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Project Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateProject} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_project_code">Project Code</Label>
                <Input
                  id="edit_project_code"
                  required
                  value={editProject.projectCode}
                  onChange={(e) => setEditProject(prev => ({ ...prev, projectCode: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_project_name">Project Name</Label>
                <Input
                  id="edit_project_name"
                  required
                  value={editProject.name}
                  onChange={(e) => setEditProject(prev => ({ ...prev, name: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit_client_id">Client</Label>
              <Select
                value={editProject.clientId}
                onValueChange={(value) => {
                  const selectedClient = clients.find(c => (c._id || c.id) === value);
                  setEditProject(prev => ({ 
                    ...prev, 
                    clientId: value,
                    clientName: selectedClient?.name || ''
                  }));
                }}
                required
              >
                <SelectTrigger id="edit_client_id">
                  <SelectValue placeholder="Select a client" />
                </SelectTrigger>
                <SelectContent>
                  {clients.length === 0 ? (
                    <SelectItem value="__no_clients__" disabled>
                      No clients available
                    </SelectItem>
                  ) : (
                    clients
                      .filter(client => client.status === 'active' && !client.archived)
                      .map(client => (
                        <SelectItem key={client._id || client.id} value={client._id || client.id}>
                          {client.name} {client.email ? `(${client.email})` : ''}
                        </SelectItem>
                      ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_contract_value">Contract Value ($)</Label>
                <Input
                  id="edit_contract_value"
                  type="number"
                  required
                  value={editProject.contractValue}
                  onChange={(e) => setEditProject(prev => ({ ...prev, contractValue: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_duration">Duration (days)</Label>
                <Input
                  id="edit_duration"
                  type="number"
                  required
                  value={editProject.duration}
                  onChange={(e) => setEditProject(prev => ({ ...prev, duration: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_start_date">Start Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !editProject.startDate && "text-muted-foreground"
                      )}
                    >
                      <Calendar className="mr-2 h-4 w-4" />
                      {editProject.startDate ? format(editProject.startDate, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <CalendarComponent
                      mode="single"
                      selected={editProject.startDate}
                      onSelect={(date) => setEditProject(prev => ({ ...prev, startDate: date }))}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_status">Status</Label>
                <Select
                  value={editProject.status}
                  onValueChange={(v) => setEditProject(prev => ({ ...prev, status: v }))}
                >
                  <SelectTrigger id="edit_status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="planning">Planning</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="on_hold">On Hold</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit_progress">Progress (%)</Label>
              <Input
                id="edit_progress"
                type="number"
                min="0"
                max="100"
                value={editProject.progress}
                onChange={(e) => setEditProject(prev => ({ ...prev, progress: Number(e.target.value) }))}
              />
              <Progress value={editProject.progress} className="mt-2" />
            </div>

            <div className="space-y-4">
              <h3 className="text-sm font-semibold">Team Assignment</h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_project_manager">Project Manager *</Label>
                  <Select
                    required
                    value={editProject.projectManager}
                    onValueChange={(v) => setEditProject(prev => ({ ...prev, projectManager: v }))}
                  >
                    <SelectTrigger id="edit_project_manager">
                      <SelectValue placeholder="Select PM" />
                    </SelectTrigger>
                    <SelectContent>
                      {getUsersByRoleName('Project Manager').map(user => (
                        <SelectItem key={user._id || user.id} value={user._id || user.id}>
                          {user.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_tech_lead">Technical Lead</Label>
                  <Select
                    value={editProject.technicalLead || undefined}
                    onValueChange={(v) => setEditProject(prev => ({ ...prev, technicalLead: v }))}
                  >
                    <SelectTrigger id="edit_tech_lead">
                      <SelectValue placeholder="Select Tech Lead" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {getUsersByRoleName('Tech Lead').map(user => (
                        <SelectItem key={user._id || user.id} value={user._id || user.id}>
                          {user.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_designer">Designer</Label>
                  <Select
                    value={editProject.designer || undefined}
                    onValueChange={(v) => setEditProject(prev => ({ ...prev, designer: v }))}
                  >
                    <SelectTrigger id="edit_designer">
                      <SelectValue placeholder="Select Designer" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {users.filter(u => u.status === 'active').map(user => (
                        <SelectItem key={user._id || user.id} value={user._id || user.id}>
                          {user.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_frontend_dev">Frontend Developer</Label>
                  <Select
                    value={editProject.frontendDeveloper || undefined}
                    onValueChange={(v) => setEditProject(prev => ({ ...prev, frontendDeveloper: v }))}
                  >
                    <SelectTrigger id="edit_frontend_dev">
                      <SelectValue placeholder="Select Frontend Dev" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {users.filter(u => u.status === 'active').map(user => (
                        <SelectItem key={user._id || user.id} value={user._id || user.id}>
                          {user.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_backend_dev">Backend Developer</Label>
                  <Select
                    value={editProject.backendDeveloper || undefined}
                    onValueChange={(v) => setEditProject(prev => ({ ...prev, backendDeveloper: v }))}
                  >
                    <SelectTrigger id="edit_backend_dev">
                      <SelectValue placeholder="Select Backend Dev" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {users.filter(u => u.status === 'active').map(user => (
                        <SelectItem key={user._id || user.id} value={user._id || user.id}>
                          {user.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_qa">QA</Label>
                  <Select
                    value={editProject.qa || undefined}
                    onValueChange={(v) => setEditProject(prev => ({ ...prev, qa: v }))}
                  >
                    <SelectTrigger id="edit_qa">
                      <SelectValue placeholder="Select QA" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {users.filter(u => u.status === 'active').map(user => (
                        <SelectItem key={user._id || user.id} value={user._id || user.id}>
                          {user.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit_billing_cycle">Billing Cycle</Label>
              <Select
                value={editProject.billingCycle}
                onValueChange={(v) => setEditProject(prev => ({ ...prev, billingCycle: v }))}
              >
                <SelectTrigger id="edit_billing_cycle">
                  <SelectValue placeholder="Select billing cycle" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="milestone">Milestone</SelectItem>
                  <SelectItem value="one-time">One-time</SelectItem>
                  <SelectItem value="hourly">Hourly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit_description">Description</Label>
              <Textarea
                id="edit_description"
                rows={4}
                value={editProject.description}
                onChange={(e) => setEditProject(prev => ({ ...prev, description: e.target.value }))}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? 'Updating...' : 'Update Project'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmationDialog
        isOpen={confirmationDialog.isOpen}
        onClose={confirmationDialog.closeDialog}
        onConfirm={confirmationDialog.handleConfirm}
        title={confirmationDialog.config?.title || ''}
        description={confirmationDialog.config?.description || ''}
        confirmText={confirmationDialog.config?.confirmText}
        cancelText={confirmationDialog.config?.cancelText}
        type={confirmationDialog.config?.type}
        isLoading={loading}
      />
    </div>
  );
};

export default Projects;
