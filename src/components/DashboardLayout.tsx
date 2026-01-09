import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  CheckSquare,
  TrendingUp,
  Globe,
  UserCog,
  LogOut,
  Menu,
  X,
  Building2,
  DollarSign,
  Calendar,
  Settings,
  CheckCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { getCurrentUser, logout, getPermissions } from '@/lib/mockData';
import { NotificationBell } from '@/components/NotificationBell';
import { AlertBanner, AlertButton } from '@/components/AlertBanner';
import { ThemeToggle } from '@/components/theme-toggle';
import { MessageSquare } from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import api from '@/lib/api';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import sisgainLogo from '@/assets/sisgain-logo.png';

const DashboardLayout = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    // Check if we're on a small screen (mobile/tablet)
    if (typeof window !== 'undefined') {
      return window.innerWidth < 1024; // lg breakpoint - hide on tablet and below
    }
    return false; // Default for SSR
  });

  const navigate = useNavigate();
  const location = useLocation();
  const user = getCurrentUser();
  const permissions = getPermissions();
  const { theme } = useTheme();
  const [showAlertDialog, setShowAlertDialog] = useState(false);
  const [showLoginLoader, setShowLoginLoader] = useState(false);

  // Check if we're on mobile (should hide sidebar completely when collapsed)
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768;
    }
    return false;
  });

  // Check for login loader flag and show loader for 3 seconds
  useEffect(() => {
    const shouldShowLoader = localStorage.getItem('showLoginLoader');
    const loaderTimestamp = localStorage.getItem('loginLoaderTimestamp');
    
    if (shouldShowLoader === 'true' && loaderTimestamp) {
      const timestamp = parseInt(loaderTimestamp, 10);
      const elapsed = Date.now() - timestamp;
      const remainingTime = Math.max(0, 3000 - elapsed);
      
      setShowLoginLoader(true);
      
      const timer = setTimeout(() => {
        setShowLoginLoader(false);
        localStorage.removeItem('showLoginLoader');
        localStorage.removeItem('loginLoaderTimestamp');
      }, remainingTime);
      
      return () => clearTimeout(timer);
    }
  }, [location.pathname]);


  // Handle window resize to update mobile state and sidebar behavior
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);

      if (mobile) {
        setSidebarCollapsed(true); // Always collapsed on mobile
      } else {
        // On desktop, allow user control but default to collapsed on tablet sizes
        const tablet = window.innerWidth < 1024;
        if (tablet) {
          setSidebarCollapsed(true);
        }
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Helper function to check if user has permission
  const hasPermission = (permissionKey: string): boolean => {
    if (!permissions || Object.keys(permissions).length === 0) {
      // If no permissions loaded, allow access (fallback)
      return true;
    }
    // Check for wildcard permission (all permissions)
    if (permissions['*'] === true || permissions['all'] === true) {
      return true;
    }
    // Check for specific permission
    return permissions[permissionKey] === true;
  };

  const handleLogout = () => {
    api.logout();
    logout();
    toast.success('Logged out successfully');
    navigate('/login');
  };

  // Navigation items mapped to permissions (not hardcoded roles)
  const navigation = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
    { name: 'Leads', href: '/leads', icon: TrendingUp, permission: 'leads.view' },
    { name: 'Domains', href: '/domains', icon: Globe, permission: 'leads.view' },
    { name: 'Projects', href: '/projects', icon: FolderKanban, permission: 'projects.view' },
    { name: 'Tasks', href: '/tasks', icon: CheckSquare, permission: 'tasks.view' },
    { name: 'Resources', href: '/resources', icon: Users, permission: 'resources.view' },
    { name: 'Clients', href: '/clients', icon: Building2, permission: 'clients.view' },
    { name: 'Financials', href: '/financials', icon: DollarSign, permission: 'financials.view' },
    { name: 'Calendar', href: '/calendar', icon: Calendar, permission: 'calendar.view' },
    { name: 'Chat', href: '/chat', icon: MessageSquare, permission: 'dashboard.view' },
    { name: 'Roles Management', href: '/roles-management', icon: UserCog, permission: 'roles.view' },
    { name: 'Audit Logs', href: '/audit-logs', icon: UserCog, permission: 'audit.view' },
    { name: 'Settings', href: '/settings', icon: Settings, permission: 'settings.view' },
  ];

  // Filter navigation based on permissions from backend
  const filteredNavigation = navigation.filter(
    item => hasPermission(item.permission)
  );

  const isActive = (href: string) => location.pathname === href;

  return (
    <div className="min-h-screen bg-background">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col bg-background text-foreground transition-all duration-300 ease-in-out",
          isMobile
            ? (sidebarCollapsed ? "w-64 -translate-x-full" : "w-64")
            : (sidebarCollapsed ? "w-16" : "w-64")
        )}
      >
        <div
          className={cn(
            "flex items-center justify-center bg-background border-b border-border transition-all duration-300",
            sidebarCollapsed ? "h-16 px-2" : "h-20 px-6"
          )}
        >
          <Link to="/dashboard" className="flex items-center justify-center w-full">
            <div className={cn(
              " flex items-center justify-center",
              sidebarCollapsed ? "w-10 h-10" : "w-20 h-20"
            )}>
              <img
                src={sisgainLogo}
                alt="SISGAIN"
                className={cn(
                  "w-auto object-contain transition-all duration-300 filter drop-shadow-sm",
                  sidebarCollapsed ? "h-6" : "h-8"
                )}
                style={{
                  filter: 'brightness(1.05) contrast(1.1) saturate(1.1)'
                }}
              />
            </div>
          </Link>
          {isMobile && !sidebarCollapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarCollapsed(true)}
              className="text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            >
              <X className="h-5 w-5" />
            </Button>
          )}
        </div>

        <nav className={cn(
          "flex-1 overflow-y-auto space-y-1 transition-all duration-300",
          sidebarCollapsed ? "p-2" : "p-4"
        )}>
          {filteredNavigation.map((item) => {
            const Icon = item.icon;
            const isChatItem = item.name === 'Chat';

            return (
              <Link
                key={item.name}
                to={item.href}
                onClick={() => {
                  // Auto-hide sidebar on mobile when navigation link is clicked
                  if (isMobile) {
                    setSidebarCollapsed(true);
                  }
                }}
                className={cn(
                  "flex items-center rounded-lg transition-all duration-300 group relative",
                  sidebarCollapsed ? "px-2 py-3 justify-center" : "space-x-3 px-3 py-2.5",
                  isActive(item.href)
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
                title={sidebarCollapsed ? item.name : undefined}
              >
                <Icon className="h-5 w-5 flex-shrink-0" />
                <span className={cn(
                  "font-medium transition-all duration-300 overflow-hidden",
                  sidebarCollapsed
                    ? "w-0 opacity-0"
                    : "w-auto opacity-100"
                )}>
                  {item.name}
                </span>

                {/* Tooltip for collapsed state */}
                {sidebarCollapsed && (
                  <div className="absolute left-full ml-2 px-2 py-1 bg-popover text-popover-foreground text-sm rounded shadow-md opacity-0 group-hover:opacity-100 transition-opacity duration-200 whitespace-nowrap z-50 border">
                    {item.name}
                  </div>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Version info at bottom of sidebar */}
        <div className={cn(
          "flex-shrink-0 border-t border-border bg-background/50 backdrop-blur-sm",
          sidebarCollapsed ? "p-2" : "p-4"
        )}>
          <div className={cn(
            "text-center",
            sidebarCollapsed ? "text-xs" : "text-sm"
          )}>
            <span className="text-muted-foreground font-medium">Version 1.0</span>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className={cn(
        "transition-all duration-300 ease-in-out",
        isMobile ? "pl-0" : (sidebarCollapsed ? "lg:pl-16" : "lg:pl-64")
      )}>
        {/* Header */}
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b bg-background px-4 sm:px-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => isMobile ? setSidebarCollapsed(false) : setSidebarCollapsed(!sidebarCollapsed)}
            className="transition-transform duration-200 hover:scale-105"
          >
            <Menu className={cn(
              "h-5 w-5 transition-transform duration-200",
              (!isMobile && sidebarCollapsed) ? "rotate-90" : "rotate-0"
            )} />
          </Button>

          <div className="flex items-center space-x-2 sm:space-x-4">
            <AlertButton onClick={() => setShowAlertDialog(true)} />
            <NotificationBell />
            <ThemeToggle />
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigate('/chat')}
              className="relative"
            >
              <MessageSquare className="h-4 w-4" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center space-x-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback>
                      {user?.name?.split(' ').map(n => n[0]).join('') || 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden md:inline-block">{user?.name || 'User'}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>My Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => {
                  navigate('/profile');
                  if (isMobile) setSidebarCollapsed(true);
                }}>
                  <UserCog className="mr-2 h-4 w-4" />
                  Profile Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => {
                  handleLogout();
                  if (isMobile) setSidebarCollapsed(true);
                }}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Alert Banner */}
        <AlertBanner
          showDialog={showAlertDialog}
          onDialogClose={() => setShowAlertDialog(false)}
        />

        {/* Page content */}
        <main className="p-4 sm:p-6">
          <Outlet />
        </main>
      </div>

      {/* Mobile overlay */}
      {isMobile && !sidebarCollapsed && (
        <div
          className="fixed inset-0 z-40 bg-black/50"
          onClick={() => setSidebarCollapsed(true)}
        />
      )}

      {/* Login loader overlay - persists for 3 seconds after navigation */}
      {showLoginLoader && createPortal(
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[9999] flex items-center justify-center">
          <div className="text-center space-y-6 p-8">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto animate-in fade-in zoom-in duration-300" />
            <h2 className="text-2xl font-bold text-white animate-in fade-in slide-in-from-bottom-4 duration-300">
              Login Successful!
            </h2>
            <p className="text-white/80 animate-in fade-in slide-in-from-bottom-4 duration-300 delay-75">
              Loading dashboard...
            </p>
            <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto mt-4"></div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default DashboardLayout;