import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, X, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import api from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';

// Separate component for the navbar alert button
export const AlertButton = ({ onClick }: { onClick: () => void }) => {
  const [alerts, setAlerts] = useState<AlertsData | null>(null);

  const loadAlerts = async () => {
    try {
      const res = await api.getAlerts();
      if (res.success && res.data) {
        setAlerts(res.data);
      }
    } catch (error: any) {
      console.error('Failed to load alerts for button', error);
    }
  };

  useEffect(() => {
    loadAlerts();

    // Refresh alerts every 5 minutes
    const interval = setInterval(loadAlerts, 5 * 60 * 1000);

    // Listen for socket updates
    try {
      const socket = getSocket();
      const handler = (notif: any) => {
        if (notif?.type && (
          notif.type === 'task_assigned' ||
          notif.type === 'task_updated' ||
          notif.type === 'task_created' ||
          notif.type === 'lead_updated' ||
          notif.type === 'lead_created'
        )) {
          loadAlerts();
        }
      };
      socket.on('notification:new', handler);
      socket.on('task:updated', handler);
      socket.on('lead:updated', handler);

      return () => {
        clearInterval(interval);
        socket.off('notification:new', handler);
        socket.off('task:updated', handler);
        socket.off('lead:updated', handler);
      };
    } catch (e) {
      console.error('Socket init error (alert button):', e);
      return () => clearInterval(interval);
    }
  }, []);

  if (!alerts || alerts.summary.totalAlerts === 0) {
    return null;
  }

  return (
    <Button
      variant="outline"
      onClick={onClick}
      className={`relative transition-all duration-300 bg-red-50 border-red-300 hover:bg-red-100 text-red-700 shadow-lg hover:shadow-xl ${
        alerts.summary.totalMissed > 0
          ? 'shadow-red-200/50'
          : alerts.summary.totalToday > 0
          ? 'shadow-orange-200/50'
          : 'shadow-blue-200/50'
      }`}
      title={`Alerts: ${alerts.summary.totalAlerts} items`}
    >
      <AlertTriangle className="h-4 w-4 mr-2" />
      <span className="text-sm font-medium">Alerts</span>
      <span className="ml-2 bg-red-600 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center font-bold">
        {alerts.summary.totalAlerts > 9 ? '9+' : alerts.summary.totalAlerts}
      </span>
    </Button>
  );
};

interface AlertItem {
  id: string;
  type: 'task' | 'followup';
  title?: string;
  clientName?: string;
  contactName?: string;
  dueDate?: string;
  followupDate?: string;
  priority?: string;
  status?: string;
  daysOverdue?: number;
  daysUntilDue?: number;
  project?: { id: string; name: string; code: string } | null;
  assignee?: { id: string; name: string } | null;
  assignedTo?: { id: string; name: string } | null;
}

interface AlertsData {
  missed: { tasks: AlertItem[]; followups: AlertItem[]; total: number };
  today: { tasks: AlertItem[]; followups: AlertItem[]; total: number };
  upcoming: { tasks: AlertItem[]; followups: AlertItem[]; total: number };
  summary: { totalMissed: number; totalToday: number; totalUpcoming: number; totalAlerts: number };
}

export const AlertBanner = ({ showDialog: externalShowDialog, onDialogClose }: {
  showDialog?: boolean;
  onDialogClose?: () => void;
} = {}) => {
  const [alerts, setAlerts] = useState<AlertsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [showDialog, setShowDialog] = useState(externalShowDialog || false);
  const [hasShownDialogOnLogin, setHasShownDialogOnLogin] = useState(false);
  const navigate = useNavigate();

  const loadAlerts = async () => {
    try {
      setLoading(true);
      const res = await api.getAlerts();
      if (res.success && res.data) {
        setAlerts(res.data);
        // Show dialog only once on login if there are alerts and dialog hasn't been shown on login
        // Only do this if not controlled externally
        if (res.data.summary.totalAlerts > 0 && !hasShownDialogOnLogin && externalShowDialog === undefined) {
          setShowDialog(true);
          setHasShownDialogOnLogin(true);
        }
      }
    } catch (error: any) {
      console.error('Failed to load alerts', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();

    // Refresh alerts every 5 minutes
    const interval = setInterval(loadAlerts, 5 * 60 * 1000);

    // Listen for socket updates
    try {
      const socket = getSocket();
      const handler = (notif: any) => {
        if (notif?.type && (
          notif.type === 'task_assigned' ||
          notif.type === 'task_updated' ||
          notif.type === 'task_created' ||
          notif.type === 'lead_updated' ||
          notif.type === 'lead_created'
        )) {
          // Refresh alerts when tasks or leads are updated
          loadAlerts();
        }
      };
      socket.on('notification:new', handler);
      socket.on('task:updated', handler);
      socket.on('lead:updated', handler);

      return () => {
        clearInterval(interval);
        socket.off('notification:new', handler);
        socket.off('task:updated', handler);
        socket.off('lead:updated', handler);
      };
    } catch (e) {
      console.error('Socket init error (alerts):', e);
      return () => clearInterval(interval);
    }
  }, []);

  if (!alerts || alerts.summary.totalAlerts === 0) {
    return null;
  }


  const handleNavigate = (item: AlertItem) => {
    // Close the dialog when clicked
    if (onDialogClose) {
      onDialogClose();
    } else {
      setShowDialog(false);
    }

    if (item.type === 'task') {
      navigate(`/tasks`);
    } else if (item.type === 'followup') {
      navigate(`/leads`);
    }
  };

  const renderAlertItem = (item: AlertItem, variant: 'missed' | 'today' | 'upcoming') => {
    const isMissed = variant === 'missed';
    const isToday = variant === 'today';
    const isUpcoming = variant === 'upcoming';

    if (item.type === 'task') {
      return (
        <div
          key={`task-${item.id}`}
          className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 cursor-pointer transition-colors"
          onClick={() => handleNavigate(item)}
        >
          <div className="mt-0.5">
            {isMissed && <AlertTriangle className="h-4 w-4 text-destructive" />}
            {isToday && <Clock className="h-4 w-4 text-orange-500" />}
            {isUpcoming && <Clock className="h-4 w-4 text-blue-500" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-medium text-sm">{item.title}</p>
              {item.priority && (
                <span className={`text-xs px-1.5 py-0.5 rounded ${
                  item.priority === 'urgent' ? 'bg-red-100 text-red-700' :
                  item.priority === 'high' ? 'bg-orange-100 text-orange-700' :
                  item.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' :
                  'bg-gray-100 text-gray-700'
                }`}>
                  {item.priority}
                </span>
              )}
            </div>
            {item.project && (
              <p className="text-xs text-muted-foreground mt-1">
                Project: {item.project.name} ({item.project.code})
              </p>
            )}
            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
              <span>Due: {new Date(item.dueDate!).toLocaleDateString()}</span>
              {isMissed && item.daysOverdue !== undefined && (
                <span className="text-destructive font-medium">
                  ({item.daysOverdue} day{item.daysOverdue !== 1 ? 's' : ''} overdue)
                </span>
              )}
              {isUpcoming && item.daysUntilDue !== undefined && (
                <span className="text-blue-600 font-medium">
                  (in {item.daysUntilDue} day{item.daysUntilDue !== 1 ? 's' : ''})
                </span>
              )}
            </div>
          </div>
        </div>
      );
    } else {
      return (
        <div
          key={`followup-${item.id}`}
          className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 cursor-pointer transition-colors"
          onClick={() => handleNavigate(item)}
        >
          <div className="mt-0.5">
            {isMissed && <AlertTriangle className="h-4 w-4 text-destructive" />}
            {isToday && <Clock className="h-4 w-4 text-orange-500" />}
            {isUpcoming && <Clock className="h-4 w-4 text-blue-500" />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="font-medium text-sm">Follow-up: {item.clientName}</p>
            </div>
            {item.contactName && (
              <p className="text-xs text-muted-foreground mt-1">
                Contact: {item.contactName}
              </p>
            )}
            <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
              <span>Follow-up: {new Date(item.followupDate!).toLocaleDateString()}</span>
              {isMissed && item.daysOverdue !== undefined && (
                <span className="text-destructive font-medium">
                  ({item.daysOverdue} day{item.daysOverdue !== 1 ? 's' : ''} overdue)
                </span>
              )}
              {isUpcoming && item.daysUntilDue !== undefined && (
                <span className="text-blue-600 font-medium">
                  (in {item.daysUntilDue} day{item.daysUntilDue !== 1 ? 's' : ''})
                </span>
              )}
            </div>
          </div>
        </div>
      );
    }
  };

  const handleCloseDialog = () => {
    if (onDialogClose) {
      onDialogClose();
    } else {
      setShowDialog(false);
    }
  };

  return (
    <>
      {/* Dialog Popup for Alerts - Always show when showDialog is true */}
      <Dialog open={externalShowDialog !== undefined ? externalShowDialog : showDialog} onOpenChange={(open) => {
        if (!open) {
          if (onDialogClose) {
            onDialogClose();
          } else {
            handleCloseDialog();
          }
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {alerts.summary.totalMissed > 0 && (
                  <AlertTriangle className="h-6 w-6 text-destructive" />
                )}
                {alerts.summary.totalMissed === 0 && alerts.summary.totalToday > 0 && (
                  <Clock className="h-6 w-6 text-orange-500" />
                )}
                {alerts.summary.totalMissed === 0 && alerts.summary.totalToday === 0 && (
                  <Clock className="h-6 w-6 text-blue-500" />
                )}
                <div>
                  <DialogTitle>
                    {alerts.summary.totalMissed > 0 && (
                      <span>
                        {alerts.summary.totalMissed} missed deadline{alerts.summary.totalMissed !== 1 ? 's' : ''}
                        {alerts.summary.totalToday > 0 && <span>, {alerts.summary.totalToday} due today</span>}
                        {alerts.summary.totalUpcoming > 0 && <span>, {alerts.summary.totalUpcoming} upcoming</span>}
                      </span>
                    )}
                    {alerts.summary.totalMissed === 0 && alerts.summary.totalToday > 0 && (
                      <span>
                        {alerts.summary.totalToday} due today
                        {alerts.summary.totalUpcoming > 0 && <span>, {alerts.summary.totalUpcoming} upcoming</span>}
                      </span>
                    )}
                    {alerts.summary.totalMissed === 0 && alerts.summary.totalToday === 0 && alerts.summary.totalUpcoming > 0 && (
                      <span>{alerts.summary.totalUpcoming} upcoming deadline{alerts.summary.totalUpcoming !== 1 ? 's' : ''}</span>
                    )}
                  </DialogTitle>
                  <DialogDescription className="mt-1">
                    {alerts.summary.totalMissed > 0 && 'Please complete these tasks/follow-ups ASAP!'}
                    {alerts.summary.totalMissed === 0 && alerts.summary.totalToday > 0 && 'These items are due today. Please complete them.'}
                    {alerts.summary.totalMissed === 0 && alerts.summary.totalToday === 0 && 'These items are coming up soon.'}
                  </DialogDescription>
                </div>
              </div>
            </div>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {alerts.missed.total > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-destructive mb-2">
                  Missed Deadlines ({alerts.missed.total})
                </h4>
                <div className="space-y-2">
                  {alerts.missed.tasks.map(item => renderAlertItem(item, 'missed'))}
                  {alerts.missed.followups.map(item => renderAlertItem(item, 'missed'))}
                </div>
              </div>
            )}

            {alerts.today.total > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-orange-600 mb-2">
                  Due Today ({alerts.today.total})
                </h4>
                <div className="space-y-2">
                  {alerts.today.tasks.map(item => renderAlertItem(item, 'today'))}
                  {alerts.today.followups.map(item => renderAlertItem(item, 'today'))}
                </div>
              </div>
            )}

            {alerts.upcoming.total > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-blue-600 mb-2">
                  Upcoming ({alerts.upcoming.total})
                </h4>
                <div className="space-y-2">
                  {alerts.upcoming.tasks.map(item => renderAlertItem(item, 'upcoming'))}
                  {alerts.upcoming.followups.map(item => renderAlertItem(item, 'upcoming'))}
                </div>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 mt-4 pt-4 border-t">
            <Button onClick={handleCloseDialog}>
              Got it
            </Button>
          </div>
        </DialogContent>
      </Dialog>

    </>
  );
};

