import { useEffect, useState } from 'react';
import { Plus, Search, Building2, Mail, Phone, MapPin, FolderKanban, MoreVertical, Eye, Edit, Globe, User as UserIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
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
import { toast } from 'sonner';
import api from '@/lib/api';
import { getCurrentUser, getPermissions } from '@/lib/mockData';
import { ConfirmationDialog, useConfirmationDialog } from '@/components/ConfirmationDialog';

interface Client {
  id: string;
  _id?: string;
  name: string;
  email: string;
  phone?: string;
  country?: string;
  address?: string;
  website?: string;
  contactPerson?: string;
  totalProjects: number;
  activeProjects: number;
  totalValue: number;
  status: 'active' | 'inactive';
  assignedTo?: any;
  projectIds?: string[];
}

const Clients = () => {
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(false);
  const confirmationDialog = useConfirmationDialog();
  const [stats, setStats] = useState({
    totalClients: 0,
    activeProjects: 0,
    totalRevenue: 0,
    avgProjectValue: 0
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    pages: 0
  });

  const [newClient, setNewClient] = useState({
    name: '',
    email: '',
    phone: '',
    country: '',
    address: '',
    website: '',
    contactPerson: '',
    status: 'active',
    assignedTo: '',
    projectIds: [] as string[],
    notes: '',
  });

  const currentUser = getCurrentUser();
  const permissions = getPermissions();
  const hasAdminAccess = permissions['*'] === true || permissions['all'] === true;
  const canCreateClient = hasAdminAccess || permissions['clients.create'] === true;
  const canUpdateClient = hasAdminAccess || permissions['clients.update'] === true;

  const [editClient, setEditClient] = useState({
    name: '',
    email: '',
    phone: '',
    country: '',
    address: '',
    website: '',
    contactPerson: '',
    status: 'active',
    assignedTo: '',
    projectIds: [] as string[],
    notes: '',
  });

  // Map API client to UI client shape
  const mapClient = (apiClient: any): Client => ({
    id: apiClient._id,
    _id: apiClient._id,
    name: apiClient.name,
    email: apiClient.email,
    phone: apiClient.phone,
    country: apiClient.country,
    address: apiClient.address,
    website: apiClient.website,
    contactPerson: apiClient.contactPerson,
    status: apiClient.status,
    assignedTo: apiClient.assignedTo,
    projectIds: apiClient.projectIds?.map((p: any) => p._id || p) || [],
    totalProjects: apiClient.totalProjects || 0,
    activeProjects: apiClient.activeProjects || 0,
    totalValue: apiClient.totalValue || 0,
  });

  const loadUsers = async () => {
    try {
      const response = await api.getUsers();
      if (response.success && Array.isArray(response.data)) {
        setUsers(response.data);
      }
    } catch (error: any) {
      console.error('Failed to fetch users', error);
    }
  };

  const loadProjects = async () => {
    try {
      const response = await api.getProjects({ page: 1, limit: 1000 });
      if (response.success && Array.isArray(response.data)) {
        setProjects(response.data);
      }
    } catch (error: any) {
      console.error('Failed to fetch projects', error);
    }
  };

  const loadClients = async (page = 1) => {
    try {
      setLoading(true);
      const filters: any = {
        page,
        limit: pagination.limit
      };

      if (statusFilter !== 'all') {
        filters.status = statusFilter;
      }

      if (searchTerm) {
        filters.search = searchTerm;
      }

      const [clientsResponse, statsResponse] = await Promise.all([
        api.getClients(filters),
        api.getClientStats()
      ]);

      if (clientsResponse.success && Array.isArray(clientsResponse.data)) {
        setClients(clientsResponse.data.map(mapClient));
        if (clientsResponse.pagination) {
          setPagination({
            page: clientsResponse.pagination.page,
            limit: clientsResponse.pagination.limit,
            total: clientsResponse.pagination.total,
            pages: clientsResponse.pagination.pages
          });
        }
      }

      if (statsResponse.success && statsResponse.data) {
        setStats(statsResponse.data);
      }
    } catch (error: any) {
      console.error('Failed to fetch clients', error);
      toast.error(error.message || 'Failed to fetch clients');
      setClients([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
    loadProjects();
  }, []);

  useEffect(() => {
    loadClients(pagination.page);
  }, [statusFilter, pagination.page]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchTerm !== undefined) {
        loadClients(1);
        setPagination(prev => ({ ...prev, page: 1 }));
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleAddClient = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setLoading(true);
      const payload = {
        name: newClient.name,
        email: newClient.email,
        phone: newClient.phone || undefined,
        country: newClient.country || undefined,
        address: newClient.address || undefined,
        website: newClient.website || undefined,
        contactPerson: newClient.contactPerson || undefined,
        status: newClient.status,
        assignedTo: newClient.assignedTo && newClient.assignedTo !== '__none__' ? newClient.assignedTo : undefined,
        projectIds: newClient.projectIds || [],
        notes: newClient.notes || undefined
      };

      const response = await api.createClient(payload);
      if (response.success) {
        toast.success('Client created successfully');
        setIsAddDialogOpen(false);
        setNewClient({
          name: '',
          email: '',
          phone: '',
          country: '',
          address: '',
          website: '',
          contactPerson: '',
          status: 'active',
          assignedTo: '',
          projectIds: [],
          notes: '',
        });
        await loadClients(pagination.page);
        await loadClients(1); // Reload stats
      } else {
        toast.error(response.message || 'Failed to create client');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to create client');
    } finally {
      setLoading(false);
    }
  };

  const openViewClient = (client: Client) => {
    setSelectedClient(client);
    setIsViewDialogOpen(true);
  };

  const openEditClient = (client: Client) => {
    setSelectedClient(client);
    setEditClient({
      name: client.name,
      email: client.email,
      phone: client.phone || '',
      country: client.country || '',
      address: client.address || '',
      website: client.website || '',
      contactPerson: client.contactPerson || '',
      status: client.status,
      assignedTo: client.assignedTo?._id || client.assignedTo || '',
      projectIds: client.projectIds || [],
      notes: '',
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateClient = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedClient) return;
    try {
      setLoading(true);
      const payload: any = {
        name: editClient.name,
        email: editClient.email,
        phone: editClient.phone || undefined,
        country: editClient.country || undefined,
        address: editClient.address || undefined,
        website: editClient.website || undefined,
        contactPerson: editClient.contactPerson || undefined,
        status: editClient.status,
        assignedTo: editClient.assignedTo && editClient.assignedTo !== '__none__' ? editClient.assignedTo : undefined,
        projectIds: editClient.projectIds || [],
        notes: editClient.notes || undefined
      };

      const response = await api.updateClient(selectedClient.id, payload, {
        name: selectedClient.name,
        email: selectedClient.email,
        phone: selectedClient.phone,
        company: selectedClient.company,
        status: selectedClient.status,
        notes: selectedClient.notes,
      });
      if (response.success) {
        toast.success('Client updated successfully');
        setIsEditDialogOpen(false);
        setSelectedClient(null);
        await loadClients(pagination.page);
        await loadClients(1); // Reload stats
      } else {
        toast.error(response.message || 'Failed to update client');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update client');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClient = async (clientId: string, clientName: string) => {
    confirmationDialog.openDialog({
      title: 'Archive Client',
      description: `Are you sure you want to archive "${clientName}"? This action cannot be undone and will archive all associated projects.`,
      confirmText: 'Archive Client',
      cancelText: 'Cancel',
      type: 'danger',
      onConfirm: async () => {
        try {
          setLoading(true);
          const client = clients.find(c => c.id === clientId);
          const response = await api.deleteClient(clientId, client ? {
            name: client.name,
            company: client.company
          } : { name: clientName });
          if (response.success) {
            toast.success('Client archived successfully');
            await loadClients(pagination.page);
            await loadClients(1); // Reload stats
          } else {
            toast.error(response.message || 'Failed to archive client');
          }
        } catch (error: any) {
          toast.error(error.message || 'Failed to archive client');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const filteredClients = clients.filter((client) => {
    const matchesSearch =
      client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      client.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (client.contactPerson && client.contactPerson.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || client.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Clients</h1>
          <p className="text-muted-foreground mt-1">
            Manage your client relationships
          </p>
        </div>
        {canCreateClient && (
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Client
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Client</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddClient} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="client_name">Company Name *</Label>
                  <Input
                    id="client_name"
                    required
                    value={newClient.name}
                    onChange={(e) => setNewClient(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="client_email">Email *</Label>
                  <Input
                    id="client_email"
                    type="email"
                    required
                    value={newClient.email}
                    onChange={(e) => setNewClient(prev => ({ ...prev, email: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="client_phone">Phone</Label>
                  <Input
                    id="client_phone"
                    value={newClient.phone}
                    onChange={(e) => setNewClient(prev => ({ ...prev, phone: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="client_country">Country</Label>
                  <Input
                    id="client_country"
                    value={newClient.country}
                    onChange={(e) => setNewClient(prev => ({ ...prev, country: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="client_address">Address</Label>
                  <Input
                    id="client_address"
                    value={newClient.address}
                    onChange={(e) => setNewClient(prev => ({ ...prev, address: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="client_website">Website</Label>
                  <Input
                    id="client_website"
                    type="url"
                    value={newClient.website}
                    onChange={(e) => setNewClient(prev => ({ ...prev, website: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="client_contact_person">Contact Person</Label>
                  <Input
                    id="client_contact_person"
                    value={newClient.contactPerson}
                    onChange={(e) => setNewClient(prev => ({ ...prev, contactPerson: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="client_assigned_to">Account Manager</Label>
                  <Select
                    value={newClient.assignedTo || undefined}
                    onValueChange={(v) => setNewClient(prev => ({ ...prev, assignedTo: v }))}
                  >
                    <SelectTrigger id="client_assigned_to">
                      <SelectValue placeholder="Select account manager" />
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

              <div className="space-y-2">
                <Label htmlFor="client_projects">Projects</Label>
                <Select
                  value=""
                  onValueChange={(value) => {
                    if (value && !newClient.projectIds.includes(value)) {
                      setNewClient(prev => ({
                        ...prev,
                        projectIds: [...prev.projectIds, value]
                      }));
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select projects to assign" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects
                      .filter(p => !newClient.projectIds.includes(p.id))
                      .map(project => (
                        <SelectItem key={project.id} value={project.id}>
                          {project.project_code} - {project.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                {newClient.projectIds.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {newClient.projectIds.map(projectId => {
                      const project = projects.find(p => p.id === projectId);
                      return project ? (
                        <Badge key={projectId} variant="secondary" className="cursor-pointer" onClick={() => {
                          setNewClient(prev => ({
                            ...prev,
                            projectIds: prev.projectIds.filter(id => id !== projectId)
                          }));
                        }}>
                          {project.project_code} ×
                        </Badge>
                      ) : null;
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="client_notes">Notes</Label>
                <Textarea
                  id="client_notes"
                  rows={3}
                  value={newClient.notes}
                  onChange={(e) => setNewClient(prev => ({ ...prev, notes: e.target.value }))}
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Creating...' : 'Add Client'}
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
              Total Clients
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalClients}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Projects
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.activeProjects}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${stats.totalRevenue.toLocaleString()}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg. Project Value
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${stats.avgProjectValue.toLocaleString()}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search clients..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading && clients.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">Loading clients...</div>
          ) : filteredClients.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No clients found. Add your first client to get started.
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredClients.map((client) => (
                  <Card key={client.id} className="hover:shadow-lg transition-shadow">
                    <CardContent className="p-6">
                      <div className="space-y-4">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3 flex-1">
                            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
                              <Building2 className="h-6 w-6 text-primary" />
                            </div>
                            <div className="flex-1">
                              <h3 className="font-semibold">{client.name}</h3>
                              <Badge
                                variant={client.status === 'active' ? 'default' : 'secondary'}
                                className="mt-1"
                              >
                                {client.status}
                              </Badge>
                            </div>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openViewClient(client)}>
                                <Eye className="h-4 w-4 mr-2" />
                                View Details
                              </DropdownMenuItem>
                              {canUpdateClient && (
                                <DropdownMenuItem onClick={() => openEditClient(client)}>
                                  <Edit className="h-4 w-4 mr-2" />
                                  Edit Client
                                </DropdownMenuItem>
                              )}
                              {/* Archive currently limited by backend permissions; keep UI simple */}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>

                        <div className="space-y-2 text-sm text-muted-foreground">
                          <div className="flex items-center gap-2">
                            <Mail className="h-4 w-4" />
                            <span className="truncate">{client.email}</span>
                          </div>
                          {client.phone && (
                            <div className="flex items-center gap-2">
                              <Phone className="h-4 w-4" />
                              <span>{client.phone}</span>
                            </div>
                          )}
                          {client.country && (
                            <div className="flex items-center gap-2">
                              <MapPin className="h-4 w-4" />
                              <span>{client.country}</span>
                            </div>
                          )}
                          {client.assignedTo && (
                            <div className="flex items-center gap-2">
                              <UserIcon className="h-4 w-4" />
                              <span>{client.assignedTo?.name || 'N/A'}</span>
                            </div>
                          )}
                        </div>

                        <div className="pt-4 border-t grid grid-cols-2 gap-4">
                          <div>
                            <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                              <FolderKanban className="h-3 w-3" />
                              <span>Projects</span>
                            </div>
                            <p className="text-lg font-semibold">
                              {client.activeProjects}/{client.totalProjects}
                            </p>
                          </div>
                          <div>
                            <div className="text-xs text-muted-foreground mb-1">Total Value</div>
                            <p className="text-lg font-semibold">
                              ${client.totalValue.toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Pagination */}
              {pagination.pages > 1 && (
                <div className="flex items-center justify-between mt-6 pt-4 border-t">
                  <div className="text-sm text-muted-foreground">
                    Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
                    {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
                    {pagination.total} clients
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPagination(prev => ({ ...prev, page: prev.page - 1 }));
                        loadClients(pagination.page - 1);
                      }}
                      disabled={pagination.page === 1 || loading}
                    >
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
                        loadClients(pagination.page + 1);
                      }}
                      disabled={pagination.page === pagination.pages || loading}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* View Client Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Client Details</DialogTitle>
          </DialogHeader>
          {selectedClient && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Building2 className="h-8 w-8 text-primary" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold">{selectedClient.name}</h3>
                  <Badge variant={selectedClient.status === 'active' ? 'default' : 'secondary'}>
                    {selectedClient.status}
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Email</Label>
                  <p className="font-semibold">{selectedClient.email}</p>
                </div>
                {selectedClient.phone && (
                  <div>
                    <Label className="text-muted-foreground">Phone</Label>
                    <p className="font-semibold">{selectedClient.phone}</p>
                  </div>
                )}
                {selectedClient.country && (
                  <div>
                    <Label className="text-muted-foreground">Country</Label>
                    <p className="font-semibold">{selectedClient.country}</p>
                  </div>
                )}
                {selectedClient.website && (
                  <div>
                    <Label className="text-muted-foreground">Website</Label>
                    <p className="font-semibold">
                      <a href={selectedClient.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                        {selectedClient.website}
                      </a>
                    </p>
                  </div>
                )}
                {selectedClient.contactPerson && (
                  <div>
                    <Label className="text-muted-foreground">Contact Person</Label>
                    <p className="font-semibold">{selectedClient.contactPerson}</p>
                  </div>
                )}
                {selectedClient.assignedTo && (
                  <div>
                    <Label className="text-muted-foreground">Account Manager</Label>
                    <p className="font-semibold">{selectedClient.assignedTo?.name || 'N/A'}</p>
                  </div>
                )}
                <div>
                  <Label className="text-muted-foreground">Projects</Label>
                  <p className="font-semibold">{selectedClient.activeProjects}/{selectedClient.totalProjects}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Total Value</Label>
                  <p className="font-semibold">${selectedClient.totalValue.toLocaleString()}</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Client Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Client</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateClient} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_client_name">Company Name *</Label>
                <Input
                  id="edit_client_name"
                  required
                  value={editClient.name}
                  onChange={(e) => setEditClient(prev => ({ ...prev, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_client_email">Email *</Label>
                <Input
                  id="edit_client_email"
                  type="email"
                  required
                  value={editClient.email}
                  onChange={(e) => setEditClient(prev => ({ ...prev, email: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_client_phone">Phone</Label>
                <Input
                  id="edit_client_phone"
                  value={editClient.phone}
                  onChange={(e) => setEditClient(prev => ({ ...prev, phone: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_client_country">Country</Label>
                <Input
                  id="edit_client_country"
                  value={editClient.country}
                  onChange={(e) => setEditClient(prev => ({ ...prev, country: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_client_address">Address</Label>
                <Input
                  id="edit_client_address"
                  value={editClient.address}
                  onChange={(e) => setEditClient(prev => ({ ...prev, address: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_client_website">Website</Label>
                <Input
                  id="edit_client_website"
                  type="url"
                  value={editClient.website}
                  onChange={(e) => setEditClient(prev => ({ ...prev, website: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_client_contact_person">Contact Person</Label>
                <Input
                  id="edit_client_contact_person"
                  value={editClient.contactPerson}
                  onChange={(e) => setEditClient(prev => ({ ...prev, contactPerson: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_client_status">Status</Label>
                <Select
                  value={editClient.status}
                  onValueChange={(v) => setEditClient(prev => ({ ...prev, status: v as 'active' | 'inactive' }))}
                >
                  <SelectTrigger id="edit_client_status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit_client_assigned_to">Account Manager</Label>
              <Select
                value={editClient.assignedTo || undefined}
                onValueChange={(v) => setEditClient(prev => ({ ...prev, assignedTo: v }))}
              >
                <SelectTrigger id="edit_client_assigned_to">
                  <SelectValue placeholder="Select account manager" />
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
              <Label htmlFor="edit_client_projects">Projects</Label>
              <Select
                value=""
                onValueChange={(value) => {
                  if (value && !editClient.projectIds.includes(value)) {
                    setEditClient(prev => ({
                      ...prev,
                      projectIds: [...prev.projectIds, value]
                    }));
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select projects to assign" />
                </SelectTrigger>
                <SelectContent>
                  {projects
                    .filter(p => !editClient.projectIds.includes(p.id))
                    .map(project => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.project_code} - {project.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              {editClient.projectIds.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {editClient.projectIds.map(projectId => {
                    const project = projects.find(p => p.id === projectId);
                    return project ? (
                      <Badge key={projectId} variant="secondary" className="cursor-pointer" onClick={() => {
                        setEditClient(prev => ({
                          ...prev,
                          projectIds: prev.projectIds.filter(id => id !== projectId)
                        }));
                      }}>
                        {project.project_code} ×
                      </Badge>
                    ) : null;
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit_client_notes">Notes</Label>
              <Textarea
                id="edit_client_notes"
                rows={3}
                value={editClient.notes}
                onChange={(e) => setEditClient(prev => ({ ...prev, notes: e.target.value }))}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? 'Updating...' : 'Update Client'}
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

export default Clients;
