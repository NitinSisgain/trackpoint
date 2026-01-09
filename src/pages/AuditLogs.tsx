import { useEffect, useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import { Bar, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import api from '@/lib/api';

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, Tooltip, Legend);

const ACTION_LABELS: Record<string, string> = {
  CREATE: 'Create',
  UPDATE: 'Update',
  DELETE: 'Delete',
  LOGIN: 'Login',
  LOGOUT: 'Logout',
  VIEW: 'View',
  ASSIGN: 'Assign',
  CHANGE_STATUS: 'Change Status',
  CHANGE_PROGRESS: 'Change Progress',
  LOG_HOURS: 'Log Hours',
};

const AuditLogs = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Dialog state
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  const [selectedLog, setSelectedLog] = useState<any | null>(null);

  const [filters, setFilters] = useState({
    from: '',
    to: '',
    roleId: 'all',
    userId: 'all',
    actionType: 'all',
    entityType: 'all',
  });

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    pages: 0,
  });

  const [stats, setStats] = useState<{
    byActionType: { _id: string; count: number }[];
    byRole: { _id: string; count: number }[];
    byUser: { _id: string; count: number }[];
  }>({
    byActionType: [],
    byRole: [],
    byUser: [],
  });

  const loadMeta = async () => {
    try {
      const [rolesRes, usersRes] = await Promise.all([api.getRoles(), api.getUsers()]);
      if (rolesRes.success && Array.isArray(rolesRes.data)) {
        setRoles(rolesRes.data);
      }
      if (usersRes.success && Array.isArray(usersRes.data)) {
        setUsers(usersRes.data);
      }
    } catch (error) {
      // non-fatal
      console.error('Failed to load roles/users for audit filters', error);
    }
  };

  const loadLogs = async (page = 1) => {
    try {
      setLoading(true);
      const query: any = {
        page,
        limit: pagination.limit,
      };

      if (filters.from) query.from = filters.from;
      if (filters.to) query.to = filters.to;
      if (filters.roleId !== 'all') query.roleId = filters.roleId;
      if (filters.userId !== 'all') query.userId = filters.userId;
      if (filters.actionType !== 'all') query.actionType = filters.actionType;
      if (filters.entityType !== 'all') query.entityType = filters.entityType;

      const [logsRes, statsRes] = await Promise.all([
        api.getAuditLogs(query),
        api.getAuditStats({
          from: filters.from,
          to: filters.to,
        }),
      ]);

      let logsData: any[] = [];

      if (logsRes.success && Array.isArray(logsRes.data)) {
        logsData = logsRes.data;

        const paginationData = (logsRes as any)?.pagination;
        if (paginationData) {
          setPagination({
            page: paginationData.page,
            limit: paginationData.limit,
            total: paginationData.total,
            pages: paginationData.pages,
          });
        }
      }

      setLogs(logsData);

      if (statsRes.success && statsRes.data) {
        setStats({
          byActionType: (statsRes.data as any).byActionType || [],
          byRole: (statsRes.data as any).byRole || [],
          byUser: (statsRes.data as any).byUser || [],
        });
      }
    } catch (error: any) {
      console.error('Failed to load audit logs', error);
      toast.error(error.message || 'Failed to load audit logs');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  // Initialize default date range (last 1 day)
  useEffect(() => {
    const now = new Date();
    const from = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    setFilters((prev) => ({
      ...prev,
      from: from.toISOString(),
      to: '',
    }));
    loadMeta().then(() => {
      loadLogs(1);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilterChange = (field: keyof typeof filters, value: string) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleApplyFilters = () => {
    loadLogs(1);
  };

  const handleViewDetails = (log: any) => {
    setSelectedLog(log);
    setIsDetailDialogOpen(true);
  };

  const actionChartData = useMemo(() => {
    const labels = stats.byActionType.map((a) => ACTION_LABELS[a._id] || a._id);
    const data = stats.byActionType.map((a) => a.count);
    return {
      labels,
      datasets: [
        {
          label: 'Actions',
          data,
          backgroundColor: 'rgba(59, 130, 246, 0.6)',
        },
      ],
    };
  }, [stats.byActionType]);

  const roleChartData = useMemo(() => {
    const roleLabel = (id: string) =>
      roles.find((r) => r._id === id)?.roleName || 'Unknown';
    const labels = stats.byRole.map((r) => roleLabel(r._id));
    const data = stats.byRole.map((r) => r.count);
    return {
      labels,
      datasets: [
        {
          label: 'Events by Role',
          data,
          backgroundColor: 'rgba(16, 185, 129, 0.6)',
        },
      ],
    };
  }, [stats.byRole, roles]);

  const userChartData = useMemo(() => {
    const userLabel = (id: string) =>
      users.find((u) => u._id === id)?.name || 'Unknown';
    const labels = stats.byUser.map((u) => userLabel(u._id));
    const data = stats.byUser.map((u) => u.count);
    return {
      labels,
      datasets: [
        {
          label: 'Events by User',
          data,
          backgroundColor: 'rgba(99, 102, 241, 0.6)',
        },
      ],
    };
  }, [stats.byUser, users]);

  const entityTypes = [
    'User',
    'Role',
    'Lead',
    'Project',
    'Task',
    'Permission',
    'Auth',
    'PasswordReset',
    'Client',
    'Calendar',
    'Settings',
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Audit Logs</h1>
          <p className="text-muted-foreground mt-1">
            View and analyze system activity. Visible to administrators only.
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <Label htmlFor="from">From (ISO or leave blank for last 24h)</Label>
              <Input
                id="from"
                type="datetime-local"
                value={filters.from ? filters.from.substring(0, 16) : ''}
                onChange={(e) =>
                  handleFilterChange(
                    'from',
                    e.target.value ? new Date(e.target.value).toISOString() : '',
                  )
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="to">To</Label>
              <Input
                id="to"
                type="datetime-local"
                value={filters.to ? filters.to.substring(0, 16) : ''}
                onChange={(e) =>
                  handleFilterChange(
                    'to',
                    e.target.value ? new Date(e.target.value).toISOString() : '',
                  )
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Role</Label>
              <Select
                value={filters.roleId}
                onValueChange={(v) => handleFilterChange('roleId', v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All roles" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All roles</SelectItem>
                  {roles.map((role: any) => (
                    <SelectItem key={role._id} value={role._id}>
                      {role.roleName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>User</Label>
              <Select
                value={filters.userId}
                onValueChange={(v) => handleFilterChange('userId', v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All users" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All users</SelectItem>
                  {users.map((user: any) => (
                    <SelectItem key={user._id} value={user._id}>
                      {user.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <Label>Action Type</Label>
              <Select
                value={filters.actionType}
                onValueChange={(v) => handleFilterChange('actionType', v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All actions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All actions</SelectItem>
                  {Object.keys(ACTION_LABELS).map((key) => (
                    <SelectItem key={key} value={key}>
                      {ACTION_LABELS[key]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Entity Type</Label>
              <Select
                value={filters.entityType}
                onValueChange={(v) => handleFilterChange('entityType', v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All entities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All entities</SelectItem>
                  {entityTypes.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button onClick={handleApplyFilters} disabled={loading}>
                Apply Filters
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Actions Overview</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.byActionType.length ? (
              <Bar data={actionChartData} />
            ) : (
              <p className="text-sm text-muted-foreground">No data for selected range.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Events by Role</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.byRole.length ? (
              <Bar data={roleChartData} />
            ) : (
              <p className="text-sm text-muted-foreground">No data for selected range.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Events by User</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.byUser.length ? (
              <Bar data={userChartData} />
            ) : (
              <p className="text-sm text-muted-foreground">No data for selected range.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Logs table */}
      <Card>
        <CardHeader>
          <CardTitle>Audit Log Entries</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[140px]">Timestamp</TableHead>
                <TableHead className="min-w-[150px]">User</TableHead>
                <TableHead className="hidden sm:table-cell min-w-[100px]">Role</TableHead>
                <TableHead className="min-w-[100px]">Action</TableHead>
                <TableHead className="hidden md:table-cell min-w-[80px]">Entity</TableHead>
                <TableHead className="min-w-[200px]">Description</TableHead>
                <TableHead className="hidden lg:table-cell min-w-[120px]">Entity ID</TableHead>
                <TableHead className="hidden xl:table-cell min-w-[120px]">IP</TableHead>
                <TableHead className="min-w-[100px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log._id}>
                  <TableCell className="min-w-[140px]">
                    <div className="text-xs">
                      {new Date(log.timestamp).toLocaleDateString()}
                      <br />
                      <span className="text-muted-foreground">
                        {new Date(log.timestamp).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="min-w-[150px]">
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {log.userId?.name || 'Unknown'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {log.userId?.email}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell min-w-[100px]">
                    {log.roleId?.roleName ? (
                      <Badge variant="outline" className="text-xs">{log.roleId.roleName}</Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="min-w-[100px]">
                    <Badge variant="outline" className="text-xs">
                      {ACTION_LABELS[log.actionType] || log.actionType}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell min-w-[80px]">{log.entityType}</TableCell>
                  <TableCell className="min-w-[200px] text-sm">
                    {log.description || 'No description available'}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell min-w-[120px] font-mono text-xs">{log.entityId}</TableCell>
                  <TableCell className="hidden xl:table-cell min-w-[120px]">
                    <div className="flex flex-col text-xs text-muted-foreground">
                      <span>{log.ipAddress || '—'}</span>
                      {log.userAgent && <span className="truncate max-w-[100px]" title={log.userAgent}>{log.userAgent}</span>}
                    </div>
                  </TableCell>
                  <TableCell className="min-w-[120px]">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleViewDetails(log)}
                    >
                      <Eye className="h-4 w-4 mr-2" />
                      View Details
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {!logs.length && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground">
                    <div className="space-y-2">
                      <p>No audit logs found for the selected filters.</p>
                      <p className="text-sm">Perform actions in the system (like creating tasks, updating projects, etc.) to generate audit logs.</p>
                      <p className="text-xs text-blue-600">When audit logs exist, a "View Details" button will appear in the Actions column.</p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t">
              <div className="text-sm text-muted-foreground">
                Showing{' '}
                {logs.length === 0
                  ? 0
                  : (pagination.page - 1) * pagination.limit + 1}{' '}
                to{' '}
                {Math.min(pagination.page * pagination.limit, pagination.total)}{' '}
                of {pagination.total} entries
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const nextPage = Math.max(1, pagination.page - 1);
                    setPagination(prev => ({ ...prev, page: nextPage }));
                    loadLogs(nextPage);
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
                    const nextPage = Math.min(pagination.pages, pagination.page + 1);
                    setPagination(prev => ({ ...prev, page: nextPage }));
                    loadLogs(nextPage);
                  }}
                  disabled={pagination.page === pagination.pages || loading}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Audit Log Details Dialog */}
      <Dialog open={isDetailDialogOpen} onOpenChange={setIsDetailDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Audit Log Details</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-6">
              {/* Basic Information */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Timestamp</Label>
                  <p className="font-medium">
                    {new Date(selectedLog.timestamp).toLocaleString()}
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Action Type</Label>
                  <Badge variant="outline" className="mt-1">
                    {ACTION_LABELS[selectedLog.actionType] || selectedLog.actionType}
                  </Badge>
                </div>
                <div>
                  <Label className="text-muted-foreground">Entity Type</Label>
                  <p className="font-medium">{selectedLog.entityType}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Entity ID</Label>
                  <p className="font-mono text-sm">{selectedLog.entityId}</p>
                </div>
              </div>

              {/* User Information */}
              <div className="space-y-2">
                <Label className="text-muted-foreground">User Information</Label>
                <div className="grid grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
                  <div>
                    <span className="font-medium">{selectedLog.userId?.name || 'Unknown'}</span>
                    <br />
                    <span className="text-sm text-muted-foreground">{selectedLog.userId?.email}</span>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Role</Label>
                    <p className="font-medium">{selectedLog.roleId?.roleName || 'Unknown'}</p>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label className="text-muted-foreground">Description</Label>
                <p className="text-sm p-4 bg-muted/50 rounded-lg">
                  {selectedLog.description || 'No description available'}
                </p>
              </div>

              {/* Old Value */}
              {selectedLog.oldValue && (
                <div className="space-y-2">
                  <Label className="text-muted-foreground">Previous Value</Label>
                  <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg">
                    <pre className="text-xs overflow-x-auto whitespace-pre-wrap">
                      {JSON.stringify(selectedLog.oldValue, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {/* New Value */}
              {selectedLog.newValue && (
                <div className="space-y-2">
                  <Label className="text-muted-foreground">New Value</Label>
                  <div className="p-4 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-lg">
                    <pre className="text-xs overflow-x-auto whitespace-pre-wrap">
                      {JSON.stringify(selectedLog.newValue, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {/* Technical Details */}
              <div className="space-y-2">
                <Label className="text-muted-foreground">Technical Details</Label>
                <div className="grid grid-cols-2 gap-4 p-4 bg-muted/50 rounded-lg">
                  <div>
                    <Label className="text-muted-foreground">IP Address</Label>
                    <p className="font-mono text-sm">{selectedLog.ipAddress || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">User Agent</Label>
                    <p className="text-xs break-all">{selectedLog.userAgent || 'N/A'}</p>
                  </div>
                </div>
              </div>

              {/* Raw Data */}
              <div className="space-y-2">
                <Label className="text-muted-foreground">Raw Log Data</Label>
                <div className="p-4 bg-gray-50 dark:bg-gray-950/20 border rounded-lg">
                  <pre className="text-xs overflow-x-auto whitespace-pre-wrap max-h-48">
                    {JSON.stringify(selectedLog, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AuditLogs;




