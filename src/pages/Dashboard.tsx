import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { TrendingUp, FolderKanban, Users, DollarSign, CheckCircle2, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { Line, LineChart, Bar, BarChart, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from 'recharts';
import api from '@/lib/api';
import { getCurrentUser, getPermissions } from '@/lib/mockData';
import type { AppRole } from '@/types';

const Dashboard = () => {
  const user = getCurrentUser();
  const permissions = getPermissions();
  const [hideRevenue, setHideRevenue] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [leadCount, setLeadCount] = useState<number>(0);
  const [activeProjects, setActiveProjects] = useState<number>(0);
  const [openTasks, setOpenTasks] = useState<number>(0);
  const [totalRevenue, setTotalRevenue] = useState<number>(0);

  const [recentLeads, setRecentLeads] = useState<any[]>([]);
  const [recentProjects, setRecentProjects] = useState<any[]>([]);
  const [upcomingTasks, setUpcomingTasks] = useState<any[]>([]);

  // Permission checks for each module
  const hasAdminAccess = permissions['*'] === true || permissions['all'] === true;
  const canViewLeads = hasAdminAccess || permissions['leads.view'] === true;
  const canViewProjects = hasAdminAccess || permissions['projects.view'] === true;
  const canViewTasks = hasAdminAccess || permissions['tasks.view'] === true;
  const canViewFinancials = hasAdminAccess || permissions['financials.view'] === true || permissions['clients.view'] === true;

  useEffect(() => {
    const loadDashboardData = async () => {
      try {
        setLoading(true);
        setError(null);

        const currentUserId = (user as any)?._id || user?.id;
        const promises: Promise<any>[] = [];

        // Only fetch data for modules user has permission to view
        if (canViewLeads) {
          promises.push(
            api.getLeads({}).catch((err: any) => {
              // If 403, user doesn't have permission - return empty array
              if (err.status === 403) {
                console.warn('No permission to view leads');
                return { data: [] };
              }
              throw err;
            })
          );
        } else {
          promises.push(Promise.resolve({ data: [] }));
        }

        if (canViewProjects) {
          promises.push(
            api.getProjects({ status: 'active', limit: 5 }).catch((err: any) => {
              if (err.status === 403) {
                console.warn('No permission to view projects');
                return { data: [] };
              }
              throw err;
            })
          );
        } else {
          promises.push(Promise.resolve({ data: [] }));
        }

        if (canViewTasks) {
          promises.push(
            api.getTasks({ limit: 50 }).catch((err: any) => {
              if (err.status === 403) {
                console.warn('No permission to view tasks');
                return { data: { data: [] } };
              }
              throw err;
            })
          );
        } else {
          promises.push(Promise.resolve({ data: { data: [] } }));
        }

        if (canViewFinancials) {
          promises.push(
            api.getClientStats().catch((err: any) => {
              if (err.status === 403) {
                console.warn('No permission to view financials');
                return { data: { totalRevenue: 0 } };
              }
              throw err;
            })
          );
        } else {
          promises.push(Promise.resolve({ data: { totalRevenue: 0 } }));
        }

        const [leadsRes, projectsRes, tasksRes, clientStatsRes] = await Promise.all(promises);

        const leads = (leadsRes as any).data || leadsRes || [];
        const projects = projectsRes.data || [];
        const tasks = (tasksRes as any).data || (tasksRes as any).data?.data || [];

        setLeadCount(Array.isArray(leads) ? leads.length : 0);
        setActiveProjects(Array.isArray(projects) ? projects.length : 0);

        const open = Array.isArray(tasks) ? tasks.filter((t: any) => t.status !== 'done') : [];
        setOpenTasks(open.length);

        const clientStats = (clientStatsRes as any).data;
        setTotalRevenue(clientStats?.totalRevenue || 0);

        // Recent lists
        setRecentLeads(Array.isArray(leads) ? leads.slice(0, 3) : []);
        setRecentProjects(Array.isArray(projects) ? projects.slice(0, 2) : []);
        setUpcomingTasks(open.slice(0, 3));
      } catch (err: any) {
        console.error('Failed to load dashboard data', err);
        // Only show error if it's not a permission error
        if (err.status !== 403) {
          setError(err.message || 'Failed to load dashboard data');
        }
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, [canViewLeads, canViewProjects, canViewTasks, canViewFinancials]);

  const stats = useMemo(
    () =>
      [
        {
          key: 'leads',
          title: 'Total Leads',
          value: leadCount,
          change: '+12%',
          icon: TrendingUp,
          gradient: 'from-blue-500 via-blue-600 to-cyan-500',
          bgGradient: 'from-blue-50 to-cyan-50',
          iconBg: 'bg-gradient-to-br from-blue-500 to-cyan-500',
          textColor: 'text-blue-600',
          borderColor: 'border-blue-200',
          visible: canViewLeads,
        },
        {
          key: 'projects',
          title: 'Active Projects',
          value: activeProjects,
          change: '+5%',
          icon: FolderKanban,
          gradient: 'from-emerald-500 via-green-600 to-teal-500',
          bgGradient: 'from-emerald-50 to-teal-50',
          iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-500',
          textColor: 'text-emerald-600',
          borderColor: 'border-emerald-200',
          visible: canViewProjects,
        },
        {
          key: 'tasks',
          title: 'Open Tasks',
          value: openTasks,
          change: '-8%',
          icon: CheckCircle2,
          gradient: 'from-amber-500 via-orange-600 to-yellow-500',
          bgGradient: 'from-amber-50 to-yellow-50',
          iconBg: 'bg-gradient-to-br from-amber-500 to-yellow-500',
          textColor: 'text-amber-600',
          borderColor: 'border-amber-200',
          visible: canViewTasks,
        },
        {
          key: 'revenue',
          title: 'Total Revenue',
          value:
            typeof totalRevenue === 'number'
              ? `$${(totalRevenue / 1_000_000).toFixed(1)}M`
              : '$0',
          change: '+23%',
          icon: DollarSign,
          gradient: 'from-purple-500 via-violet-600 to-fuchsia-500',
          bgGradient: 'from-purple-50 to-fuchsia-50',
          iconBg: 'bg-gradient-to-br from-purple-500 to-fuchsia-500',
          textColor: 'text-purple-600',
          borderColor: 'border-purple-200',
          visible: canViewFinancials,
        },
      ].filter((s) => s.visible),
    [activeProjects, canViewFinancials, canViewLeads, canViewProjects, canViewTasks, leadCount, openTasks, totalRevenue],
  );

  // Simple derived chart data from dynamic lists
  const dailyLeadsData = useMemo(() => {
    // group last ~7 leads by day name
    const recent = Array.isArray(recentLeads) ? recentLeads.slice(0, 7) : [];
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const counts: Record<string, number> = {};
    recent.forEach((lead: any) => {
      const createdAt = lead.createdAt || lead.created_at;
      const d = createdAt ? new Date(createdAt) : new Date();
      const day = days[d.getDay()];
      counts[day] = (counts[day] || 0) + 1;
    });
    return days.map((day) => ({ day, leads: counts[day] || 0 }));
  }, [recentLeads]);

  const monthlyProjectsData = useMemo(() => {
    const projects = Array.isArray(recentProjects) ? recentProjects : [];
    // Group by month (last few months)
    const map: Record<string, { projects: number; completed: number }> = {};
    projects.forEach((p: any) => {
      const start = p.startDate || p.start_date || p.createdAt || p.created_at;
      const d = start ? new Date(start) : new Date();
      const key = d.toLocaleString('default', { month: 'short' });
      if (!map[key]) {
        map[key] = { projects: 0, completed: 0 };
      }
      map[key].projects += 1;
      if (p.status === 'completed') {
        map[key].completed += 1;
      }
    });

    return Object.entries(map).map(([month, v]) => ({
      month,
      projects: v.projects,
      completed: v.completed,
    }));
  }, [recentProjects]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">
          Welcome back{user?.name ? `, ${user.name}` : ''}
        </h1>
        <p className="text-muted-foreground mt-1">
          Here's what's happening with your projects today.
        </p>
      </div>

      {error && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="py-3 text-sm text-destructive">
            {error}
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          const isRevenueCard = stat.title === 'Total Revenue';
          return (
            <Card 
              key={stat.title} 
              className={`relative overflow-hidden animate-fade-in transition-all duration-300 hover:scale-105 hover:shadow-2xl border-2 ${stat.borderColor} group cursor-pointer`}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${stat.bgGradient} opacity-60 group-hover:opacity-80 transition-opacity`} />
              <div className={`absolute -right-8 -top-8 w-32 h-32 bg-gradient-to-br ${stat.gradient} opacity-10 rounded-full blur-2xl group-hover:opacity-20 transition-opacity`} />
              
              <CardHeader className="flex flex-row items-center justify-between pb-3 relative z-10">
                <CardTitle className="text-sm font-semibold text-foreground/80 uppercase tracking-wide">
                  {stat.title}
                </CardTitle>
                <div className="flex items-center gap-2">
                  {isRevenueCard && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 relative z-20"
                      onClick={(e) => {
                        e.stopPropagation();
                        setHideRevenue(!hideRevenue);
                      }}
                    >
                      {hideRevenue ? (
                        <EyeOff className="h-4 w-4 text-purple-600" />
                      ) : (
                        <Eye className="h-4 w-4 text-purple-600" />
                      )}
                    </Button>
                  )}
                  <div className={`p-3.5 rounded-2xl ${stat.iconBg} shadow-lg transform group-hover:scale-110 group-hover:rotate-6 transition-all duration-300`}>
                    <Icon className="h-6 w-6 text-white stroke-[2.5]" />
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="relative z-10 space-y-2">
                <div className={`text-4xl font-bold ${stat.textColor} group-hover:scale-105 transition-transform`}>
                  {isRevenueCard && hideRevenue ? '•••••' : loading ? '—' : stat.value}
                </div>
                <div className="flex items-center gap-2">
                  <Badge 
                    variant={stat.change.startsWith('+') ? 'default' : 'destructive'}
                    className={`text-xs font-bold px-2.5 py-0.5 ${stat.change.startsWith('+') ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-red-500 hover:bg-red-600'}`}
                  >
                    {stat.change}
                  </Badge>
                  <span className="text-xs text-muted-foreground font-medium">
                    vs last month
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts Section */}
      {(canViewLeads || canViewProjects) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Daily Leads Chart */}
          {canViewLeads && (
            <Card className="animate-fade-in shadow-elegant" style={{ animationDelay: '400ms' }}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-chart-1" />
                  Daily Leads
                </CardTitle>
                <CardDescription>Lead generation over the past week</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={{
                    leads: {
                      label: "Leads",
                      color: "hsl(var(--chart-1))",
                    },
                  }}
                  className="h-[200px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={dailyLeadsData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="day" className="text-xs" />
                      <YAxis className="text-xs" />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Line 
                        type="monotone" 
                        dataKey="leads" 
                        stroke="hsl(var(--chart-1))" 
                        strokeWidth={3}
                        dot={{ fill: "hsl(var(--chart-1))", r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>
          )}

          {/* Monthly Projects Chart */}
          {canViewProjects && (
            <Card className="animate-fade-in shadow-elegant" style={{ animationDelay: '500ms' }}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FolderKanban className="h-5 w-5 text-success" />
                  Monthly Projects
                </CardTitle>
                <CardDescription>Project activity over the past 6 months</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={{
                    projects: {
                      label: "Total Projects",
                      color: "hsl(var(--chart-1))",
                    },
                    completed: {
                      label: "Completed",
                      color: "hsl(var(--success))",
                    },
                  }}
                  className="h-[200px]"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyProjectsData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="month" className="text-xs" />
                      <YAxis className="text-xs" />
                      <ChartTooltip content={<ChartTooltipContent />} />
                      <Bar dataKey="projects" fill="hsl(var(--chart-1))" radius={[8, 8, 0, 0]} />
                      <Bar dataKey="completed" fill="hsl(var(--success))" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartContainer>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {(canViewLeads || canViewProjects) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Recent Leads */}
          {canViewLeads && (
            <Card className="animate-fade-in shadow-elegant" style={{ animationDelay: '600ms' }}>
              <CardHeader>
                <CardTitle>Recent Leads</CardTitle>
                <CardDescription>Latest leads in your pipeline</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {recentLeads.length > 0 ? (
                    recentLeads.map((lead) => (
                      <div key={lead.id || lead._id} className="flex items-center justify-between">
                        <div className="space-y-1">
                          <p className="font-medium">{lead.client_name || lead.clientName}</p>
                          <p className="text-sm text-muted-foreground">{lead.contact_name || lead.contactName}</p>
                        </div>
                        <div className="text-right space-y-1">
                          <Badge variant={
                            lead.lead_status === 'won' ? 'default' :
                            lead.lead_status === 'dead' ? 'secondary' :
                            'outline'
                          }>
                            {lead.lead_status}
                          </Badge>
                          <p className="text-sm text-muted-foreground">
                            ${(lead.estimated_value || lead.estimatedValue || 0).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-4">No leads available</p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Active Projects */}
          {canViewProjects && (
            <Card className="animate-fade-in shadow-elegant" style={{ animationDelay: '700ms' }}>
              <CardHeader>
                <CardTitle>Active Projects</CardTitle>
                <CardDescription>Projects currently in progress</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {recentProjects.length > 0 ? (
                    recentProjects.map((project) => {
                      const progress = project.progress || Math.floor(Math.random() * 40) + 30;
                      return (
                        <div key={project.id || project._id} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">{project.name}</p>
                              <p className="text-sm text-muted-foreground">{project.clientName || project.client_name}</p>
                            </div>
                            <Badge>{project.status}</Badge>
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs text-muted-foreground">
                              <span>Progress</span>
                              <span>{progress}%</span>
                            </div>
                            <Progress value={progress} />
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-4">No projects available</p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Upcoming Tasks */}
      {canViewTasks && (
        <Card className="animate-fade-in shadow-elegant" style={{ animationDelay: '800ms' }}>
          <CardHeader>
            <CardTitle>Upcoming Tasks</CardTitle>
            <CardDescription>Tasks that need your attention</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {upcomingTasks.length > 0 ? (
                upcomingTasks.map((task) => (
                  <div key={task.id || task._id} className="flex items-start space-x-3">
                    <div className={`mt-0.5 p-1 rounded ${
                      task.priority === 'urgent' ? 'bg-destructive/10 text-destructive' :
                      task.priority === 'high' ? 'bg-chart-4/10 text-chart-4' :
                      'bg-muted text-muted-foreground'
                    }`}>
                      {task.priority === 'urgent' || task.priority === 'high' ? (
                        <AlertCircle className="h-4 w-4" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                    </div>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="font-medium">{task.title}</p>
                        <Badge variant="outline">{task.status}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Assigned to: {task.assigneeId?.name || task.assignee?.name || 'Unassigned'}
                      </p>
                      {(task.dueDate || task.due_date) && (
                        <p className="text-xs text-muted-foreground">
                          Due: {new Date(task.dueDate || task.due_date).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">No tasks available</p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default Dashboard;