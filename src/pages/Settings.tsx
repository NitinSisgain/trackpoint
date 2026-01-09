import { useEffect, useState } from 'react';
import { Save, Bell, Lock, Users, Building, Database } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import api from '@/lib/api';

const Settings = () => {
  const [loading, setLoading] = useState(false);

  const [company, setCompany] = useState({
    companyName: '',
    industry: '',
    website: '',
    phone: '',
    address: '',
  });

  const [regional, setRegional] = useState({
    timezone: 'UTC',
    currency: 'USD ($)',
    language: 'English',
  });

  const [notifications, setNotifications] = useState({
    emailNotifications: true,
    leadUpdates: true,
    taskAssignments: true,
    projectMilestones: true,
    dailyDigest: false,
  });

  const [security, setSecurity] = useState({
    twoFactorAuth: false,
    sessionTimeoutMinutes: 30,
  });

  const [integrations, setIntegrations] = useState({
    databaseConnected: false,
    stripeConnected: false,
    emailServiceConnected: false,
  });

  const loadSettings = async () => {
    try {
      setLoading(true);
      const response = await api.getSettings();
      if (response.success && response.data) {
        const s = response.data;
        if (s.company) setCompany(prev => ({ ...prev, ...s.company }));
        if (s.regional) setRegional(prev => ({ ...prev, ...s.regional }));
        if (s.notifications) setNotifications(prev => ({ ...prev, ...s.notifications }));
        if (s.security) setSecurity(prev => ({ ...prev, ...s.security }));
        if (s.integrations) setIntegrations(prev => ({ ...prev, ...s.integrations }));
      }
    } catch (error: any) {
      console.error('Failed to load settings', error);
      toast.error(error.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const saveSettingsGroup = async (payload: any, successMessage: string) => {
    try {
      setLoading(true);
      const response = await api.updateSettings(payload);
      if (response.success) {
        toast.success(successMessage);
      } else {
        toast.error(response.message || 'Failed to save settings');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to save settings');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1">
          Manage your application preferences and configuration
        </p>
      </div>

      <Tabs defaultValue="general" className="space-y-6">
        <TabsList>
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
          <TabsTrigger value="team">Team</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
        </TabsList>

        {/* General (Company + Regional) */}
        <TabsContent value="general" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Building className="h-5 w-5" />
                <CardTitle>Company Information</CardTitle>
              </div>
              <CardDescription>Update your company details and branding</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="company_name">Company Name</Label>
                  <Input
                    id="company_name"
                    value={company.companyName}
                    onChange={(e) =>
                      setCompany(prev => ({ ...prev, companyName: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="industry">Industry</Label>
                  <Input
                    id="industry"
                    value={company.industry}
                    onChange={(e) =>
                      setCompany(prev => ({ ...prev, industry: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="website">Website</Label>
                  <Input
                    id="website"
                    value={company.website}
                    onChange={(e) =>
                      setCompany(prev => ({ ...prev, website: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone</Label>
                  <Input
                    id="phone"
                    value={company.phone}
                    onChange={(e) =>
                      setCompany(prev => ({ ...prev, phone: e.target.value }))
                    }
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Address</Label>
                <Input
                  id="address"
                  value={company.address}
                  onChange={(e) =>
                    setCompany(prev => ({ ...prev, address: e.target.value }))
                  }
                />
              </div>
              <Button
                onClick={() => saveSettingsGroup({ company }, 'Company settings saved')}
                disabled={loading}
              >
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Regional Settings</CardTitle>
              <CardDescription>
                Configure timezone, currency, and language preferences
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="timezone">Timezone</Label>
                  <Input
                    id="timezone"
                    value={regional.timezone}
                    onChange={(e) =>
                      setRegional(prev => ({ ...prev, timezone: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="currency">Currency</Label>
                  <Input
                    id="currency"
                    value={regional.currency}
                    onChange={(e) =>
                      setRegional(prev => ({ ...prev, currency: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="language">Language</Label>
                  <Input
                    id="language"
                    value={regional.language}
                    onChange={(e) =>
                      setRegional(prev => ({ ...prev, language: e.target.value }))
                    }
                  />
                </div>
              </div>
              <Button
                onClick={() => saveSettingsGroup({ regional }, 'Regional settings saved')}
                disabled={loading}
              >
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications */}
        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                <CardTitle>Notification Preferences</CardTitle>
              </div>
              <CardDescription>Choose how and when you want to be notified</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Email Notifications</Label>
                    <p className="text-sm text-muted-foreground">
                      Receive notifications via email
                    </p>
                  </div>
                  <Switch
                    checked={notifications.emailNotifications}
                    onCheckedChange={(checked) =>
                      setNotifications(prev => ({ ...prev, emailNotifications: !!checked }))
                    }
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Lead Updates</Label>
                    <p className="text-sm text-muted-foreground">
                      Notify when leads are updated or assigned
                    </p>
                  </div>
                  <Switch
                    checked={notifications.leadUpdates}
                    onCheckedChange={(checked) =>
                      setNotifications(prev => ({ ...prev, leadUpdates: !!checked }))
                    }
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Task Assignments</Label>
                    <p className="text-sm text-muted-foreground">
                      Notify when tasks are assigned to you
                    </p>
                  </div>
                  <Switch
                    checked={notifications.taskAssignments}
                    onCheckedChange={(checked) =>
                      setNotifications(prev => ({ ...prev, taskAssignments: !!checked }))
                    }
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Project Milestones</Label>
                    <p className="text-sm text-muted-foreground">
                      Notify on project milestone completions
                    </p>
                  </div>
                  <Switch
                    checked={notifications.projectMilestones}
                    onCheckedChange={(checked) =>
                      setNotifications(prev => ({ ...prev, projectMilestones: !!checked }))
                    }
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Daily Digest</Label>
                    <p className="text-sm text-muted-foreground">
                      Receive a daily summary of activities
                    </p>
                  </div>
                  <Switch
                    checked={notifications.dailyDigest}
                    onCheckedChange={(checked) =>
                      setNotifications(prev => ({ ...prev, dailyDigest: !!checked }))
                    }
                  />
                </div>
              </div>
              <Button
                onClick={() =>
                  saveSettingsGroup({ notifications }, 'Notification settings saved')
                }
                disabled={loading}
              >
                <Save className="h-4 w-4 mr-2" />
                Save Preferences
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security */}
        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Lock className="h-5 w-5" />
                <CardTitle>Security Settings</CardTitle>
              </div>
              <CardDescription>Manage your security and privacy settings</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Two-Factor Authentication</Label>
                    <p className="text-sm text-muted-foreground">
                      Add an extra layer of security
                    </p>
                  </div>
                  <Switch
                    checked={security.twoFactorAuth}
                    onCheckedChange={(checked) =>
                      setSecurity(prev => ({ ...prev, twoFactorAuth: !!checked }))
                    }
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Session Timeout</Label>
                    <p className="text-sm text-muted-foreground">
                      Auto-logout after {security.sessionTimeoutMinutes || 0} minutes of
                      inactivity
                    </p>
                  </div>
                  <Switch
                    checked={security.sessionTimeoutMinutes > 0}
                    onCheckedChange={(checked) =>
                      setSecurity(prev => ({
                        ...prev,
                        sessionTimeoutMinutes: checked
                          ? prev.sessionTimeoutMinutes || 30
                          : 0,
                      }))
                    }
                  />
                </div>
                <Separator />
                <div className="space-y-2">
                  <Label>Change Password</Label>
                  <div className="space-y-2 max-w-md">
                    <Input type="password" placeholder="Current password" />
                    <Input type="password" placeholder="New password" />
                    <Input type="password" placeholder="Confirm new password" />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Password change is handled by the auth module; this form is illustrative.
                  </p>
                </div>
              </div>
              <Button
                onClick={() =>
                  saveSettingsGroup(
                    { security },
                    'Security settings saved (password change handled elsewhere)',
                  )
                }
                disabled={loading}
              >
                <Save className="h-4 w-4 mr-2" />
                Update Security
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Team (informational for now) */}
        <TabsContent value="team" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                <CardTitle>Team Management</CardTitle>
              </div>
              <CardDescription>Manage team members and their permissions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Team management features are handled via the Resources and Roles Management
                modules. Use those sections to invite users and manage their access.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Integrations */}
        <TabsContent value="integrations" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                <CardTitle>Integrations</CardTitle>
              </div>
              <CardDescription>Connect external services and APIs</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <span className="font-bold text-primary">DB</span>
                    </div>
                    <div>
                      <p className="font-medium">Database</p>
                      <p className="text-sm text-muted-foreground">
                        Connect to enable data persistence
                      </p>
                    </div>
                  </div>
                  <Button
                    variant={integrations.databaseConnected ? 'secondary' : 'outline'}
                    onClick={() =>
                      saveSettingsGroup(
                        {
                          integrations: {
                            ...integrations,
                            databaseConnected: !integrations.databaseConnected,
                          },
                        },
                        'Database integration updated',
                      )
                    }
                    disabled={loading}
                  >
                    {integrations.databaseConnected ? 'Connected' : 'Connect'}
                  </Button>
                </div>

                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                      <span className="font-bold text-green-500">S</span>
                    </div>
                    <div>
                      <p className="font-medium">Stripe</p>
                      <p className="text-sm text-muted-foreground">
                        Accept payments and manage invoices
                      </p>
                    </div>
                  </div>
                  <Button
                    variant={integrations.stripeConnected ? 'secondary' : 'outline'}
                    onClick={() =>
                      saveSettingsGroup(
                        {
                          integrations: {
                            ...integrations,
                            stripeConnected: !integrations.stripeConnected,
                          },
                        },
                        'Stripe integration updated',
                      )
                    }
                    disabled={loading}
                  >
                    {integrations.stripeConnected ? 'Connected' : 'Connect'}
                  </Button>
                </div>

                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                      <span className="font-bold text-blue-500">E</span>
                    </div>
                    <div>
                      <p className="font-medium">Email Service</p>
                      <p className="text-sm text-muted-foreground">
                        Send automated emails and notifications
                      </p>
                    </div>
                  </div>
                  <Button
                    variant={integrations.emailServiceConnected ? 'secondary' : 'outline'}
                    onClick={() =>
                      saveSettingsGroup(
                        {
                          integrations: {
                            ...integrations,
                            emailServiceConnected: !integrations.emailServiceConnected,
                          },
                        },
                        'Email service integration updated',
                      )
                    }
                    disabled={loading}
                  >
                    {integrations.emailServiceConnected ? 'Connected' : 'Connect'}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Settings;