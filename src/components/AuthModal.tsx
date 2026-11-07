import React, { useState, useEffect } from 'react';
import { UserProfile, AuthMode } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: AuthMode;
  onClose: () => void;
  onSuccess: (user: UserProfile) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'signup',
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);

  // =========================================================================
  // SIGN UP FORM STATE
  // 1. Username / Name
  // 2. Phone Number (+91 prefix badge)
  // 3. Password (with show/hide eye icon)
  // 4. Confirm Password (with show/hide eye icon)
  // 5. Sign Up button
  // =========================================================================
  const [signUpName, setSignUpName] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpConfirmPassword, setSignUpConfirmPassword] = useState('');
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [showSignUpConfirmPassword, setShowSignUpConfirmPassword] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);

  // =========================================================================
  // LOGIN FORM STATE
  // 1. Username
  // 2. Password (with show/hide eye icon)
  // 3. Login button
  // =========================================================================
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Feedback & Validation
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Reset/sync mode on modal open
  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrors({});
      setStatusMessage(null);
    }
  }, [isOpen, initialMode]);

  const switchMode = (newMode: AuthMode) => {
    setMode(newMode);
    setErrors({});
    setStatusMessage(null);
  };

  // Helper: Normalize 10-digit phone
  const cleanPhoneNumber = (val: string) => {
    const digits = val.replace(/\D/g, '');
    return digits.length > 10 ? digits.slice(-10) : digits;
  };

  // =========================================================================
  // SIGN UP SUBMISSION
  // =========================================================================
  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    const cleanName = signUpName.trim();
    if (!cleanName) {
      newErrors.signUpName = 'Full Name / Username is required.';
    } else if (cleanName.length < 2) {
      newErrors.signUpName = 'Name must be at least 2 characters.';
    }

    const normPhone = cleanPhoneNumber(signUpPhone);
    if (!normPhone) {
      newErrors.signUpPhone = 'Phone number is required.';
    } else if (normPhone.length !== 10) {
      newErrors.signUpPhone = 'Please enter a valid 10-digit mobile number.';
    }

    if (!signUpPassword) {
      newErrors.signUpPassword = 'Password is required.';
    } else if (signUpPassword.length < 6) {
      newErrors.signUpPassword = 'Password must be at least 6 characters long.';
    }

    if (!signUpConfirmPassword) {
      newErrors.signUpConfirmPassword = 'Please confirm your password.';
    } else if (signUpConfirmPassword !== signUpPassword) {
      newErrors.signUpConfirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsSigningUp(true);
    setStatusMessage(null);

    const payload = {
      username: cleanName,
      name: cleanName,
      phone_number: normPhone,
      password: signUpPassword,
      confirm_password: signUpConfirmPassword,
    };

    try {
      // Send to real PHP MySQL Backend
      const res = await fetch('api/signup.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok && data.success) {
          setStatusMessage({
            type: 'success',
            text: 'Account created successfully! Redirecting to Log In...',
          });

          // Pre-fill username for effortless login transition
          setLoginUsername(cleanName);
          setLoginPassword('');

          setTimeout(() => {
            setMode('login');
            setStatusMessage({
              type: 'success',
              text: `Account ready! Please log in with your password.`,
            });
          }, 1000);
          return;
        } else {
          setStatusMessage({
            type: 'error',
            text: data.message || 'Registration failed. Please check your information.',
          });
          if (data.errors) {
            setErrors(data.errors);
          }
          return;
        }
      }
      throw new Error('PHP backend not responding');
    } catch {
      // Local fallback for preview container
      let registeredUsers: any[] = [];
      try {
        const stored = localStorage.getItem('trippism_mysql_users');
        if (stored) registeredUsers = JSON.parse(stored);
      } catch {
        registeredUsers = [];
      }

      const duplicate = registeredUsers.some(
        (u) =>
          u.username?.toLowerCase() === cleanName.toLowerCase() ||
          u.phone_number === normPhone
      );

      if (duplicate) {
        setStatusMessage({
          type: 'error',
          text: 'An account with this username or phone number already exists. Please log in.',
        });
        setErrors({
          signUpPhone: 'Phone number or username is already registered.',
        });
      } else {
        registeredUsers.push({
          id: Date.now(),
          username: cleanName,
          name: cleanName,
          phone_number: normPhone,
          password: signUpPassword,
          created_at: new Date().toISOString(),
        });
        localStorage.setItem('trippism_mysql_users', JSON.stringify(registeredUsers));

        setStatusMessage({
          type: 'success',
          text: 'Account created successfully! Please log in with your credentials.',
        });

        // Pre-fill login
        setLoginUsername(cleanName);
        setLoginPassword('');

        setTimeout(() => {
          setMode('login');
          setStatusMessage({
            type: 'success',
            text: `Account created! Please enter your password to log in.`,
          });
        }, 1100);
      }
    } finally {
      setIsSigningUp(false);
    }
  };

  // =========================================================================
  // 4. LOGIN SUBMISSION
  // Exactly: Username, Password, Login button
  // Authenticates via PHP backend -> MySQL
  // =========================================================================
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    const cleanUser = loginUsername.trim();
    if (!cleanUser) {
      newErrors.loginUsername = 'Username or mobile number is required.';
    }

    if (!loginPassword) {
      newErrors.loginPassword = 'Password is required.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsLoggingIn(true);
    setStatusMessage(null);

    const payload = {
      username: cleanUser,
      password: loginPassword,
    };

    try {
      // Real PHP Backend Authentication
      const res = await fetch('api/login.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok && data.success) {
          const user: UserProfile = {
            name: data.user?.username || data.user?.name || cleanUser,
            username: data.user?.username || cleanUser,
            phone_number: data.user?.phone_number || '',
            joinedDate: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
          };

          setStatusMessage({
            type: 'success',
            text: data.message || `Welcome back, ${user.name}! Heading to Home...`,
          });

          localStorage.setItem('trippism_user', JSON.stringify(user));

          setTimeout(() => {
            onSuccess(user);
          }, 450);
          return;
        } else {
          setStatusMessage({
            type: 'error',
            text: data.message || 'Invalid username or password. Please try again.',
          });
          return;
        }
      }
      throw new Error('PHP backend not responding');
    } catch {
      // Preview fallback verification
      let registeredUsers: any[] = [];
      try {
        const stored = localStorage.getItem('trippism_mysql_users');
        if (stored) registeredUsers = JSON.parse(stored);
      } catch {
        registeredUsers = [];
      }

      // Verify user from registered users
      const foundUser = registeredUsers.find(
        (u) =>
          (u.username?.toLowerCase() === cleanUser.toLowerCase() ||
            u.phone_number === cleanUser) &&
          u.password === loginPassword
      );

      if (foundUser) {
        const userName = foundUser.username || foundUser.name || cleanUser;
        const user: UserProfile = {
          name: userName,
          username: userName,
          phone_number: foundUser.phone_number || cleanUser,
          joinedDate: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
        };

        setStatusMessage({
          type: 'success',
          text: `Welcome back, ${user.name}! Heading to Home...`,
        });

        localStorage.setItem('trippism_user', JSON.stringify(user));

        setTimeout(() => {
          onSuccess(user);
        }, 450);
      } else {
        setStatusMessage({
          type: 'error',
          text: 'Invalid username or password. Please check your credentials.',
        });
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="auth-modal-overlay"
      id="authModalOverlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="auth-ref-card" id="authCardContainer">
        <div className="auth-ref-body">
          {/* =================================================================
              MODAL TOP HEADER MATCHING USER'S SCREENSHOT
              Blue squircle icon with compass + Title + Subtitle + 'x' Close button
             ================================================================= */}
          <div className="auth-ref-header">
            <div className="auth-ref-brand">
              <div className="auth-ref-icon-squircle" aria-hidden="true">
                <i className="fa-solid fa-compass"></i>
              </div>
              <div className="auth-ref-titles">
                <h2 className="auth-ref-title">
                  {mode === 'signup' ? 'Create Account' : 'Welcome Back'}
                </h2>
                <span className="auth-ref-subtitle">
                  {mode === 'signup'
                    ? 'Create your account to get started'
                    : 'Sign in to explore Andhra Pradesh'}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="auth-ref-close-btn"
              onClick={onClose}
              title="Close"
              aria-label="Close dialog"
              id="authRefCloseBtn"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>

          {/* Status / Alert Banner */}
          {statusMessage && (
            <div
              className={`auth-alert auth-alert-${statusMessage.type}`}
              role="alert"
              id="authAlertBanner"
              style={{ marginBottom: '16px' }}
            >
              <i
                className={`fa-solid ${
                  statusMessage.type === 'success'
                    ? 'fa-circle-check text-green-600'
                    : statusMessage.type === 'error'
                    ? 'fa-circle-exclamation text-red-600'
                    : 'fa-circle-info text-blue-600'
                }`}
              ></i>
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* =================================================================
              SIGN UP PAGE
              Contains:
              1. Full Name
              2. Phone Number
              3. Password (with eye toggle)
              4. Confirm Password (with eye toggle)
              5. Sign Up button
             ================================================================= */}
          {mode === 'signup' && (
            <form onSubmit={handleSignUpSubmit} noValidate id="signUpForm">
              {/* 1. Username / Name Field */}
              <div className="auth-ref-form-group">
                <label htmlFor="signUpName" className="auth-ref-label">
                  Full Name
                </label>
                <div
                  className={`auth-ref-input-wrapper ${
                    errors.signUpName ? 'input-error' : ''
                  }`}
                >
                  <i className="fa-regular fa-user auth-ref-input-icon"></i>
                  <input
                    type="text"
                    id="signUpName"
                    name="username"
                    className="auth-ref-input"
                    placeholder="e.g. name.something"
                    value={signUpName}
                    onChange={(e) => {
                      setSignUpName(e.target.value);
                      if (errors.signUpName) {
                        setErrors((prev) => ({ ...prev, signUpName: '' }));
                      }
                    }}
                    autoComplete="name"
                    required
                  />
                </div>
                {errors.signUpName && (
                  <p className="field-error-msg" id="errorSignUpName">
                    <i className="fa-solid fa-circle-exclamation"></i> {errors.signUpName}
                  </p>
                )}
              </div>

              {/* 2. Phone Number Field (+91 badge & phone icon) */}
              <div className="auth-ref-form-group">
                <label htmlFor="signUpPhone" className="auth-ref-label">
                  Phone Number
                </label>
                <div className="auth-ref-phone-row">
                  <div className="auth-ref-country-badge">+91</div>
                  <div
                    className={`auth-ref-input-wrapper ${
                      errors.signUpPhone ? 'input-error' : ''
                    }`}
                    style={{ flex: 1 }}
                  >
                    <i className="fa-solid fa-phone auth-ref-input-icon"></i>
                    <input
                      type="tel"
                      id="signUpPhone"
                      name="phone"
                      className="auth-ref-input"
                      placeholder="10-digit mobile number"
                      maxLength={10}
                      value={signUpPhone}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                        setSignUpPhone(digits);
                        if (errors.signUpPhone) {
                          setErrors((prev) => ({ ...prev, signUpPhone: '' }));
                        }
                      }}
                      autoComplete="tel"
                      required
                    />
                  </div>
                </div>
                {errors.signUpPhone && (
                  <p className="field-error-msg" id="errorSignUpPhone">
                    <i className="fa-solid fa-circle-exclamation"></i> {errors.signUpPhone}
                  </p>
                )}
              </div>

              {/* 3. Password Field with properly aligned eye/eye-slash icon */}
              <div className="auth-ref-form-group">
                <label htmlFor="signUpPassword" className="auth-ref-label">
                  Password
                </label>
                <div
                  className={`auth-ref-input-wrapper auth-ref-password-wrapper ${
                    errors.signUpPassword ? 'input-error' : ''
                  }`}
                >
                  <i className="fa-solid fa-lock auth-ref-input-icon"></i>
                  <input
                    type={showSignUpPassword ? 'text' : 'password'}
                    id="signUpPassword"
                    name="password"
                    className="auth-ref-input has-right-icon"
                    placeholder="Create a secure password"
                    value={signUpPassword}
                    onChange={(e) => {
                      setSignUpPassword(e.target.value);
                      if (errors.signUpPassword) {
                        setErrors((prev) => ({ ...prev, signUpPassword: '' }));
                      }
                    }}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    className="auth-ref-eye-btn"
                    onClick={() => setShowSignUpPassword(!showSignUpPassword)}
                    aria-label={showSignUpPassword ? 'Hide password' : 'Show password'}
                    id="signUpPasswordToggleBtn"
                  >
                    <i
                      className={`fa-solid ${
                        showSignUpPassword ? 'fa-eye-slash' : 'fa-eye'
                      }`}
                    ></i>
                  </button>
                </div>
                {errors.signUpPassword && (
                  <p className="field-error-msg" id="errorSignUpPassword">
                    <i className="fa-solid fa-circle-exclamation"></i> {errors.signUpPassword}
                  </p>
                )}
              </div>

              {/* 4. Confirm Password Field with eye/eye-slash icon */}
              <div className="auth-ref-form-group">
                <label htmlFor="signUpConfirmPassword" className="auth-ref-label">
                  Confirm Password
                </label>
                <div
                  className={`auth-ref-input-wrapper auth-ref-password-wrapper ${
                    errors.signUpConfirmPassword ? 'input-error' : ''
                  }`}
                >
                  <i className="fa-solid fa-lock auth-ref-input-icon"></i>
                  <input
                    type={showSignUpConfirmPassword ? 'text' : 'password'}
                    id="signUpConfirmPassword"
                    name="confirm_password"
                    className="auth-ref-input has-right-icon"
                    placeholder="Confirm your password"
                    value={signUpConfirmPassword}
                    onChange={(e) => {
                      setSignUpConfirmPassword(e.target.value);
                      if (errors.signUpConfirmPassword) {
                        setErrors((prev) => ({ ...prev, signUpConfirmPassword: '' }));
                      }
                    }}
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    className="auth-ref-eye-btn"
                    onClick={() => setShowSignUpConfirmPassword(!showSignUpConfirmPassword)}
                    aria-label={showSignUpConfirmPassword ? 'Hide password' : 'Show password'}
                    id="signUpConfirmPasswordToggleBtn"
                  >
                    <i
                      className={`fa-solid ${
                        showSignUpConfirmPassword ? 'fa-eye-slash' : 'fa-eye'
                      }`}
                    ></i>
                  </button>
                </div>
                {errors.signUpConfirmPassword && (
                  <p className="field-error-msg" id="errorSignUpConfirmPassword">
                    <i className="fa-solid fa-circle-exclamation"></i> {errors.signUpConfirmPassword}
                  </p>
                )}
              </div>

              {/* 5. Sign Up Submit Button */}
              <button
                type="submit"
                className="auth-ref-main-btn"
                id="signUpSubmitBtn"
                disabled={isSigningUp}
              >
                {isSigningUp ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i> Creating Account...
                  </>
                ) : (
                  <>
                    Sign Up <i className="fa-solid fa-arrow-right"></i>
                  </>
                )}
              </button>

              {/* Already registered? Log In Link */}
              <div className="auth-ref-switch">
                <span>Already registered?</span>
                <button
                  type="button"
                  className="auth-ref-link"
                  id="signUpToLoginBtn"
                  onClick={() => switchMode('login')}
                >
                  Log In
                </button>
              </div>
            </form>
          )}

          {/* =================================================================
              LOGIN PAGE
              Contains EXACTLY:
              1. Username
              2. Password (with show/hide eye icon)
              3. Login button
             ================================================================= */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} noValidate id="loginForm">
              {/* 1. Username Field */}
              <div className="auth-ref-form-group">
                <label htmlFor="loginUsername" className="auth-ref-label">
                  Username
                </label>
                <div
                  className={`auth-ref-input-wrapper ${
                    errors.loginUsername ? 'input-error' : ''
                  }`}
                >
                  <i className="fa-regular fa-user auth-ref-input-icon"></i>
                  <input
                    type="text"
                    id="loginUsername"
                    name="username"
                    className="auth-ref-input"
                    placeholder="e.g. name.something or 9876543210"
                    value={loginUsername}
                    onChange={(e) => {
                      setLoginUsername(e.target.value);
                      if (errors.loginUsername) {
                        setErrors((prev) => ({ ...prev, loginUsername: '' }));
                      }
                    }}
                    autoComplete="username"
                    autoFocus
                    required
                  />
                </div>
                {errors.loginUsername && (
                  <p className="field-error-msg" id="errorLoginUsername">
                    <i className="fa-solid fa-circle-exclamation"></i> {errors.loginUsername}
                  </p>
                )}
              </div>

              {/* 2. Password Field with show/hide eye toggle button */}
              <div className="auth-ref-form-group">
                <label htmlFor="loginPassword" className="auth-ref-label">
                  Password
                </label>
                <div
                  className={`auth-ref-input-wrapper auth-ref-password-wrapper ${
                    errors.loginPassword ? 'input-error' : ''
                  }`}
                >
                  <i className="fa-solid fa-lock auth-ref-input-icon"></i>
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    id="loginPassword"
                    name="password"
                    className="auth-ref-input has-right-icon"
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      if (errors.loginPassword) {
                        setErrors((prev) => ({ ...prev, loginPassword: '' }));
                      }
                    }}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="auth-ref-eye-btn"
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    id="loginPasswordToggleBtn"
                  >
                    <i
                      className={`fa-solid ${
                        showLoginPassword ? 'fa-eye-slash' : 'fa-eye'
                      }`}
                    ></i>
                  </button>
                </div>
                {errors.loginPassword && (
                  <p className="field-error-msg" id="errorLoginPassword">
                    <i className="fa-solid fa-circle-exclamation"></i> {errors.loginPassword}
                  </p>
                )}
              </div>

              {/* 3. Login Button */}
              <button
                type="submit"
                className="auth-ref-main-btn"
                id="loginSubmitBtn"
                disabled={isLoggingIn}
              >
                {isLoggingIn ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin"></i> Signing In...
                  </>
                ) : (
                  <>
                    Log In <i className="fa-solid fa-arrow-right"></i>
                  </>
                )}
              </button>

              {/* Switch to Sign Up */}
              <div className="auth-ref-switch">
                <span>Don&apos;t have an account?</span>
                <button
                  type="button"
                  className="auth-ref-link"
                  id="loginToSignUpBtn"
                  onClick={() => switchMode('signup')}
                >
                  Sign Up
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
