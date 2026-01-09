import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import api from '@/lib/api';
import TwoFactorVerification from '@/components/TwoFactorVerification';
import logo from '@/assets/sisgain-logo.png';
interface Role {
  _id: string;
  roleName: string;
}


const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [showTwoFactor, setShowTwoFactor] = useState(false);
  const [twoFactorUserId, setTwoFactorUserId] = useState('');
  const [hideLoginScreen, setHideLoginScreen] = useState(false);
  const [showTransitionLoader, setShowTransitionLoader] = useState(false);
  const navigate = useNavigate();

  // Load saved login preferences and fetch available roles on component mount
  useEffect(() => {
    // Load saved login preferences
    const savedEmail = localStorage.getItem('rememberedEmail');
    const savedPassword = localStorage.getItem('rememberedPassword');
    const savedRoleId = localStorage.getItem('rememberedRoleId');
    const savedRememberMe = localStorage.getItem('rememberMe') === 'true';

    if (savedEmail) setEmail(savedEmail);
    if (savedPassword) setPassword(savedPassword);
    if (savedRoleId) setSelectedRoleId(savedRoleId);
    setRememberMe(savedRememberMe);

    const fetchRoles = async () => {
      try {
        const response = await api.getRolesPublic();
        if (response.success && response.data && Array.isArray(response.data)) {
          setRoles(response.data);
          // Only set default role if no saved role exists
          if (response.data.length > 0 && !savedRoleId) {
            setSelectedRoleId(response.data[0]._id);
          }
        } else {
          console.warn('Invalid roles response:', response);
          // Set empty roles so page still renders
          setRoles([]);
        }
      } catch (error) {
        console.error('Failed to fetch roles:', error);
        // Don't show toast error on initial load - might be backend not running
        // Set empty roles so page still renders
        setRoles([]);
      } finally {
        setLoadingRoles(false);
      }
    };
    fetchRoles();
  }, []);

  const handleBackFromTwoFactor = () => {
    setShowTwoFactor(false);
    setTwoFactorUserId('');
    setShowTransitionLoader(false);
    setHideLoginScreen(false); // Reset to show login screen again
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (roles.length > 0 && !selectedRoleId) {
      toast.error('Please select a role');
      return;
    }

    setLoading(true);
    setHideLoginScreen(true);
    let loginSuccessful = false;

    try {
      const response = await api.initiateLogin(email, password, selectedRoleId || undefined);

      if (response.success && response.data) {
        loginSuccessful = true;
        // Save or clear login preferences based on remember me setting
        if (rememberMe) {
          localStorage.setItem('rememberedEmail', email);
          localStorage.setItem('rememberedPassword', password);
          localStorage.setItem('rememberedRoleId', selectedRoleId);
          localStorage.setItem('rememberMe', 'true');
        } else {
          localStorage.removeItem('rememberedEmail');
          localStorage.removeItem('rememberedPassword');
          localStorage.removeItem('rememberedRoleId');
          localStorage.removeItem('rememberMe');
        }

        if (response.data.requiresVerification) {
          // Show transition loader first
          setShowTransitionLoader(true);

          // Show 2FA verification screen after a brief delay
          setTimeout(() => {
            setTwoFactorUserId(response.data.userId);
            setShowTwoFactor(true);
            setShowTransitionLoader(false);
            toast.success('Verification code sent to your email');
          }, 500);
        }
      } else {
        toast.error(response.message || 'Invalid credentials');
      }
    } catch (error: any) {
      toast.error(error.message || 'Login failed. Please try again.');
      console.error('Login error:', error);
    } finally {
      setLoading(false);
      // Only reset hideLoginScreen on login errors
      if (!loginSuccessful) {
        setHideLoginScreen(false);
      }
    }
  };

  // Full screen transition loader
  if (showTransitionLoader) {
    return (
      <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center">
        <div className="text-center space-y-8 p-8 max-w-md mx-auto">
          {/* Animated background effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-blue-600/20 via-purple-600/20 to-blue-600/20 animate-pulse rounded-full blur-3xl scale-150"></div>

          {/* Main loading content */}
          <div className="relative z-10">
            {/* Pulsing ring effect */}
            <div className="relative mb-8">
              <div className="h-20 w-20 border-4 border-white/20 border-t-white rounded-full animate-spin mx-auto"></div>
              <div className="absolute inset-0 h-20 w-20 border-4 border-white/10 rounded-full animate-ping mx-auto"></div>
              <div className="absolute inset-2 h-16 w-16 border-2 border-white/30 rounded-full animate-pulse mx-auto"></div>
            </div>

            <div className="space-y-4">
              <h2 className="text-3xl font-bold text-white animate-pulse">Authenticating...</h2>
              <p className="text-white/80 text-lg">Setting up secure two-factor authentication</p>
              <div className="flex justify-center space-x-1 mt-6">
                <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-2 h-2 bg-white rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // If TwoFactor is active, render it as full-screen overlay
  if (showTwoFactor) {
    return (
      <TwoFactorVerification
        userId={twoFactorUserId}
        email={email}
        onBack={handleBackFromTwoFactor}
      />
    );
  }

  // If transition loader is active, show it
  if (showTransitionLoader) {
    return (
      <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center">
        <div className="text-center space-y-6 p-8">
          <h2 className="text-2xl font-bold text-white">Authenticating...</h2>
          <p className="text-white/80">Setting up two-factor authentication</p>
          <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto"></div>
        </div>
      </div>
    );
  }

  // If login screen should be hidden (during authentication process), hide it completely
  if (hideLoginScreen) {
    return null;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          {/* <h1 className="text-3xl font-bold text-primary">SISGAIN</h1> */}
          <img src={logo} alt="SISGAIN" className="m-auto h-10" />
          <p className="text-muted-foreground">Lead & Project Management Platform</p>
        </div>
          <Card>
          <CardHeader>
            <CardTitle>{showForgot ? 'Reset Password' : 'Sign In'}</CardTitle>
            <CardDescription>
              {showForgot
                ? 'Request a reset link and set a new password.'
                : 'Enter your credentials to access the platform'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!showForgot ? (
              <form onSubmit={handleLogin} className="space-y-4">
              {/* Role Dropdown at the top */}
              {loadingRoles ? (
                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  <div className="p-2 border rounded-md text-sm text-muted-foreground">
                    Loading roles...
                  </div>
                </div>
              ) : roles.length > 0 ? (
                <div className="space-y-2">
                  <Label htmlFor="role">Role</Label>
                  <Select
                    value={selectedRoleId}
                    onValueChange={setSelectedRoleId}
                    required
                  >
                    <SelectTrigger id="role">
                      <SelectValue placeholder="Select a role" />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((role) => (
                        <SelectItem key={role._id} value={role._id}>
                          {role.roleName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : (
                <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-md text-sm text-yellow-800">
                  ⚠️ Unable to load roles. You can still login - role selection is optional.
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="admin@sisgain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="rememberMe"
                  checked={rememberMe}
                  onCheckedChange={(checked) => setRememberMe(checked === true)}
                />
                <Label
                  htmlFor="rememberMe"
                  className="text-sm font-normal cursor-pointer"
                >
                  Remember me
                </Label>
              </div>

              <div className="flex items-center justify-between text-sm">
                <button
                  type="button"
                  className="text-primary hover:underline"
                  onClick={() => {
                    setShowForgot(true);
                    setForgotEmail(email);
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="forgot_email">Email</Label>
                  <Input
                    id="forgot_email"
                    type="email"
                    placeholder="you@example.com"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  className="w-full"
                  disabled={loading || !forgotEmail}
                  onClick={async () => {
                    try {
                      setLoading(true);
                      const res = await api.forgotPassword(forgotEmail);
                      toast.success(
                        res.message ||
                          'If an account exists, a reset link has been sent to your email.',
                      );
                    } catch (err: any) {
                      toast.error(err.message || 'Failed to request password reset.');
                    } finally {
                      setLoading(false);
                    }
                  }}
                >
                  {loading ? 'Sending...' : 'Send Reset Link'}
                </Button>

                <Separator />

                <div className="space-y-2">
                  <Label htmlFor="reset_token">Reset Token</Label>
                  <Input
                    id="reset_token"
                    placeholder="Paste token from email"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reset_password">New Password</Label>
                  <Input
                    id="reset_password"
                    type="password"
                    value={resetPasswordValue}
                    onChange={(e) => setResetPasswordValue(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reset_confirm_password">Confirm New Password</Label>
                  <Input
                    id="reset_confirm_password"
                    type="password"
                    value={resetConfirmPassword}
                    onChange={(e) => setResetConfirmPassword(e.target.value)}
                  />
                </div>
                <Button
                  type="button"
                  className="w-full"
                  disabled={loading || !resetToken || !resetPasswordValue}
                  onClick={async () => {
                    try {
                      setLoading(true);
                      const res = await api.resetPassword(
                        resetToken,
                        resetPasswordValue,
                        resetConfirmPassword,
                      );
                      if (res.success) {
                        toast.success(res.message || 'Password reset successful. You can now sign in.');
                        setShowForgot(false);
                        setResetToken('');
                        setResetPasswordValue('');
                        setResetConfirmPassword('');
                      } else {
                        toast.error(res.message || 'Failed to reset password.');
                      }
                    } catch (err: any) {
                      toast.error(err.message || 'Failed to reset password.');
                    } finally {
                      setLoading(false);
                    }
                  }}
                >
                  {loading ? 'Resetting...' : 'Reset Password'}
                </Button>

                <button
                  type="button"
                  className="mt-2 text-sm text-muted-foreground hover:underline"
                  onClick={() => setShowForgot(false)}
                >
                  Back to login
                </button>
              </div>
            )}

            {!showForgot && (
              <div className="mt-6 pt-6 border-t">
                <p className="text-sm text-muted-foreground">
                  {/* Demo: Use admin@sisgain.com / admin123 */}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Login;