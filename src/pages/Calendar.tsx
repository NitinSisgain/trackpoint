import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, Edit, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import api from '@/lib/api';
import { getCurrentUser } from '@/lib/mockData';
import { ConfirmationDialog, useConfirmationDialog } from '@/components/ConfirmationDialog';

const Calendar = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const confirmationDialog = useConfirmationDialog();
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isDateEventsDialogOpen, setIsDateEventsDialogOpen] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState('');

  const [newEvent, setNewEvent] = useState({
    title: '',
    description: '',
    date: new Date() as Date,
    startTime: '',
    endTime: '',
    eventType: 'meeting',
    status: 'upcoming',
    location: '',
    meetingLink: '',
    emailRecipients: [] as string[],
    manualEmails: '' as string,
  });

  const [editEvent, setEditEvent] = useState({
    title: '',
    description: '',
    date: new Date() as Date,
    startTime: '',
    endTime: '',
    eventType: 'meeting',
    status: 'upcoming',
    location: '',
    meetingLink: '',
    emailRecipients: [] as string[],
    manualEmails: '' as string,
  });

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const daysInMonth = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth() + 1,
    0
  ).getDate();

  const firstDayOfMonth = new Date(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    1
  ).getDay();

  const previousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const startOfMonth = useMemo(
    () => new Date(currentDate.getFullYear(), currentDate.getMonth(), 1),
    [currentDate],
  );
  const endOfMonth = useMemo(
    () => new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0, 23, 59, 59),
    [currentDate],
  );

  const loadEvents = async () => {
    try {
      setLoading(true);
      const from = startOfMonth.toISOString();
      const to = endOfMonth.toISOString();
      const response = await api.getCalendarEvents({ from, to, limit: 500 });
      if (response.success && Array.isArray(response.data)) {
        // Map API events to local shape with Date objects and filter out completed events
        const mapped = response.data
          .filter((e: any) => e.status !== 'completed') // Filter out completed events
          .map((e: any) => ({
            ...e,
            id: e._id,
            date: new Date(e.date),
          }));
        setEvents(mapped);
      }
    } catch (error: any) {
      console.error('Failed to fetch calendar events', error);
      toast.error(error.message || 'Failed to fetch calendar events');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startOfMonth.getTime(), endOfMonth.getTime()]);

  // Load users for email selection
  useEffect(() => {
    const loadUsers = async () => {
      try {
        const response = await api.getUsers();
        if (response.success && Array.isArray(response.data)) {
          setUsers(response.data);
        }
      } catch (error) {
        console.error('Failed to load users:', error);
      }
    };
    loadUsers();
  }, []);

  const getEventsForDay = (day: number) => {
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    return events.filter(
      (event) =>
        event.date.getDate() === date.getDate() &&
        event.date.getMonth() === date.getMonth() &&
        event.date.getFullYear() === date.getFullYear()
    );
  };

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((e) => e.date >= new Date())
        .sort((a, b) => a.date.getTime() - b.date.getTime())
        .slice(0, 5),
    [events],
  );

  const resetNewEvent = () => {
    setNewEvent({
      title: '',
      description: '',
      date: new Date(),
      startTime: '',
      endTime: '',
      eventType: 'meeting',
      status: 'upcoming',
      location: '',
      meetingLink: '',
      emailRecipients: [],
      manualEmails: '',
    });
    setUserSearchQuery('');
  };

  const handleAddEvent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setLoading(true);
      // Process manual emails
      let allEmailRecipients = [...newEvent.emailRecipients];
      if (newEvent.manualEmails) {
        const manualEmailList = newEvent.manualEmails
          .split(/[,;]/)
          .map(email => email.trim())
          .filter(email => email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
        allEmailRecipients = [...allEmailRecipients, ...manualEmailList];
      }

      const payload = {
        title: newEvent.title,
        description: newEvent.description || undefined,
        date: newEvent.date.toISOString(),
        startTime: newEvent.startTime || undefined,
        endTime: newEvent.endTime || undefined,
        eventType: newEvent.eventType,
        status: newEvent.status,
        location: newEvent.location || undefined,
        meetingLink: newEvent.meetingLink || undefined,
        emailRecipients: newEvent.eventType === 'meeting' && allEmailRecipients.length > 0
          ? allEmailRecipients
          : undefined,
      };

      console.log('🎯 Creating meeting event with payload:', payload);
      console.log('📧 Email recipients to send:', allEmailRecipients);

      const response = await api.createCalendarEvent(payload);
      if (response.success) {
        toast.success('Event added successfully');
        setIsAddDialogOpen(false);
        resetNewEvent();
        await loadEvents();
      } else {
        toast.error(response.message || 'Failed to add event');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to add event');
    } finally {
      setLoading(false);
    }
  };

  const openEditEvent = (event: any) => {
    setSelectedEvent(event);
    setEditEvent({
      title: event.title,
      description: event.description || '',
      date: new Date(event.date),
      startTime: event.startTime || '',
      endTime: event.endTime || '',
      eventType: event.eventType || 'meeting',
      status: event.status || 'upcoming',
      location: event.location || '',
      meetingLink: event.meetingLink || '',
      emailRecipients: event.attendees ? event.attendees.map((attendee: any) => attendee._id) : [],
      manualEmails: '', // Manual emails cannot be prefetched since they're not stored
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateEvent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedEvent) return;
    try {
      setLoading(true);
      // Process manual emails for edit
      let allEmailRecipients = [...editEvent.emailRecipients];
      if (editEvent.manualEmails) {
        const manualEmailList = editEvent.manualEmails
          .split(/[,;]/)
          .map(email => email.trim())
          .filter(email => email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
        allEmailRecipients = [...allEmailRecipients, ...manualEmailList];
      }

      const payload: any = {
        title: editEvent.title,
        description: editEvent.description || undefined,
        date: editEvent.date.toISOString(),
        startTime: editEvent.startTime || undefined,
        endTime: editEvent.endTime || undefined,
        eventType: editEvent.eventType,
        status: editEvent.status,
        location: editEvent.location || undefined,
        meetingLink: editEvent.meetingLink || undefined,
        emailRecipients: editEvent.eventType === 'meeting' && allEmailRecipients.length > 0
          ? allEmailRecipients
          : undefined,
      };
      const response = await api.updateCalendarEvent(selectedEvent.id || selectedEvent._id, payload);
      if (response.success) {
        toast.success('Event updated successfully');
        setIsEditDialogOpen(false);
        setSelectedEvent(null);
        await loadEvents();
      } else {
        toast.error(response.message || 'Failed to update event');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update event');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEvent = async (eventId: string, eventTitle: string) => {
    confirmationDialog.openDialog({
      title: 'Delete Event',
      description: `Are you sure you want to delete "${eventTitle}"? This action cannot be undone.`,
      confirmText: 'Delete Event',
      cancelText: 'Cancel',
      type: 'danger',
      onConfirm: async () => {
        try {
          setLoading(true);
          const response = await api.deleteCalendarEvent(eventId);
          if (response.success) {
            toast.success('Event deleted successfully');
            await loadEvents();
          } else {
            toast.error(response.message || 'Failed to delete event');
          }
        } catch (error: any) {
          toast.error(error.message || 'Failed to delete event');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const handleDateClick = (day: number) => {
    const clickedDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    setSelectedDate(clickedDate);
    setIsDateEventsDialogOpen(true);
  };

  const getEventsForSelectedDate = () => {
    if (!selectedDate) return [];

    return events.filter((event) => {
      const eventDate = new Date(event.date);
      return (
        eventDate.getDate() === selectedDate.getDate() &&
        eventDate.getMonth() === selectedDate.getMonth() &&
        eventDate.getFullYear() === selectedDate.getFullYear()
      );
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Calendar</h1>
          <p className="text-muted-foreground mt-1">
            Schedule and track important dates
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Event
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add Event</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddEvent} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="event_title">Title *</Label>
                <Input
                  id="event_title"
                  required
                  value={newEvent.title}
                  onChange={(e) => setNewEvent(prev => ({ ...prev, title: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="event_date">Date *</Label>
                <Input
                  id="event_date"
                  type="date"
                  required
                  value={newEvent.date.toISOString().slice(0, 10)}
                  onChange={(e) =>
                    setNewEvent(prev => ({
                      ...prev,
                      date: new Date(e.target.value || new Date()),
                    }))
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="event_start">Start Time</Label>
                  <Input
                    id="event_start"
                    type="time"
                    value={newEvent.startTime}
                    onChange={(e) => setNewEvent(prev => ({ ...prev, startTime: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="event_end">End Time</Label>
                  <Input
                    id="event_end"
                    type="time"
                    value={newEvent.endTime}
                    onChange={(e) => setNewEvent(prev => ({ ...prev, endTime: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="event_type">Type</Label>
                  <Select
                    value={newEvent.eventType}
                    onValueChange={(v) => setNewEvent(prev => ({ ...prev, eventType: v }))}
                  >
                    <SelectTrigger id="event_type">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="meeting">Meeting</SelectItem>
                      <SelectItem value="lead_followup">Lead Follow-up</SelectItem>
                      <SelectItem value="project_deadline">Project Deadline</SelectItem>
                      <SelectItem value="task_due">Task Due</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="event_status">Status</Label>
                  <Select
                    value={newEvent.status}
                    onValueChange={(v) => setNewEvent(prev => ({ ...prev, status: v }))}
                  >
                    <SelectTrigger id="event_status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="upcoming">Upcoming</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="event_location">Location</Label>
                <Input
                  id="event_location"
                  value={newEvent.location}
                  onChange={(e) => setNewEvent(prev => ({ ...prev, location: e.target.value }))}
                />
              </div>
              {newEvent.eventType === 'meeting' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="event_meeting_link">Meeting Link</Label>
                    <Input
                      id="event_meeting_link"
                      type="url"
                      placeholder="https://meet.google.com/..."
                      value={newEvent.meetingLink}
                      onChange={(e) => setNewEvent(prev => ({ ...prev, meetingLink: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Send Email Invitations To</Label>
                    <p className="text-xs text-muted-foreground mb-2">
                      Select users to send meeting invitation emails (your email will be primary, others as BCC)
                    </p>
                    <Input
                      placeholder="Search users..."
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      className="mb-2"
                    />
                    <ScrollArea className="h-40 border rounded-lg p-2">
                      <div className="space-y-2">
                        {users
                          .filter(user => {
                            const currentUser = getCurrentUser();
                            const currentUserId = (currentUser as any)?._id || (currentUser as any)?.id;
                            return user._id !== currentUserId &&
                            (userSearchQuery === '' || 
                             user.name?.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
                             user.email?.toLowerCase().includes(userSearchQuery.toLowerCase()));
                          })
                          .map((user) => {
                            const isSelected = newEvent.emailRecipients.includes(user._id);
                            return (
                              <label
                                key={user._id}
                                className="flex items-center gap-2 p-2 hover:bg-accent rounded cursor-pointer"
                              >
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={(checked) => {
                                    if (checked) {
                                      setNewEvent(prev => ({
                                        ...prev,
                                        emailRecipients: [...prev.emailRecipients, user._id]
                                      }));
                                    } else {
                                      setNewEvent(prev => ({
                                        ...prev,
                                        emailRecipients: prev.emailRecipients.filter(id => id !== user._id)
                                      }));
                                    }
                                  }}
                                />
                                <Avatar className="h-6 w-6">
                                  <AvatarImage src={user.avatarUrl} />
                                  <AvatarFallback className="text-xs">
                                    {user.name?.split(' ').map((n: string) => n[0]).join('') || 'U'}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1">
                                  <p className="text-sm font-medium">{user.name}</p>
                                  <p className="text-xs text-muted-foreground">{user.email}</p>
                                </div>
                              </label>
                            );
                          })}
                      </div>
                    </ScrollArea>
                    {newEvent.emailRecipients.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {newEvent.emailRecipients.map((userId) => {
                          const user = users.find(u => u._id === userId);
                          if (!user) return null;
                          return (
                            <Badge key={userId} variant="secondary" className="flex items-center gap-1">
                              {user.name}
                              <X
                                className="h-3 w-3 cursor-pointer"
                                onClick={() => {
                                  setNewEvent(prev => ({
                                    ...prev,
                                    emailRecipients: prev.emailRecipients.filter(id => id !== userId)
                                  }));
                                }}
                              />
                            </Badge>
                          );
                        })}
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="manual_emails">Additional Email Addresses</Label>
                      <Input
                        id="manual_emails"
                        type="email"
                        multiple
                        placeholder="Enter additional email addresses (comma or semicolon separated)"
                        value={newEvent.manualEmails}
                        onChange={(e) => setNewEvent(prev => ({ ...prev, manualEmails: e.target.value }))}
                      />
                      <p className="text-xs text-muted-foreground">
                        Add email addresses of people not in the system. Separate multiple emails with commas or semicolons.
                      </p>
                    </div>
                  </div>
                </>
              )}
              <div className="space-y-2">
                <Label htmlFor="event_description">Description</Label>
                <Textarea
                  id="event_description"
                  rows={3}
                  value={newEvent.description}
                  onChange={(e) => setNewEvent(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Saving...' : 'Add Event'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
              </CardTitle>
              <div className="flex gap-2">
                <Button variant="outline" size="icon" onClick={previousMonth}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="icon" onClick={nextMonth}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <div key={day} className="text-center text-sm font-medium text-muted-foreground p-2">
                  {day}
                </div>
              ))}
              
              {Array.from({ length: firstDayOfMonth }).map((_, index) => (
                <div key={`empty-${index}`} className="p-2" />
              ))}
              
              {Array.from({ length: daysInMonth }).map((_, index) => {
                const day = index + 1;
                const dayEvents = getEventsForDay(day);
                const isToday =
                  day === new Date().getDate() &&
                  currentDate.getMonth() === new Date().getMonth() &&
                  currentDate.getFullYear() === new Date().getFullYear();

                return (
                  <div
                    key={day}
                    className={`min-h-[60px] sm:min-h-[80px] p-2 border rounded-lg ${
                      isToday
                        ? 'bg-primary/5 border-primary'
                        : dayEvents.length > 0
                        ? 'bg-muted/30 hover:bg-muted/50 border-muted-foreground/20'
                        : 'hover:bg-muted/30'
                    } cursor-pointer transition-all duration-200 hover:shadow-sm active:scale-95`}
                    onClick={() => handleDateClick(day)}
                    title={`${dayEvents.length} event${dayEvents.length !== 1 ? 's' : ''} on this date`}
                  >
                    <div className={`text-sm font-medium mb-1 ${isToday ? 'text-primary' : ''}`}>
                      {day}
                    </div>
                    <div className="space-y-1">
                      {dayEvents.slice(0, 2).map((event) => (
                        <div
                          key={event.id}
                          className={`text-xs p-1 rounded truncate ${
                            event.eventType === 'meeting'
                              ? 'bg-primary/10 text-primary'
                              : event.eventType === 'project_deadline' || event.eventType === 'task_due'
                              ? 'bg-destructive/10 text-destructive'
                              : 'bg-success/10 text-success'
                          }`}
                          onClick={() => openEditEvent(event)}
                        >
                          {event.title}
                        </div>
                      ))}
                      {dayEvents.length > 2 && (
                        <div className="text-xs text-muted-foreground">
                          +{dayEvents.length - 2} more
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Events</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {upcomingEvents.map((event) => (
                <div key={event.id} className="space-y-2 pb-4 border-b last:border-0">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <p className="font-medium text-sm">{event.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {event.date.toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <Badge variant={event.eventType === 'meeting' ? 'default' : 'secondary'}>
                        {event.eventType?.replace('_', ' ') || 'other'}
                      </Badge>
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => openEditEvent(event)}
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() => handleDeleteEvent(event.id || event._id, event.title)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {upcomingEvents.length === 0 && (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No upcoming events
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Edit Event Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Event</DialogTitle>
          </DialogHeader>
          {selectedEvent && (
            <form onSubmit={handleUpdateEvent} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit_event_title">Title *</Label>
                <Input
                  id="edit_event_title"
                  required
                  value={editEvent.title}
                  onChange={(e) => setEditEvent(prev => ({ ...prev, title: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_event_date">Date *</Label>
                <Input
                  id="edit_event_date"
                  type="date"
                  required
                  value={editEvent.date.toISOString().slice(0, 10)}
                  onChange={(e) =>
                    setEditEvent(prev => ({
                      ...prev,
                      date: new Date(e.target.value || new Date()),
                    }))
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_event_start">Start Time</Label>
                  <Input
                    id="edit_event_start"
                    type="time"
                    value={editEvent.startTime}
                    onChange={(e) => setEditEvent(prev => ({ ...prev, startTime: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit_event_end">End Time</Label>
                  <Input
                    id="edit_event_end"
                    type="time"
                    value={editEvent.endTime}
                    onChange={(e) => setEditEvent(prev => ({ ...prev, endTime: e.target.value }))}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_event_type">Type</Label>
                  <Select
                    value={editEvent.eventType}
                    onValueChange={(v) => setEditEvent(prev => ({ ...prev, eventType: v }))}
                  >
                    <SelectTrigger id="edit_event_type">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="meeting">Meeting</SelectItem>
                      <SelectItem value="lead_followup">Lead Follow-up</SelectItem>
                      <SelectItem value="project_deadline">Project Deadline</SelectItem>
                      <SelectItem value="task_due">Task Due</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit_event_status">Status</Label>
                  <Select
                    value={editEvent.status}
                    onValueChange={(v) => setEditEvent(prev => ({ ...prev, status: v }))}
                  >
                    <SelectTrigger id="edit_event_status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="upcoming">Upcoming</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit_event_location">Location</Label>
                <Input
                  id="edit_event_location"
                  value={editEvent.location}
                  onChange={(e) => setEditEvent(prev => ({ ...prev, location: e.target.value }))}
                />
              </div>
              {editEvent.eventType === 'meeting' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="edit_event_meeting_link">Meeting Link</Label>
                    <Input
                      id="edit_event_meeting_link"
                      type="url"
                      placeholder="https://meet.google.com/..."
                      value={editEvent.meetingLink}
                      onChange={(e) => setEditEvent(prev => ({ ...prev, meetingLink: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Send Email Invitations To</Label>
                    <p className="text-xs text-muted-foreground mb-2">
                      Select users to send meeting invitation emails (your email will be primary, others as BCC)
                    </p>
                    <Input
                      placeholder="Search users..."
                      value={userSearchQuery}
                      onChange={(e) => setUserSearchQuery(e.target.value)}
                      className="mb-2"
                    />
                    <ScrollArea className="h-40 border rounded-lg p-2">
                      <div className="space-y-2">
                        {users
                          .filter(user => {
                            const currentUser = getCurrentUser();
                            const currentUserId = (currentUser as any)?._id || (currentUser as any)?.id;
                            return user._id !== currentUserId &&
                            (userSearchQuery === '' ||
                             user.name?.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
                             user.email?.toLowerCase().includes(userSearchQuery.toLowerCase()));
                          })
                          .map((user) => {
                            const isSelected = editEvent.emailRecipients.includes(user._id);
                            return (
                              <label
                                key={user._id}
                                className="flex items-center gap-2 p-2 hover:bg-accent rounded cursor-pointer"
                              >
                                <Checkbox
                                  checked={isSelected}
                                  onCheckedChange={(checked) => {
                                    if (checked) {
                                      setEditEvent(prev => ({
                                        ...prev,
                                        emailRecipients: [...prev.emailRecipients, user._id]
                                      }));
                                    } else {
                                      setEditEvent(prev => ({
                                        ...prev,
                                        emailRecipients: prev.emailRecipients.filter(id => id !== user._id)
                                      }));
                                    }
                                  }}
                                />
                                <Avatar className="h-6 w-6">
                                  <AvatarImage src={user.avatarUrl} />
                                  <AvatarFallback className="text-xs">
                                    {user.name?.split(' ').map((n: string) => n[0]).join('') || 'U'}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1">
                                  <p className="text-sm font-medium">{user.name}</p>
                                  <p className="text-xs text-muted-foreground">{user.email}</p>
                                </div>
                              </label>
                            );
                          })}
                      </div>
                    </ScrollArea>
                    {editEvent.emailRecipients.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {editEvent.emailRecipients.map((userId) => {
                          const user = users.find(u => u._id === userId);
                          if (!user) return null;
                          return (
                            <Badge key={userId} variant="secondary" className="flex items-center gap-1">
                              {user.name}
                              <X
                                className="h-3 w-3 cursor-pointer"
                                onClick={() => {
                                  setEditEvent(prev => ({
                                    ...prev,
                                    emailRecipients: prev.emailRecipients.filter(id => id !== userId)
                                  }));
                                }}
                              />
                            </Badge>
                          );
                        })}
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="edit_manual_emails">Additional Email Addresses</Label>
                      <Input
                        id="edit_manual_emails"
                        type="email"
                        multiple
                        placeholder="Enter additional email addresses (comma or semicolon separated)"
                        value={editEvent.manualEmails}
                        onChange={(e) => setEditEvent(prev => ({ ...prev, manualEmails: e.target.value }))}
                      />
                      <p className="text-xs text-muted-foreground">
                        Add email addresses of people not in the system. Separate multiple emails with commas or semicolons.
                      </p>
                    </div>
                  </div>
                </>
              )}
              <div className="space-y-2">
                <Label htmlFor="edit_event_description">Description</Label>
                <Textarea
                  id="edit_event_description"
                  rows={3}
                  value={editEvent.description}
                  onChange={(e) => setEditEvent(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>
              <div className="flex justify-between gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive border-destructive"
                  onClick={() => selectedEvent && handleDeleteEvent(selectedEvent.id || selectedEvent._id, selectedEvent.title)}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={loading}>
                    {loading ? 'Saving...' : 'Update Event'}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Date Events Dialog */}
      <Dialog open={isDateEventsDialogOpen} onOpenChange={setIsDateEventsDialogOpen}>
        <DialogContent className="max-w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Events for {selectedDate?.toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {getEventsForSelectedDate().length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No events scheduled for this date.</p>
                <Button
                  className="mt-4"
                  onClick={() => {
                    setIsDateEventsDialogOpen(false);
                    setIsAddDialogOpen(true);
                    if (selectedDate) {
                      setNewEvent(prev => ({ ...prev, date: selectedDate }));
                    }
                  }}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Event
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {getEventsForSelectedDate().map((event) => (
                  <Card key={event.id} className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{event.title}</h3>
                          <Badge
                            variant={
                              event.eventType === 'meeting' ? 'default' :
                              event.eventType === 'project_deadline' || event.eventType === 'task_due' ? 'destructive' :
                              'secondary'
                            }
                          >
                            {event.eventType?.replace('_', ' ') || 'other'}
                          </Badge>
                          <Badge variant="outline">
                            {event.status}
                          </Badge>
                        </div>

                        {event.description && (
                          <p className="text-sm text-muted-foreground">{event.description}</p>
                        )}

                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          {event.startTime && event.endTime && (
                            <span>🕐 {event.startTime} - {event.endTime}</span>
                          )}
                          {event.location && (
                            <span>📍 {event.location}</span>
                          )}
                          {event.meetingLink && event.eventType === 'meeting' && (
                            <a
                              href={event.meetingLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800 underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              🔗 Join Meeting
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setIsDateEventsDialogOpen(false);
                            openEditEvent(event);
                          }}
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDeleteEvent(event.id || event._id, event.title)}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}

                <div className="flex justify-center pt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsDateEventsDialogOpen(false);
                      setIsAddDialogOpen(true);
                      if (selectedDate) {
                        setNewEvent(prev => ({ ...prev, date: selectedDate }));
                      }
                    }}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Another Event
                  </Button>
                </div>
              </div>
            )}
          </div>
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

export default Calendar;