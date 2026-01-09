import { useEffect, useMemo, useState } from 'react';
import { Shield, Search, Plus, MoreVertical, Edit, Trash2, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import api from '@/lib/api';
import { ConfirmationDialog, useConfirmationDialog } from '@/components/ConfirmationDialog';

interface Role {
  _id: string;
  roleName: string;
  permissions: Record<string, boolean>;
  isSystemRole: boolean;
  createdAt?: string;
  updatedAt?: string;
}

type PermissionConfig = {
  key: string;
  label: string;
};

type PermissionGroup = {
  group: string;
  permissions: PermissionConfig[];
};

const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    group: 'Dashboard',
    permissions: [{ key: 'dashboard.view', label: 'View dashboard' }],
  },
  {
    group: 'Leads',
    permissions: [
      { key: 'leads.view', label: 'View leads' },
      { key: 'leads.create', label: 'Create leads' },
      { key: 'leads.update', label: 'Edit leads' },
      { key: 'leads.delete', label: 'Delete leads' },
      { key: 'leads.assign', label: 'Assign leads' },
    ],
  },
  {
    group: 'Projects',
    permissions: [
      { key: 'projects.view', label: 'View projects' },
      { key: 'projects.create', label: 'Create projects' },
      { key: 'projects.update', label: 'Edit projects' },
      { key: 'projects.delete', label: 'Archive projects' },
    ],
  },
  {
    group: 'Tasks',
    permissions: [
      { key: 'tasks.view', label: 'View tasks' },
      { key: 'tasks.create', label: 'Create tasks' },
      { key: 'tasks.update', label: 'Edit tasks' },
      { key: 'tasks.delete', label: 'Archive tasks' },
    ],
  },
  {
    group: 'Resources',
    permissions: [{ key: 'resources.view', label: 'View resources' }],
  },
  {
    group: 'Clients',
    permissions: [
      { key: 'clients.view', label: 'View clients' },
      { key: 'clients.create', label: 'Create clients' },
      { key: 'clients.update', label: 'Edit clients' },
    ],
  },
  {
    group: 'Financials',
    permissions: [{ key: 'financials.view', label: 'View financials' }],
  },
  {
    group: 'Calendar',
    permissions: [{ key: 'calendar.view', label: 'View calendar' }],
  },
  {
    group: 'Settings',
    permissions: [{ key: 'settings.view', label: 'View settings' }],
  },
  {
    group: 'Roles Management',
    permissions: [
      { key: 'roles.view', label: 'View roles' },
      { key: 'roles.create', label: 'Create roles' },
      { key: 'roles.update', label: 'Edit roles' },
      { key: 'roles.delete', label: 'Delete roles' },
    ],
  },
];

const RolesManagement = () => {
  const [roles, setRoles] = useState<Role[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const confirmationDialog = useConfirmationDialog();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
  });

  const [newRole, setNewRole] = useState<{
    roleName: string;
    isSystemRole: boolean;
    permissions: Record<string, boolean>;
  }>({
    roleName: '',
    isSystemRole: false,
    permissions: {},
  });

  const [editRole, setEditRole] = useState<{
    roleName: string;
    isSystemRole: boolean;
    permissions: Record<string, boolean>;
  }>({
    roleName: '',
    isSystemRole: false,
    permissions: {},
  });

  const loadRoles = async () => {
    try {
      setLoading(true);
      const response = await api.getRoles();
      if (response.success && Array.isArray(response.data)) {
        setRoles(response.data as Role[]);
      }
    } catch (error: any) {
      console.error('Failed to fetch roles', error);
      toast.error(error.message || 'Failed to fetch roles');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoles();
  }, []);

  const filteredRoles = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return roles.filter(
      (role) =>
        role.roleName.toLowerCase().includes(term) ||
        (role.isSystemRole ? 'system' : 'custom').includes(term),
    );
  }, [roles, searchTerm]);

  const paginatedRoles = useMemo(() => {
    const start = (pagination.page - 1) * pagination.limit;
    return filteredRoles.slice(start, start + pagination.limit);
  }, [filteredRoles, pagination]);

  const totalPages = Math.max(1, Math.ceil(filteredRoles.length / pagination.limit));

  const togglePermission = (
    stateUpdater: typeof setNewRole | typeof setEditRole,
    permissionKey: string,
  ) => {
    stateUpdater((prev) => {
      const current = prev.permissions?.[permissionKey] === true;
      return {
        ...prev,
        permissions: {
          ...prev.permissions,
          [permissionKey]: !current,
        },
      };
    });
  };

  const handleAddRole = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setLoading(true);
      const payload = {
        roleName: newRole.roleName.trim(),
        isSystemRole: newRole.isSystemRole,
        permissions: newRole.permissions || {},
      };
      const response = await api.createRole(payload);
      if (response.success) {
        toast.success('Role created successfully');
        setIsAddDialogOpen(false);
        setNewRole({
          roleName: '',
          isSystemRole: false,
          permissions: {},
        });
        await loadRoles();
      } else {
        toast.error(response.message || 'Failed to create role');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to create role');
    } finally {
      setLoading(false);
    }
  };

  const openEditRole = (role: Role) => {
    setSelectedRole(role);
    setEditRole({
      roleName: role.roleName,
      isSystemRole: role.isSystemRole,
      permissions: role.permissions || {},
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateRole = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedRole) return;
    try {
      setLoading(true);
      // Update base role details
      const basePayload: any = {
        roleName: editRole.roleName.trim(),
        isSystemRole: editRole.isSystemRole,
      };
      const [updateRoleRes, updatePermsRes] = await Promise.all([
        api.updateRole(selectedRole._id, basePayload, {
          roleName: selectedRole.roleName,
        }),
        api.updateRolePermissions(selectedRole._id, editRole.permissions || {}, {
          roleName: selectedRole.roleName,
        }),
      ]);

      if (updateRoleRes.success && updatePermsRes.success) {
        toast.success('Role updated successfully');
        setIsEditDialogOpen(false);
        setSelectedRole(null);
        await loadRoles();
      } else {
        toast.error('Failed to update role');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update role');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteRole = async (role: Role) => {
    if (role.isSystemRole) {
      toast.error('System roles cannot be deleted');
      return;
    }

    confirmationDialog.openDialog({
      title: 'Delete Role',
      description: `Are you sure you want to delete the role "${role.roleName}"? This action cannot be undone and may affect users assigned to this role.`,
      confirmText: 'Delete Role',
      cancelText: 'Cancel',
      type: 'danger',
      onConfirm: async () => {
        try {
          setLoading(true);
          const response = await api.deleteRole(role._id);
          if (response.success) {
            toast.success('Role deleted successfully');
            await loadRoles();
          } else {
            toast.error(response.message || 'Failed to delete role');
          }
        } catch (error: any) {
          toast.error(error.message || 'Failed to delete role');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Roles Management</h1>
          <p className="text-muted-foreground mt-1">
            Define roles and control access to sidebar modules and features.
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Role
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Role</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddRole} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="role_name">Role Name *</Label>
                <Input
                  id="role_name"
                  required
                  value={newRole.roleName}
                  onChange={(e) =>
                    setNewRole((prev) => ({ ...prev, roleName: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-3">
                <Label>Sidebar & Feature Permissions</Label>
                <p className="text-xs text-muted-foreground">
                  Enable which modules and actions this role can access. These map directly to
                  sidebar items and key actions across the app.
                </p>
                <div className="grid gap-4 md:grid-cols-2">
                  {PERMISSION_GROUPS.map((group) => (
                    <div key={group.group} className="border rounded-lg p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-primary" />
                        <span className="font-semibold text-sm">{group.group}</span>
                      </div>
                      <div className="space-y-1">
                        {group.permissions.map((perm) => (
                          <label
                            key={perm.key}
                            className="flex items-center gap-2 text-xs text-muted-foreground"
                          >
                            <Checkbox
                              checked={!!newRole.permissions[perm.key]}
                              onCheckedChange={() => togglePermission(setNewRole, perm.key)}
                            />
                            <span>{perm.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Creating...' : 'Create Role'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search roles..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading && roles.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">Loading roles...</div>
          ) : filteredRoles.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No roles found. Create a new role to get started.
            </div>
          ) : (
            <>
              <div className="space-y-3">
                {paginatedRoles.map((role) => {
                  const permissionCount = Object.values(role.permissions || {}).filter(Boolean)
                    .length;
                  return (
                    <Card
                      key={role._id}
                      className="hover:shadow-sm transition-shadow border border-border/60"
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold">{role.roleName}</h3>
                              <Badge
                                variant={role.isSystemRole ? 'secondary' : 'outline'}
                                className="text-xs"
                              >
                                {role.isSystemRole ? 'System Role' : 'Custom Role'}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                              <span>
                                Permissions: <span className="font-semibold">{permissionCount}</span>
                              </span>
                              {role.createdAt && (
                                <span>
                                  Created:{' '}
                                  {new Date(role.createdAt).toLocaleDateString(undefined, {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                  })}
                                </span>
                              )}
                            </div>
                          </div>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => {
                                  setSelectedRole(role);
                                  setIsViewDialogOpen(true);
                                }}
                              >
                                <Eye className="h-4 w-4 mr-2" />
                                View Details
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => openEditRole(role)}>
                                <Edit className="h-4 w-4 mr-2" />
                                Edit Role
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive"
                                onClick={() => handleDeleteRole(role)}
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Delete Role
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-6 pt-4 border-t">
                  <div className="text-sm text-muted-foreground">
                    Showing{' '}
                    {filteredRoles.length === 0
                      ? 0
                      : (pagination.page - 1) * pagination.limit + 1}{' '}
                    to{' '}
                    {Math.min(pagination.page * pagination.limit, filteredRoles.length)} of{' '}
                    {filteredRoles.length}{' '}
                    roles
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setPagination((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
                      }
                      disabled={pagination.page === 1 || loading}
                    >
                      Previous
                    </Button>
                    <div className="text-sm">
                      Page {pagination.page} of {totalPages}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setPagination((prev) => ({
                          ...prev,
                          page: Math.min(totalPages, prev.page + 1),
                        }))
                      }
                      disabled={pagination.page === totalPages || loading}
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

      {/* View Role Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Role Details</DialogTitle>
          </DialogHeader>
          {selectedRole && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Shield className="h-8 w-8 text-primary" />
                <div>
                  <h3 className="text-xl font-semibold">{selectedRole.roleName}</h3>
                  <Badge
                    variant={selectedRole.isSystemRole ? 'secondary' : 'outline'}
                    className="mt-1"
                  >
                    {selectedRole.isSystemRole ? 'System Role' : 'Custom Role'}
                  </Badge>
                </div>
              </div>

              <div className="space-y-3">
                {PERMISSION_GROUPS.map((group) => {
                  const enabledPerms = group.permissions.filter(
                    (p) => selectedRole.permissions?.[p.key],
                  );
                  if (enabledPerms.length === 0) return null;
                  return (
                    <div key={group.group} className="border rounded-lg p-3 space-y-1">
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-primary" />
                        <span className="font-semibold text-sm">{group.group}</span>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-1">
                        {enabledPerms.map((perm) => (
                          <Badge key={perm.key} variant="secondary" className="text-xs">
                            {perm.label}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Role Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Role</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateRole} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit_role_name">Role Name *</Label>
              <Input
                id="edit_role_name"
                required
                value={editRole.roleName}
                onChange={(e) =>
                  setEditRole((prev) => ({ ...prev, roleName: e.target.value }))
                }
                disabled={selectedRole?.isSystemRole}
              />
              {selectedRole?.isSystemRole && (
                <p className="text-xs text-muted-foreground">
                  System role names cannot be changed.
                </p>
              )}
            </div>

            <div className="space-y-3">
              <Label>Sidebar & Feature Permissions</Label>
              <p className="text-xs text-muted-foreground">
                Update which modules and actions this role can access.
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                {PERMISSION_GROUPS.map((group) => (
                  <div key={group.group} className="border rounded-lg p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 text-primary" />
                      <span className="font-semibold text-sm">{group.group}</span>
                    </div>
                    <div className="space-y-1">
                      {group.permissions.map((perm) => (
                        <label
                          key={perm.key}
                          className="flex items-center gap-2 text-xs text-muted-foreground"
                        >
                          <Checkbox
                            checked={!!editRole.permissions[perm.key]}
                            onCheckedChange={() => togglePermission(setEditRole, perm.key)}
                          />
                          <span>{perm.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? 'Updating...' : 'Update Role'}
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

export default RolesManagement;




