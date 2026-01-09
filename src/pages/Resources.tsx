import { useEffect, useState } from 'react';
import { Plus, Search, Mail, Phone, MapPin, Briefcase, MoreVertical, Eye, Edit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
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
import { User, AppRole } from '@/types';
import { toast } from 'sonner';
import api from '@/lib/api';
import { ConfirmationDialog, useConfirmationDialog } from '@/components/ConfirmationDialog';

const roleColors: Record<string, string> = {
  'Admin': 'bg-purple-500/10 text-purple-500 border-purple-500/20',
  'Lead Manager': 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  'Executive': 'bg-green-500/10 text-green-500 border-green-500/20',
  'Project Manager': 'bg-cyan-500/10 text-cyan-500 border-cyan-500/20',
  'Tech Lead': 'bg-orange-500/10 text-orange-500 border-orange-500/20',
  'Developer': 'bg-gray-500/10 text-gray-500 border-gray-500/20',
  'Finance': 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  'Auditor': 'bg-pink-500/10 text-pink-500 border-pink-500/20',
};

const Resources = () => {
  const [resources, setResources] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedResource, setSelectedResource] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const confirmationDialog = useConfirmationDialog();
  const [stats, setStats] = useState({
    totalResources: 0,
    developers: 0,
    projectManagers: 0,
    avgUtilization: 0
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    pages: 0
  });

  const [newResource, setNewResource] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    country: '',
    roleId: '',
    status: 'active',
    ctc: '',
    hourlyRate: '',
  });

  const [editResource, setEditResource] = useState({
    name: '',
    email: '',
    phone: '',
    country: '',
    roleId: '',
    status: 'active',
    ctc: '',
    hourlyRate: '',
  });

  // Map API resource to UI resource shape
  const mapResource = (apiResource: any) => ({
    id: apiResource._id,
    name: apiResource.name,
    email: apiResource.email,
    phone: apiResource.phone,
    country: apiResource.country,
    roleId: apiResource.roleId?._id || apiResource.roleId,
    role: apiResource.roleId,
    status: apiResource.status,
    active: apiResource.status === 'active',
    ctc: apiResource.ctc,
    hourly_rate: apiResource.hourlyRate,
    utilization: apiResource.utilization || 0,
    created_at: apiResource.createdAt,
    updated_at: apiResource.updatedAt
  });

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

  const loadResources = async (page = 1) => {
    try {
      setLoading(true);
      const filters: any = {
        page,
        limit: pagination.limit,
        status: 'active'
      };

      if (roleFilter !== 'all') {
        filters.roleId = roleFilter;
      }

      if (searchTerm) {
        filters.search = searchTerm;
      }

      const [resourcesResponse, statsResponse] = await Promise.all([
        api.getResources(filters),
        api.getResourceStats()
      ]);

      if (resourcesResponse.success && Array.isArray(resourcesResponse.data)) {
        setResources(resourcesResponse.data.map(mapResource));
        if (resourcesResponse.pagination) {
          setPagination({
            page: resourcesResponse.pagination.page,
            limit: resourcesResponse.pagination.limit,
            total: resourcesResponse.pagination.total,
            pages: resourcesResponse.pagination.pages
          });
        }
      }

      if (statsResponse.success && statsResponse.data) {
        setStats(statsResponse.data);
      }
    } catch (error: any) {
      console.error('Failed to fetch resources', error);
      toast.error(error.message || 'Failed to fetch resources');
      setResources([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoles();
  }, []);

  useEffect(() => {
    loadResources(pagination.page);
  }, [roleFilter, pagination.page]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchTerm !== undefined) {
        loadResources(1);
        setPagination(prev => ({ ...prev, page: 1 }));
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleAddResource = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      if (!newResource.phone.trim()) {
        toast.error('Phone is required for a resource');
        return;
      }
      setLoading(true);
      const payload = {
        name: newResource.name,
        email: newResource.email,
        password: newResource.password,
        roleId: newResource.roleId,
        status: newResource.status,
        phone: newResource.phone || undefined,
        country: newResource.country || undefined,
        ctc: newResource.ctc ? Number(newResource.ctc) : undefined,
        hourlyRate: newResource.hourlyRate ? Number(newResource.hourlyRate) : undefined
      };

      const response = await api.createUser(payload);
      if (response.success) {
        toast.success('Resource added successfully');
        setIsAddDialogOpen(false);
        setNewResource({
          name: '',
          email: '',
          password: '',
          phone: '',
          country: '',
          roleId: '',
          status: 'active',
          ctc: '',
          hourlyRate: '',
        });
        await loadResources(pagination.page);
        await loadResources(1); // Reload stats
      } else {
        toast.error(response.message || 'Failed to add resource');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to add resource');
    } finally {
      setLoading(false);
    }
  };

  const openViewResource = (resource: any) => {
    setSelectedResource(resource);
    setIsViewDialogOpen(true);
  };

  const openEditResource = (resource: any) => {
    setSelectedResource(resource);
    setEditResource({
      name: resource.name,
      email: resource.email,
      phone: resource.phone || '',
      country: resource.country || '',
      roleId: resource.roleId || '',
      status: resource.status,
      ctc: resource.ctc ? String(resource.ctc) : '',
      hourlyRate: resource.hourly_rate ? String(resource.hourly_rate) : '',
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateResource = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedResource) return;
    try {
      setLoading(true);
      const payload: any = {
        name: editResource.name,
        email: editResource.email,
        phone: editResource.phone || undefined,
        country: editResource.country || undefined,
        roleId: editResource.roleId,
        status: editResource.status,
        ctc: editResource.ctc ? Number(editResource.ctc) : undefined,
        hourlyRate: editResource.hourlyRate ? Number(editResource.hourlyRate) : undefined
      };

      const response = await api.updateUser(selectedResource.id, payload, {
        name: selectedResource.name,
        email: selectedResource.email,
        role: selectedResource.role,
        active: selectedResource.active,
        ctc: selectedResource.ctc,
        hourlyRate: selectedResource.hourly_rate,
      });
      if (response.success) {
        toast.success('Resource updated successfully');
        setIsEditDialogOpen(false);
        setSelectedResource(null);
        await loadResources(pagination.page);
        await loadResources(1); // Reload stats
      } else {
        toast.error(response.message || 'Failed to update resource');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update resource');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteResource = async (resourceId: string, resourceName: string) => {
    confirmationDialog.openDialog({
      title: 'Deactivate Resource',
      description: `Are you sure you want to deactivate "${resourceName}"? This will set their status to inactive and they won't be able to log in.`,
      confirmText: 'Deactivate Resource',
      cancelText: 'Cancel',
      type: 'warning',
      onConfirm: async () => {
        try {
          setLoading(true);
          const resource = resources.find(r => r.id === resourceId);
          const response = await api.updateUserStatus(resourceId, 'inactive', resource ? {
            name: resource.name,
            status: 'inactive'
          } : { name: resourceName, status: 'inactive' });
          if (response.success) {
            toast.success('Resource deactivated successfully');
            await loadResources(pagination.page);
            await loadResources(1); // Reload stats
          } else {
            toast.error(response.message || 'Failed to deactivate resource');
          }
        } catch (error: any) {
          toast.error(error.message || 'Failed to deactivate resource');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const filteredResources = resources.filter((resource) => {
    const matchesSearch =
      resource.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      resource.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'all' || resource.roleId === roleFilter;
    return matchesSearch && matchesRole && resource.active;
  });

  const getRoleLabel = (role: any) => {
    if (typeof role === 'string') return role;
    return role?.roleName || 'N/A';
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
          <h1 className="text-3xl font-bold">Resources</h1>
          <p className="text-muted-foreground mt-1">
            Manage team members and their assignments
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Resource
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Resource</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddResource} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="resource_name">Full Name *</Label>
                  <Input
                    id="resource_name"
                    placeholder="John Doe"
                    required
                    value={newResource.name}
                    onChange={(e) => setNewResource(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="resource_email">Email *</Label>
                  <Input
                    id="resource_email"
                    type="email"
                    placeholder="john@example.com"
                    required
                    value={newResource.email}
                    onChange={(e) => setNewResource(prev => ({ ...prev, email: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="resource_phone">Phone *</Label>
                  <Input
                    id="resource_phone"
                    placeholder="+1 (555) 000-0000"
                    required
                    value={newResource.phone}
                    onChange={(e) => setNewResource(prev => ({ ...prev, phone: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="resource_country">Country</Label>
                  <Input
                    id="resource_country"
                    placeholder="United States"
                    value={newResource.country}
                    onChange={(e) => setNewResource(prev => ({ ...prev, country: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="resource_role">Role *</Label>
                <Select
                  required
                  value={newResource.roleId}
                  onValueChange={(v) => setNewResource(prev => ({ ...prev, roleId: v }))}
                >
                  <SelectTrigger id="resource_role">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((role) => (
                      <SelectItem key={role._id || role.id} value={role._id || role.id}>
                        {role.roleName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="resource_ctc">CTC ($/yr)</Label>
                  <Input
                    id="resource_ctc"
                    type="number"
                    placeholder="100000"
                    value={newResource.ctc}
                    onChange={(e) => setNewResource(prev => ({ ...prev, ctc: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="resource_hourly_rate">Hourly Rate ($)</Label>
                  <Input
                    id="resource_hourly_rate"
                    type="number"
                    placeholder="50"
                    value={newResource.hourlyRate}
                    onChange={(e) => setNewResource(prev => ({ ...prev, hourlyRate: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="resource_password">Password *</Label>
                <Input
                  id="resource_password"
                  type="password"
                  placeholder="Minimum 6 characters"
                  required
                  minLength={6}
                  value={newResource.password}
                  onChange={(e) => setNewResource(prev => ({ ...prev, password: e.target.value }))}
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Creating...' : 'Add Resource'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Resources
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalResources}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Developers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.developers}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Project Managers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.projectManagers}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg. Utilization
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgUtilization}%</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search resources..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-full sm:w-[200px]">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                {roles.map((role) => (
                  <SelectItem key={role._id || role.id} value={role._id || role.id}>
                    {role.roleName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {loading && resources.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">Loading resources...</div>
          ) : filteredResources.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No resources found. Add team members to get started.
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredResources.map((resource) => {
                  const roleName = getRoleLabel(resource.role);
                  const roleColor = roleColors[roleName] || roleColors['Developer'];
                  
                  return (
                    <Card key={resource.id} className="hover:shadow-lg transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-start gap-4">
                          <Avatar className="h-12 w-12">
                            <AvatarFallback className="bg-primary text-primary-foreground text-lg">
                              {getInitials(resource.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 space-y-3">
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <h3 className="font-semibold">{resource.name}</h3>
                                <Badge className={`${roleColor} mt-1`} variant="outline">
                                  {roleName}
                                </Badge>
                              </div>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-8 w-8">
                                    <MoreVertical className="h-4 w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => openViewResource(resource)}>
                                    <Eye className="h-4 w-4 mr-2" />
                                    View Details
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => openEditResource(resource)}>
                                    <Edit className="h-4 w-4 mr-2" />
                                    Edit Resource
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="text-destructive"
                                    onClick={() => handleDeleteResource(resource.id)}
                                  >
                                    Deactivate
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>

                            <div className="space-y-2 text-sm text-muted-foreground">
                              <div className="flex items-center gap-2">
                                <Mail className="h-4 w-4" />
                                <span className="truncate">{resource.email}</span>
                              </div>
                              {resource.phone && (
                                <div className="flex items-center gap-2">
                                  <Phone className="h-4 w-4" />
                                  <span>{resource.phone}</span>
                                </div>
                              )}
                              {resource.country && (
                                <div className="flex items-center gap-2">
                                  <MapPin className="h-4 w-4" />
                                  <span>{resource.country}</span>
                                </div>
                              )}
                            </div>

                            <div className="pt-3 border-t space-y-2">
                              <div className="flex items-center justify-between text-sm">
                                <div className="flex items-center gap-1 text-muted-foreground">
                                  <Briefcase className="h-4 w-4" />
                                  <span>Utilization</span>
                                </div>
                                <span className="font-medium">{resource.utilization || 0}%</span>
                              </div>
                              <Progress value={resource.utilization || 0} />
                            </div>

                            {resource.ctc && (
                              <div className="pt-2 border-t">
                                <div className="flex items-center justify-between text-sm">
                                  <span className="text-muted-foreground">CTC</span>
                                  <span className="font-semibold">
                                    ${resource.ctc.toLocaleString()}/yr
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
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
                    {pagination.total} resources
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPagination(prev => ({ ...prev, page: prev.page - 1 }));
                        loadResources(pagination.page - 1);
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
                        loadResources(pagination.page + 1);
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

      {/* View Resource Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Resource Details</DialogTitle>
          </DialogHeader>
          {selectedResource && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16">
                  <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                    {getInitials(selectedResource.name)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-xl font-semibold">{selectedResource.name}</h3>
                  <Badge className={roleColors[getRoleLabel(selectedResource.role)]} variant="outline">
                    {getRoleLabel(selectedResource.role)}
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Email</Label>
                  <p className="font-semibold">{selectedResource.email}</p>
                </div>
                {selectedResource.phone && (
                  <div>
                    <Label className="text-muted-foreground">Phone</Label>
                    <p className="font-semibold">{selectedResource.phone}</p>
                  </div>
                )}
                {selectedResource.country && (
                  <div>
                    <Label className="text-muted-foreground">Country</Label>
                    <p className="font-semibold">{selectedResource.country}</p>
                  </div>
                )}
                <div>
                  <Label className="text-muted-foreground">Status</Label>
                  <Badge variant={selectedResource.status === 'active' ? 'default' : 'secondary'}>
                    {selectedResource.status}
                  </Badge>
                </div>
                <div>
                  <Label className="text-muted-foreground">Utilization</Label>
                  <p className="font-semibold">{selectedResource.utilization || 0}%</p>
                  <Progress value={selectedResource.utilization || 0} className="mt-2" />
                </div>
                {selectedResource.ctc && (
                  <div>
                    <Label className="text-muted-foreground">CTC</Label>
                    <p className="font-semibold">${selectedResource.ctc.toLocaleString()}/yr</p>
                  </div>
                )}
                {selectedResource.hourly_rate && (
                  <div>
                    <Label className="text-muted-foreground">Hourly Rate</Label>
                    <p className="font-semibold">${selectedResource.hourly_rate}/hr</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Resource Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Resource</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateResource} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_resource_name">Full Name *</Label>
                <Input
                  id="edit_resource_name"
                  required
                  value={editResource.name}
                  onChange={(e) => setEditResource(prev => ({ ...prev, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_resource_email">Email *</Label>
                <Input
                  id="edit_resource_email"
                  type="email"
                  required
                  value={editResource.email}
                  onChange={(e) => setEditResource(prev => ({ ...prev, email: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_resource_phone">Phone</Label>
                <Input
                  id="edit_resource_phone"
                  value={editResource.phone}
                  onChange={(e) => setEditResource(prev => ({ ...prev, phone: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_resource_country">Country</Label>
                <Input
                  id="edit_resource_country"
                  value={editResource.country}
                  onChange={(e) => setEditResource(prev => ({ ...prev, country: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_resource_role">Role *</Label>
                <Select
                  required
                  value={editResource.roleId}
                  onValueChange={(v) => setEditResource(prev => ({ ...prev, roleId: v }))}
                >
                  <SelectTrigger id="edit_resource_role">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((role) => (
                      <SelectItem key={role._id || role.id} value={role._id || role.id}>
                        {role.roleName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_resource_status">Status</Label>
                <Select
                  value={editResource.status}
                  onValueChange={(v) => setEditResource(prev => ({ ...prev, status: v }))}
                >
                  <SelectTrigger id="edit_resource_status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_resource_ctc">CTC ($/yr)</Label>
                <Input
                  id="edit_resource_ctc"
                  type="number"
                  value={editResource.ctc}
                  onChange={(e) => setEditResource(prev => ({ ...prev, ctc: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_resource_hourly_rate">Hourly Rate ($)</Label>
                <Input
                  id="edit_resource_hourly_rate"
                  type="number"
                  value={editResource.hourlyRate}
                  onChange={(e) => setEditResource(prev => ({ ...prev, hourlyRate: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? 'Updating...' : 'Update Resource'}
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

export default Resources;
