import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Mail, Shield, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

interface TwoFactorVerificationProps {
  userId: string;
  email: string;
  onBack: () => void;
}

const TwoFactorVerification = ({ userId, email, onBack }: TwoFactorVerificationProps) => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [showFullScreenLoader, setShowFullScreenLoader] = useState(false);
  const [verificationSuccess, setVerificationSuccess] = useState(false);
  const navigate = useNavigate();

  // Start countdown for resend button
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleVerify = async () => {
    if (code.length !== 6) {
      toast.error('Please enter the complete 6-digit code');
      return;
    }

    await handleVerifyWithCode(code);
  };

  const handleResendCode = async () => {
    if (countdown > 0) return;

    setResendLoading(true);
    try {
      const response = await api.resendCode(userId);

      if (response.success) {
        toast.success('Verification code sent to your email');
        setCountdown(60); // 60 second cooldown
      } else {
        toast.error(response.message || 'Failed to resend code');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to resend code');
    } finally {
      setResendLoading(false);
    }
  };

  const handleComplete = (value: string) => {
    setCode(value);
    // Auto-submit when code reaches 6 digits (ignore extra characters)
    if (value.length >= 6 && !loading) {
      const cleanCode = value.substring(0, 6);
      if (cleanCode.length === 6 && cleanCode !== code) {
        setCode(cleanCode);
        // Auto-submit when code is complete
        handleVerifyWithCode(cleanCode);
      }
    }
  };

  const handleVerifyWithCode = async (verificationCode: string) => {
    // Show full screen loader immediately when verification starts
    setShowFullScreenLoader(true);
    setLoading(true);

    try {
      const response = await api.verifyCode(userId, verificationCode);

      if (response.success && response.data) {
        console.log('[2FA] Verification successful, received data:', response.data);

        // Store user and role data first
        localStorage.setItem('user', JSON.stringify(response.data.user));
        localStorage.setItem('role', JSON.stringify(response.data.role));
        localStorage.setItem('permissions', JSON.stringify(response.data.role.permissions || {}));

        console.log('[2FA] Data stored in localStorage');
        console.log('[2FA] Token in localStorage:', localStorage.getItem('token'));

        toast.success(`Welcome back, ${response.data.user.name}!`);

        // Update loader to show success state
        setVerificationSuccess(true);

        // Set flag in localStorage to persist loader across navigation
        localStorage.setItem('showLoginLoader', 'true');
        localStorage.setItem('loginLoaderTimestamp', Date.now().toString());

        // Navigate immediately - dashboard will load in background
        navigate('/dashboard');

        // Hide loader after 3 seconds
        setTimeout(() => {
          localStorage.removeItem('showLoginLoader');
          localStorage.removeItem('loginLoaderTimestamp');
          setShowFullScreenLoader(false);
        }, 3000);
      } else {
        // Hide loader on error and show error message
        setShowFullScreenLoader(false);
        setVerificationSuccess(false);
        setLoading(false);
        toast.error(response.message || 'Invalid verification code');
      }
    } catch (error: any) {
      // Hide loader on error and show error message
      setShowFullScreenLoader(false);
      setVerificationSuccess(false);
      setLoading(false);
      toast.error(error.message || 'Verification failed. Please try again.');
      console.error('Verification error:', error);
    }
  };

  // Full screen loader overlay - rendered via portal to persist after navigation
  const loaderOverlay = showFullScreenLoader ? (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[9999] flex items-center justify-center">
      <div className="text-center space-y-6 p-8">
        {verificationSuccess ? (
          <>
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto animate-in fade-in zoom-in duration-300" />
            <h2 className="text-2xl font-bold text-white animate-in fade-in slide-in-from-bottom-4 duration-300">
              Login Successful!
            </h2>
            <p className="text-white/80 animate-in fade-in slide-in-from-bottom-4 duration-300 delay-75">
              Loading dashboard...
            </p>
            <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto mt-4"></div>
          </>
        ) : (
          <>
            <div className="relative">
              <div className="w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin mx-auto"></div>
              <div className="absolute inset-0 w-16 h-16 border-4 border-transparent border-t-blue-500 rounded-full animate-spin mx-auto" style={{ animationDuration: '1.5s' }}></div>
            </div>
            <h2 className="text-2xl font-bold text-white">Verifying Code...</h2>
            <p className="text-white/80">Please wait while we verify your credentials</p>
          </>
        )}
      </div>
    </div>
  ) : null;

  // If loader is active, render only the loader via portal (covers everything including dashboard)
  if (showFullScreenLoader) {
    return createPortal(loaderOverlay, document.body);
  }

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-blue-50 via-white to-indigo-50 flex items-center justify-center p-4 z-40">
      <Card className="w-full max-w-lg shadow-2xl border-0 bg-white/95 backdrop-blur-sm">
        <CardHeader className="text-center pb-8">
          <div className="mx-auto mb-4 p-4 bg-blue-100 rounded-full w-fit">
            <Shield className="h-8 w-8 text-blue-600" />
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900">Two-Factor Authentication</CardTitle>
          <CardDescription className="text-base text-gray-600 mt-2">
            We've sent a verification code to <span className="font-medium text-gray-900">{email}</span>
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-8 px-8 pb-8">
          {/* Email sent notification */}
          <Alert className="border-blue-200 bg-blue-50">
            <Mail className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800">
              <strong>Check your email!</strong> The verification code expires in 10 minutes.
            </AlertDescription>
          </Alert>

          {/* OTP Input Section */}
          <div className="space-y-6">
            <div className="text-center">
              <label className="text-sm font-medium text-gray-700 mb-4 block">
                Enter your 6-digit verification code
              </label>
              <div className="flex justify-center">
                <InputOTP
                  maxLength={6}
                  value={code}
                  onChange={handleComplete}
                  disabled={loading}
                  className="gap-2"
                >
                  <InputOTPGroup className="gap-3">
                    <InputOTPSlot
                      index={0}
                      className="h-14 w-14 text-xl font-semibold border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all duration-200"
                    />
                    <InputOTPSlot
                      index={1}
                      className="h-14 w-14 text-xl font-semibold border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all duration-200"
                    />
                    <InputOTPSlot
                      index={2}
                      className="h-14 w-14 text-xl font-semibold border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all duration-200"
                    />
                    <InputOTPSlot
                      index={3}
                      className="h-14 w-14 text-xl font-semibold border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all duration-200"
                    />
                    <InputOTPSlot
                      index={4}
                      className="h-14 w-14 text-xl font-semibold border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all duration-200"
                    />
                    <InputOTPSlot
                      index={5}
                      className="h-14 w-14 text-xl font-semibold border-2 border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all duration-200"
                    />
                  </InputOTPGroup>
                </InputOTP>
              </div>
            </div>

            <Button
              type="button"
              className="w-full h-12 text-base font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors duration-200"
              onClick={handleVerify}
              disabled={loading || code.length !== 6}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                'Verify Code'
              )}
            </Button>
          </div>

          {/* Footer Actions */}
          <div className="space-y-4 pt-4 border-t border-gray-100">
            <div className="text-center">
              <p className="text-sm text-gray-600">
                Didn't receive the code?
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button
                type="button"
                variant="outline"
                className="h-11 border-gray-300 hover:bg-gray-50 text-gray-700"
                onClick={handleResendCode}
                disabled={resendLoading || countdown > 0}
              >
                {resendLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : countdown > 0 ? (
                  `Resend (${countdown}s)`
                ) : (
                  'Resend Code'
                )}
              </Button>

              <Button
                type="button"
                variant="ghost"
                className="h-11 text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                onClick={onBack}
              >
                Back to Login
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default TwoFactorVerification;

