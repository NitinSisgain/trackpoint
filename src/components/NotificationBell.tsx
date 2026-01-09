import { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import api from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { toast } from 'sonner';

interface Notification {
  _id: string;
  title: string;
  message?: string;
  type?: string;
  entityType?: string;
  entityId?: string;
  read: boolean;
  createdAt: string;
}

export const NotificationBell = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const res = await api.getNotifications({ page: 1, limit: 20 });
      if (res.success && Array.isArray(res.data)) {
        setNotifications(res.data as Notification[]);
      }
    } catch (error: any) {
      console.error('Failed to load notifications', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();

    // Setup socket subscription
    try {
      const socket = getSocket();
      socket.on('notification:new', (notif: Notification) => {
        setNotifications((prev) => [notif, ...prev].slice(0, 50));
        // toast.info(notif.title, {
        //   description: notif.message,
        // });
      });

      return () => {
        socket.off('notification:new');
      };
    } catch (e) {
      console.error('Socket init error (notifications):', e);
    }
  }, []);

  const handleMarkRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      // Remove the notification from the list once it is marked as read
      setNotifications((prev) => prev.filter((n) => n._id !== id));
    } catch (error: any) {
      console.error('Failed to mark notification read', error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      // Clear all notifications locally after marking as read
      setNotifications([]);
    } catch (error: any) {
      console.error('Failed to mark all notifications read', error);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-destructive px-1 text-[0.65rem] font-semibold text-destructive-foreground">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>Notifications</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || loading}
          >
            <CheckCheck className="h-3 w-3 mr-1" />
            Mark all read
          </Button>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {notifications.length === 0 ? (
          <div className="py-6 text-center text-xs text-muted-foreground">
            No notifications
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            {notifications.map((n) => (
              <DropdownMenuItem
                key={n._id}
                className="flex items-start gap-2 py-2"
                onClick={() => !n.read && handleMarkRead(n._id)}
              >
                <div className="mt-1">
                  {!n.read ? (
                    <span className="inline-flex h-2 w-2 rounded-full bg-primary" />
                  ) : (
                    <Check className="h-3 w-3 text-muted-foreground" />
                  )}
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-xs font-semibold ${!n.read ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {n.title}
                    </p>
                    <span className="text-[0.65rem] text-muted-foreground">
                      {new Date(n.createdAt).toLocaleDateString()} {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  {n.message && (
                    <p className="text-[0.7rem] text-muted-foreground line-clamp-2">
                      {n.message}
                    </p>
                  )}
                </div>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};


