import React, { useEffect, useState } from 'react';
import { Plus, Search, Filter, Clock, AlertCircle, MoreVertical, Eye, Edit, Calendar as CalendarIcon } from 'lucide-react';
import {
  DndContext,
  closestCenter,
  closestCorners,
  rectIntersection,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  useDroppable,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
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
import { Task, TaskStatus, TaskPriority } from '@/types';
import { toast } from 'sonner';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import api from '@/lib/api';
import { ConfirmationDialog, useConfirmationDialog } from '@/components/ConfirmationDialog';
import { FilterPanel, FilterOption, FilterValues } from '@/components/FilterPanel';
import { ExportPanel } from '@/components/ExportPanel';
import { getCurrentUser, getPermissions } from '@/lib/mockData';
import { getSocket } from '@/lib/socket';

const statusColumns: TaskStatus[] = ['backlog', 'todo', 'in_progress', 'review', 'qa', 'done'];

const priorityColors: Record<TaskPriority, string> = {
  low: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  medium: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  high: 'bg-orange-500/10 text-orange-500 border-orange-500/20',
  urgent: 'bg-destructive/10 text-destructive border-destructive/20',
};

// Filter options for Tasks
const taskFilterOptions: FilterOption[] = [
  {
    key: 'search',
    label: 'Search',
    type: 'text',
    placeholder: 'Search by task title or description',
  },
  {
    key: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'backlog', label: 'Backlog' },
      { value: 'todo', label: 'To Do' },
      { value: 'in_progress', label: 'In Progress' },
      { value: 'review', label: 'Review' },
      { value: 'qa', label: 'QA' },
      { value: 'done', label: 'Done' },
    ],
  },
  {
    key: 'priority',
    label: 'Priority',
    type: 'select',
    options: [
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High' },
      { value: 'urgent', label: 'Urgent' },
    ],
  },
  {
    key: 'project',
    label: 'Project',
    type: 'select',
    options: [], // Will be populated with projects
  },
  {
    key: 'assignee',
    label: 'Assignee',
    type: 'select',
    options: [], // Will be populated with users
  },
  {
    key: 'dateRange',
    label: 'Due Date',
    type: 'daterange',
  },
];

const Tasks = () => {
  const [tasks, setTasks] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overStatus, setOverStatus] = useState<TaskStatus | null>(null);
  const confirmationDialog = useConfirmationDialog();

  // Drag and drop sensors - Jira-style: allow dragging from anywhere with minimal delay
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 3, // Reduced distance for more responsive dragging
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Filter state
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [filterValues, setFilterValues] = useState<FilterValues>({
    search: '',
    status: 'all',
    priority: 'all',
    project: 'all',
    assignee: 'all',
    dateRange: null,
  });

  // Dynamic filter options
  const [dynamicFilterOptions, setDynamicFilterOptions] = useState<FilterOption[]>(taskFilterOptions);

  // Filter handlers
  const handleFilterChange = (key: string, value: any) => {
    setFilterValues(prev => ({ ...prev, [key]: value }));
  };

  const handleFilterReset = () => {
    setFilterValues({
      search: '',
      status: 'all',
      priority: 'all',
      project: 'all',
      assignee: 'all',
      dateRange: null,
    });
  };

  // Export columns for Tasks
  const taskExportColumns = [
    { key: 'title', label: 'Task Title' },
    { key: 'description', label: 'Description' },
    { key: 'status', label: 'Status' },
    { key: 'priority', label: 'Priority' },
    { key: 'project', label: 'Project', format: (value: any) => value?.name || '' },
    { key: 'assignee', label: 'Assignee', format: (value: any) => value?.name || '' },
    { key: 'estimated_hours', label: 'Estimated Hours' },
    { key: 'logged_hours', label: 'Logged Hours' },
    { key: 'due_date', label: 'Due Date', format: (value: string) => value ? new Date(value).toLocaleDateString() : '' },
    { key: 'created_at', label: 'Created Date', format: (value: string) => new Date(value).toLocaleDateString() },
  ];

  const currentUser = getCurrentUser();
  const permissions = getPermissions();
  const hasAdminAccess = permissions['*'] === true || permissions['all'] === true;
  const canCreateTask = hasAdminAccess || permissions['tasks.create'] === true;
  const canUpdateAnyTask = hasAdminAccess || permissions['tasks.update'] === true;
  const canDeleteAnyTask = hasAdminAccess || permissions['tasks.delete'] === true;

  const canEditTask = (task: Task) => {
    if (canUpdateAnyTask) return true;
    const userId = currentUser?.id;
    if (!userId) return false;
    return (
      task.assignee_id === userId ||
      task.reporter_id === userId ||
      task.created_by === userId
    );
  };

  const canDeleteTask = (task: Task) => {
    if (canDeleteAnyTask) return true;
    const userId = currentUser?.id;
    if (!userId) return false;
    return task.created_by === userId || task.reporter_id === userId;
  };

  // Status changes: allow if global update permission or user is assignee/creator/reporter
  const canChangeStatus = (task: Task) => {
    if (canUpdateAnyTask) return true;
    const userId = currentUser?.id;
    if (!userId) return false;
    return (
      task.assignee_id === userId ||
      task.reporter_id === userId ||
      task.created_by === userId
    );
  };

  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    projectId: '',
    priority: 'medium',
    status: 'backlog',
    assigneeId: '',
    estimatedHours: '',
    slaHours: '',
    dueDate: undefined as Date | undefined,
  });

  const [editTask, setEditTask] = useState({
    title: '',
    description: '',
    projectId: '',
    priority: 'medium',
    status: 'backlog',
    assigneeId: '',
    estimatedHours: '',
    slaHours: '',
    dueDate: undefined as Date | undefined,
  });

  // Map API task to UI task shape
  const mapTask = (apiTask: any): Task => {
    const mapped: Task = {
      id: apiTask._id,
      project_id: apiTask.projectId?._id || apiTask.projectId,
      parent_task_id: apiTask.parentTaskId?._id || apiTask.parentTaskId,
      title: apiTask.title,
      description: apiTask.description,
      assignee_id: apiTask.assigneeId?._id || apiTask.assigneeId,
      assignee: apiTask.assigneeId,
      reporter_id: apiTask.reporterId?._id || apiTask.reporterId,
      reporter: apiTask.reporterId,
      priority: apiTask.priority,
      status: apiTask.status,
      sla_hours: apiTask.slaHours,
      estimated_hours: apiTask.estimatedHours,
      logged_hours: apiTask.loggedHours,
      start_date: apiTask.startDate,
      due_date: apiTask.dueDate,
      created_by: apiTask.createdBy,
      created_at: apiTask.createdAt,
      updated_at: apiTask.updatedAt,
    };

    // Attach full project object if present (for convenient access in UI)
    if (apiTask.projectId && typeof apiTask.projectId === 'object') {
      (mapped as any).project = apiTask.projectId;
    }

    return mapped;
  };

  const loadProjects = async () => {
    try {
      const response = await api.getProjects({ limit: 1000 });
      if (response.success && Array.isArray(response.data)) {
        setProjects(response.data);
        // Update filter options with project options
        setDynamicFilterOptions(prev => prev.map(option => {
          if (option.key === 'project') {
            return {
              ...option,
              options: response.data.map((project: any) => ({
                value: project._id,
                label: project.name
              }))
            };
          }
          return option;
        }));
      }
    } catch (error: any) {
      console.error('Failed to fetch projects', error);
    }
  };

  const loadUsers = async () => {
    try {
      const response = await api.getUsers();
      if (response.success && Array.isArray(response.data)) {
        setUsers(response.data);
        // Update filter options with assignee options
        setDynamicFilterOptions(prev => prev.map(option => {
          if (option.key === 'assignee') {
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

  const loadTasks = async () => {
    try {
      setLoading(true);
      const filters: any = {
        limit: 1000, // Load all tasks for kanban view
      };

      if (filterValues.search) {
        filters.search = filterValues.search;
      }

      if (filterValues.status !== 'all') {
        filters.status = filterValues.status;
      }

      if (filterValues.priority !== 'all') {
        filters.priority = filterValues.priority;
      }

      if (filterValues.project !== 'all') {
        filters.projectId = filterValues.project;
      }

      if (filterValues.assignee !== 'all') {
        filters.assigneeId = filterValues.assignee;
      }

      // Date range filtering
      if (filterValues.dateRange?.start) {
        filters.dueDateFrom = filterValues.dateRange.start;
      }
      if (filterValues.dateRange?.end) {
        filters.dueDateTo = filterValues.dateRange.end;
      }

      if (searchTerm) {
        filters.search = searchTerm;
      }

      const response = await api.getTasks(filters);
      if (response.success && Array.isArray(response.data)) {
        setTasks(response.data.map(mapTask));
      } else {
        setTasks([]);
      }
    } catch (error: any) {
      console.error('Failed to fetch tasks', error);
      toast.error(error.message || 'Failed to fetch tasks');
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
    loadUsers();

    // Subscribe to realtime notifications so task list updates without manual refresh
    try {
      const socket = getSocket();
      const handler = (notif: any) => {
        if (!notif?.type) return;
        if (notif.type === 'task_assigned' || notif.type === 'task_updated') {
          loadTasks();
        }
      };
      socket.on('notification:new', handler);
      return () => {
        socket.off('notification:new', handler);
      };
    } catch (e) {
      console.error('Socket init error (tasks):', e);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [filterValues]);

  const handleAddTask = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setLoading(true);
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
      const payload = {
        title: newTask.title,
        description: newTask.description || undefined,
        projectId: newTask.projectId,
        priority: newTask.priority,
        status: newTask.status,
        assigneeId:
          !newTask.assigneeId || newTask.assigneeId === 'unassigned'
            ? undefined
            : newTask.assigneeId,
        estimatedHours: Number(newTask.estimatedHours) || 0,
        slaHours: newTask.slaHours ? Number(newTask.slaHours) : undefined,
        dueDate: newTask.dueDate ? newTask.dueDate.toISOString() : undefined,
        reporterId: currentUser._id || currentUser.id,
      };

      const response = await api.createTask(payload);
      if (response.success) {
        toast.success('Task created successfully');
        setIsAddDialogOpen(false);
        setNewTask({
          title: '',
          description: '',
          projectId: '',
          priority: 'medium',
          status: 'backlog',
          assigneeId: '',
          estimatedHours: '',
          slaHours: '',
          dueDate: undefined,
        });
        await loadTasks();
      } else {
        toast.error(response.message || 'Failed to create task');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to create task');
    } finally {
      setLoading(false);
    }
  };

  const openViewTask = (task: any) => {
    setSelectedTask(task);
    setIsViewDialogOpen(true);
  };

  const openEditTask = (task: any) => {
    setSelectedTask(task);
    setEditTask({
      title: task.title,
      description: task.description || '',
      projectId: task.project_id || '',
      priority: task.priority,
      status: task.status,
      assigneeId: task.assignee_id || 'unassigned',
      estimatedHours: String(task.estimated_hours || ''),
      slaHours: task.sla_hours ? String(task.sla_hours) : '',
      dueDate: task.due_date ? new Date(task.due_date) : undefined,
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateTask = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedTask) return;
    try {
      setLoading(true);
      const payload: any = {
        title: editTask.title,
        description: editTask.description || undefined,
        projectId: editTask.projectId,
        priority: editTask.priority,
        status: editTask.status,
        assigneeId:
          !editTask.assigneeId || editTask.assigneeId === 'unassigned'
            ? undefined
            : editTask.assigneeId,
        estimatedHours: Number(editTask.estimatedHours) || 0,
        slaHours: editTask.slaHours ? Number(editTask.slaHours) : undefined,
        dueDate: editTask.dueDate ? editTask.dueDate.toISOString() : undefined,
      };

      const response = await api.updateTask(selectedTask.id, payload, {
        title: selectedTask.title,
        description: selectedTask.description,
        priority: selectedTask.priority,
        status: selectedTask.status,
        slaHours: selectedTask.sla_hours,
        estimatedHours: selectedTask.estimated_hours,
        loggedHours: selectedTask.logged_hours,
        startDate: selectedTask.start_date,
        dueDate: selectedTask.due_date,
        assigneeId: selectedTask.assignee_id,
      });
      if (response.success) {
        toast.success('Task updated successfully');
        setIsEditDialogOpen(false);
        setSelectedTask(null);
        await loadTasks();
      } else {
        toast.error(response.message || 'Failed to update task');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update task');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    try {
      const task = tasks.find(t => t.id === taskId);
      const response = await api.updateTaskStatus(taskId, newStatus, task ? {
        title: task.title,
        description: task.description,
        status: newStatus
      } : { status: newStatus });
      if (response.success) {
        toast.success(`Task status updated to ${newStatus.replace('_', ' ')}`);
        await loadTasks();
      } else {
        toast.error(response.message || 'Failed to update status');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update status');
    }
  };

  const handleDeleteTask = async (taskId: string, taskTitle: string) => {
    confirmationDialog.openDialog({
      title: 'Archive Task',
      description: `Are you sure you want to archive "${taskTitle}"? This action cannot be undone.`,
      confirmText: 'Archive Task',
      cancelText: 'Cancel',
      type: 'danger',
      onConfirm: async () => {
        try {
          setLoading(true);
          const task = tasks.find(t => t.id === taskId);
          const response = await api.deleteTask(taskId, task ? {
            title: task.title
          } : { title: taskTitle });
          if (response.success) {
            toast.success('Task archived successfully');
            await loadTasks();
          } else {
            toast.error(response.message || 'Failed to archive task');
          }
        } catch (error: any) {
          toast.error(error.message || 'Failed to archive task');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  // Since we're doing server-side filtering now, we can use all tasks
  // But keeping client-side filtering for additional local filtering if needed
  const filteredTasks = tasks;

  const groupedTasks = filteredTasks.reduce((acc, task) => {
    if (!acc[task.status]) {
      acc[task.status] = [];
    }
    acc[task.status].push(task);
    return acc;
  }, {} as Record<TaskStatus, Task[]>);

  // Handle drag end - move task to new status
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    setOverStatus(null);

    if (!over) {
      return;
    }

    const taskId = active.id as string;
    const task = tasks.find(t => t.id === taskId);
    
    if (!task) return;

    const overId = over.id as string;
    
    // Use the overStatus from dragOver if available, otherwise try to detect
    let newStatus: TaskStatus | undefined = overStatus || undefined;
    
    // If we don't have overStatus, try to detect from over.id
    if (!newStatus) {
      // Check if dropping directly on a status column (droppable area)
      newStatus = statusColumns.find(status => status === overId) as TaskStatus | undefined;
      
      // If not dropping on column directly, check if dropping on a task
      if (!newStatus) {
        const overTask = tasks.find(t => t.id === overId);
        if (overTask) {
          newStatus = overTask.status;
        }
      }
    }
    
    // If we still don't have a status, check if we're reordering within same column
    if (!newStatus) {
      const overTask = tasks.find(t => t.id === overId);
      if (overTask && overTask.status === task.status) {
        // Reordering within same column
        const status = task.status;
        const oldIndex = groupedTasks[status].findIndex(t => t.id === taskId);
        const newIndex = groupedTasks[status].findIndex(t => t.id === overId);
        
        if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
          const newTasks = [...groupedTasks[status]];
          const [removed] = newTasks.splice(oldIndex, 1);
          newTasks.splice(newIndex, 0, removed);
          
          setTasks(prev => {
            const otherTasks = prev.filter(t => t.status !== status);
            return [...otherTasks, ...newTasks];
          });
        }
        return; // Exit early for reordering
      }
      return; // Can't determine drop target
    }
    
    // If we have a new status and it's different from current, move the task
    if (newStatus && newStatus !== task.status) {
      // Check permissions
      if (!canChangeStatus(task)) {
        toast.error('You do not have permission to change this task status');
        return;
      }

      try {
        // Optimistically update UI
        setTasks(prev => prev.map(t => 
          t.id === taskId ? { ...t, status: newStatus } : t
        ));

        // Update on server
        await handleStatusChange(taskId, newStatus);
        toast.success(`Task moved to ${getStatusLabel(newStatus)}`);
      } catch (error: any) {
        // Revert on error
        setTasks(prev => prev.map(t => 
          t.id === taskId ? { ...t, status: task.status } : t
        ));
        toast.error(error.message || 'Failed to update task status');
      }
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { over } = event;
    if (!over) {
      setOverStatus(null);
      return;
    }

    const overId = over.id as string;
    // Check if over a status column
    const status = statusColumns.find(s => s === overId) as TaskStatus | undefined;
    if (status) {
      setOverStatus(status);
    } else {
      // Check if over a task - get its status
      const overTask = tasks.find(t => t.id === overId);
      if (overTask) {
        setOverStatus(overTask.status);
      } else {
        setOverStatus(null);
      }
    }
  };

  const getStatusLabel = (status: TaskStatus) => {
    return status.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  // Droppable Status Column Component
  const DroppableStatusColumn = ({ status, children }: { status: TaskStatus; children: React.ReactNode }) => {
    const { setNodeRef, isOver } = useDroppable({
      id: status,
    });

    return (
      <div
        ref={setNodeRef}
        className={cn(
          "h-full min-h-[400px]",
          isOver && "bg-primary/10 rounded-lg border-2 border-primary border-dashed"
        )}
      >
        {children}
      </div>
    );
  };

  // Sortable Task Card Component - Jira-style drag from anywhere
  const SortableTaskCard = ({ task, status }: { task: Task; status: TaskStatus }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: task.id });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      opacity: isDragging ? 0.5 : 1,
    };

    const project = task.project || projects.find((p) => (p._id || p.id) === task.project_id);
    const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'done';

    return (
      <div ref={setNodeRef} style={style}>
        <Card
          className={cn(
            "hover:shadow-lg transition-all cursor-grab active:cursor-grabbing group",
            isOverdue && "border-destructive border-2",
            !isOverdue && "border hover:border-primary/50",
            isDragging && "shadow-2xl ring-2 ring-primary"
          )}
          {...attributes}
          {...listeners}
        >
          <CardContent className="p-4 space-y-3">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                  <h4 className="font-medium text-sm leading-tight">{task.title}</h4>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6"
                      onPointerDown={(e) => e.stopPropagation()}
                    >
                      <MoreVertical className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => openViewTask(task)}>
                      <Eye className="h-4 w-4 mr-2" />
                      View Details
                    </DropdownMenuItem>
                    {canEditTask(task) && (
                      <DropdownMenuItem onClick={() => openEditTask(task)}>
                        <Edit className="h-4 w-4 mr-2" />
                        Edit Task
                      </DropdownMenuItem>
                    )}
                    {statusColumns
                      .filter(s => s !== status)
                      .map((newStatus) => (
                        <DropdownMenuItem
                          key={newStatus}
                          disabled={!canChangeStatus(task)}
                          onClick={() => canChangeStatus(task) && handleStatusChange(task.id, newStatus)}
                        >
                          Move to {getStatusLabel(newStatus)}
                        </DropdownMenuItem>
                      ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              {task.description && (
                <p className="text-xs text-muted-foreground line-clamp-2">
                  {task.description}
                </p>
              )}
            </div>

            {project && (
              <Badge variant="secondary" className="text-xs">
                {project.projectCode || project.name}
              </Badge>
            )}

            <div className="flex items-center justify-between pt-2 border-t">
              {task.assignee ? (
                <div className="flex items-center gap-2">
                  <Avatar className="h-6 w-6">
                    <AvatarFallback className="text-xs bg-primary text-primary-foreground">
                      {getInitials(task.assignee.name || task.assignee)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-xs text-muted-foreground">
                    {task.assignee.name ? task.assignee.name.split(' ')[0] : task.assignee}
                  </span>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">Unassigned</span>
              )}

              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                {task.estimated_hours && (
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>{task.estimated_hours}h</span>
                  </div>
                )}
                {task.sla_hours && (
                  <div className="flex items-center gap-1 text-orange-500">
                    <AlertCircle className="h-3 w-3" />
                    <span>SLA</span>
                  </div>
                )}
              </div>
            </div>

            {task.due_date && (
              <div className={cn(
                "text-xs pt-2 border-t",
                isOverdue ? "text-destructive font-semibold" : "text-muted-foreground"
              )}>
                Due: {new Date(task.due_date).toLocaleDateString()}
                {isOverdue && ' (Overdue)'}
              </div>
            )}

            {task.priority && (
              <div className="pt-1">
                <Badge className={priorityColors[task.priority]} variant="outline">
                  {task.priority}
                </Badge>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Task Board</h1>
          <p className="text-muted-foreground mt-1">
            Manage and track tasks across projects
          </p>
        </div>
        {canCreateTask && (
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                New Task
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Task</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddTask} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="task_title">Task Title</Label>
                <Input
                  id="task_title"
                  placeholder="Enter task title"
                  required
                  value={newTask.title}
                  onChange={(e) => setNewTask(prev => ({ ...prev, title: e.target.value }))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="task_description">Description</Label>
                <Textarea
                  id="task_description"
                  placeholder="Enter task description..."
                  rows={3}
                  value={newTask.description}
                  onChange={(e) => setNewTask(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="task_project">Project *</Label>
                  <Select
                    required
                    value={newTask.projectId}
                    onValueChange={(v) => setNewTask(prev => ({ ...prev, projectId: v }))}
                  >
                    <SelectTrigger id="task_project">
                      <SelectValue placeholder="Select project" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((project) => (
                        <SelectItem key={project._id || project.id} value={project._id || project.id}>
                          {project.name || project.projectCode}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="task_priority">Priority</Label>
                  <Select
                    value={newTask.priority}
                    onValueChange={(v) => setNewTask(prev => ({ ...prev, priority: v }))}
                  >
                    <SelectTrigger id="task_priority">
                      <SelectValue placeholder="Select priority" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="urgent">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="task_status">Status</Label>
                  <Select
                    value={newTask.status}
                    onValueChange={(v) => setNewTask(prev => ({ ...prev, status: v }))}
                  >
                    <SelectTrigger id="task_status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="backlog">Backlog</SelectItem>
                      <SelectItem value="todo">To Do</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="review">Review</SelectItem>
                      <SelectItem value="qa">QA</SelectItem>
                      <SelectItem value="done">Done</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="task_assignee">Assignee</Label>
                  <Select
                    value={newTask.assigneeId}
                    onValueChange={(v) => setNewTask(prev => ({ ...prev, assigneeId: v }))}
                  >
                    <SelectTrigger id="task_assignee">
                      <SelectValue placeholder="Select assignee" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">Unassigned</SelectItem>
                      {users.filter(u => u.status === 'active').map((user) => (
                        <SelectItem key={user._id || user.id} value={user._id || user.id}>
                          {user.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="task_hours">Estimated Hours</Label>
                  <Input
                    id="task_hours"
                    type="number"
                    placeholder="8"
                    value={newTask.estimatedHours}
                    onChange={(e) => setNewTask(prev => ({ ...prev, estimatedHours: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="task_sla">SLA Hours (Optional)</Label>
                  <Input
                    id="task_sla"
                    type="number"
                    placeholder="24"
                    value={newTask.slaHours}
                    onChange={(e) => setNewTask(prev => ({ ...prev, slaHours: e.target.value }))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="task_due_date">Due Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !newTask.dueDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {newTask.dueDate ? format(newTask.dueDate, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={newTask.dueDate}
                      onSelect={(date) => setNewTask(prev => ({ ...prev, dueDate: date }))}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Creating...' : 'Add Task'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
        )}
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

      <div className="flex justify-end gap-2 mb-6">
        <ExportPanel
          data={filteredTasks}
          columns={taskExportColumns}
          filename="tasks"
          title="Export Tasks"
        />
      </div>

      {loading && tasks.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">Loading tasks...</div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={rectIntersection}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="overflow-x-auto pb-4">
            <div className="inline-flex gap-4 min-w-full">
              {statusColumns.map((status) => (
                <div key={status} className="flex-shrink-0 w-80">
                  <Card className="h-full flex flex-col">
                    <CardHeader className="pb-3 border-b">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-base">{getStatusLabel(status)}</h3>
                        <Badge variant="outline" className="font-semibold">
                          {groupedTasks[status]?.length || 0}
                        </Badge>
                      </div>
                    </CardHeader>
                    <DroppableStatusColumn status={status}>
                      <CardContent className="space-y-3 min-h-[400px] p-4 flex-1">
                        {groupedTasks[status] && groupedTasks[status].length > 0 ? (
                          <SortableContext
                            items={groupedTasks[status].map(t => t.id)}
                            strategy={verticalListSortingStrategy}
                            id={status}
                          >
                            <div className="space-y-3">
                              {groupedTasks[status].map((task) => (
                                <SortableTaskCard key={task.id} task={task} status={status} />
                              ))}
                            </div>
                          </SortableContext>
                        ) : (
                          <div className="text-center py-12 text-muted-foreground text-sm border-2 border-dashed rounded-lg">
                            <p>No tasks</p>
                            <p className="text-xs mt-1">Drag tasks here or create a new one</p>
                          </div>
                        )}
                      </CardContent>
                    </DroppableStatusColumn>
                  </Card>
                </div>
              ))}
            </div>
          </div>
          <DragOverlay>
            {activeId ? (
              <div className="opacity-90">
                {(() => {
                  const task = tasks.find(t => t.id === activeId);
                  if (!task) return null;
                  const project = task.project || projects.find((p) => (p._id || p.id) === task.project_id);
                  return (
                    <Card className="w-80 shadow-2xl border-2 border-primary">
                      <CardContent className="p-4 space-y-3">
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-medium text-sm leading-tight">{task.title}</h4>
                          </div>
                          {task.description && (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {task.description}
                            </p>
                          )}
                        </div>
                        {project && (
                          <Badge variant="secondary" className="text-xs">
                            {project.projectCode || project.name}
                          </Badge>
                        )}
                        {task.priority && (
                          <Badge className={priorityColors[task.priority]} variant="outline">
                            {task.priority}
                          </Badge>
                        )}
                      </CardContent>
                    </Card>
                  );
                })()}
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* View Task Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Task Details</DialogTitle>
          </DialogHeader>
          {selectedTask && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Title</Label>
                  <p className="font-semibold">{selectedTask.title}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Status</Label>
                  <Badge className="mt-1">{getStatusLabel(selectedTask.status)}</Badge>
                </div>
                <div>
                  <Label className="text-muted-foreground">Priority</Label>
                  <Badge
                    className={`${priorityColors[selectedTask.priority]} mt-1`}
                    variant="outline"
                  >
                    {selectedTask.priority}
                  </Badge>
                </div>
                <div>
                  <Label className="text-muted-foreground">Project</Label>
                  <p className="font-semibold">
                    {selectedTask.project?.name || selectedTask.project?.projectCode || 'N/A'}
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Assignee</Label>
                  <p className="font-semibold">
                    {selectedTask.assignee?.name || selectedTask.assignee || 'Unassigned'}
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Reporter</Label>
                  <p className="font-semibold">
                    {selectedTask.reporter?.name || selectedTask.reporter || 'N/A'}
                  </p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Estimated Hours</Label>
                  <p className="font-semibold">{selectedTask.estimated_hours || 0}h</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Logged Hours</Label>
                  <p className="font-semibold">{selectedTask.logged_hours || 0}h</p>
                </div>
                {selectedTask.sla_hours && (
                  <div>
                    <Label className="text-muted-foreground">SLA Hours</Label>
                    <p className="font-semibold">{selectedTask.sla_hours}h</p>
                  </div>
                )}
                {selectedTask.due_date && (
                  <div>
                    <Label className="text-muted-foreground">Due Date</Label>
                    <p className="font-semibold">
                      {new Date(selectedTask.due_date).toLocaleDateString()}
                    </p>
                  </div>
                )}
              </div>

              {selectedTask.description && (
                <div>
                  <Label className="text-muted-foreground">Description</Label>
                  <p className="text-sm mt-1 whitespace-pre-wrap">{selectedTask.description}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Task Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateTask} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit_task_title">Task Title</Label>
              <Input
                id="edit_task_title"
                required
                value={editTask.title}
                onChange={(e) => setEditTask(prev => ({ ...prev, title: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit_task_description">Description</Label>
              <Textarea
                id="edit_task_description"
                rows={3}
                value={editTask.description}
                onChange={(e) => setEditTask(prev => ({ ...prev, description: e.target.value }))}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_task_project">Project *</Label>
                <Select
                  required
                  value={editTask.projectId}
                  onValueChange={(v) => setEditTask(prev => ({ ...prev, projectId: v }))}
                >
                  <SelectTrigger id="edit_task_project">
                    <SelectValue placeholder="Select project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((project) => (
                      <SelectItem key={project._id || project.id} value={project._id || project.id}>
                        {project.name || project.projectCode}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_task_priority">Priority</Label>
                <Select
                  value={editTask.priority}
                  onValueChange={(v) => setEditTask(prev => ({ ...prev, priority: v }))}
                >
                  <SelectTrigger id="edit_task_priority">
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_task_status">Status</Label>
                <Select
                  value={editTask.status}
                  onValueChange={(v) => setEditTask(prev => ({ ...prev, status: v }))}
                >
                  <SelectTrigger id="edit_task_status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="backlog">Backlog</SelectItem>
                    <SelectItem value="todo">To Do</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="review">Review</SelectItem>
                    <SelectItem value="qa">QA</SelectItem>
                    <SelectItem value="done">Done</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_task_assignee">Assignee</Label>
                <Select
                  value={editTask.assigneeId}
                  onValueChange={(v) => setEditTask(prev => ({ ...prev, assigneeId: v }))}
                >
                  <SelectTrigger id="edit_task_assignee">
                    <SelectValue placeholder="Select assignee" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">Unassigned</SelectItem>
                    {users.filter(u => u.status === 'active').map((user) => (
                      <SelectItem key={user._id || user.id} value={user._id || user.id}>
                        {user.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit_task_hours">Estimated Hours</Label>
                <Input
                  id="edit_task_hours"
                  type="number"
                  value={editTask.estimatedHours}
                  onChange={(e) => setEditTask(prev => ({ ...prev, estimatedHours: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_task_sla">SLA Hours (Optional)</Label>
                <Input
                  id="edit_task_sla"
                  type="number"
                  value={editTask.slaHours}
                  onChange={(e) => setEditTask(prev => ({ ...prev, slaHours: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit_task_due_date">Due Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !editTask.dueDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {editTask.dueDate ? format(editTask.dueDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={editTask.dueDate}
                    onSelect={(date) => setEditTask(prev => ({ ...prev, dueDate: date }))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? 'Updating...' : 'Update Task'}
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

export default Tasks;
