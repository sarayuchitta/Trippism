import React, { useEffect, useRef, useState } from 'react';
import { UserProfile } from '../types';
import wordmark from '../assets/auth/auth-wordmark.png';
import './AuthPage.css';

/**
 * Opening page of Trippism.
 *
 * The Home page is only reachable after a successful Sign In / Create Account
 * (App.tsx renders this component instead of the site while nobody is signed in).
 * Same backend + same local fallback + same storage keys as the old AuthModal,
 * so existing accounts keep working.
 */

interface AuthPageProps {
  onSuccess: (user: UserProfile) => void;
}

type PageMode = 'login' | 'signup';
type Banner = { type: 'success' | 'error' | 'info'; text: string } | null;

const USER_KEY = 'trippism_user';
const USERS_DB_KEY = 'trippism_mysql_users';

/* ---------- tiny inline icon set (Lucide-style outlines) ---------- */
type IconName = 'mail' | 'lock' | 'eye' | 'eyeOff' | 'user' | 'userPlus' | 'phone' | 'arrow' | 'check';

const ICONS: Record<IconName, React.ReactNode> = {
  mail: (
    <>
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </>
  ),
  lock: (
    <>
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.16 13.16 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" x2="22" y1="2" y2="22" />
    </>
  ),
  user: (
    <>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
  userPlus: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <line x1="19" x2="19" y1="8" y2="14" />
      <line x1="22" x2="16" y1="11" y2="11" />
    </>
  ),
  phone: (
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  ),
  arrow: (
    <>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
};

const Icon: React.FC<{ name: IconName; className?: string }> = ({ name, className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    {ICONS[name]}
  </svg>
);

/* ---------- helpers ---------- */
const cleanPhoneNumber = (val: string) => {
  const digits = val.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
};

const readRegisteredUsers = (): any[] => {
  try {
    const stored = localStorage.getItem(USERS_DB_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
};

/** "Remember me" ticked -> stays signed in after the browser closes; otherwise this session only. */
const persistUser = (user: UserProfile, remember: boolean) => {
  try {
    const json = JSON.stringify(user);
    if (remember) {
      localStorage.setItem(USER_KEY, json);
      sessionStorage.removeItem(USER_KEY);
    } else {
      sessionStorage.setItem(USER_KEY, json);
      localStorage.removeItem(USER_KEY);
    }
  } catch {
    // storage blocked – user stays signed in for this page view only
  }
};

const todayLabel = () =>
  new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

export const AuthPage: React.FC<AuthPageProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<PageMode>('login');

  // login
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // sign up
  const [signUpName, setSignUpName] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpConfirm, setSignUpConfirm] = useState('');
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);
  const [showSignUpConfirm, setShowSignUpConfirm] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<Banner>(null);

  const timers = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  useEffect(() => {
    // fresh page every time (first visit or after signing out)
    document.body.style.overflow = 'auto';
    window.scrollTo(0, 0);
    return () => timers.current.forEach((t) => window.clearTimeout(t));
  }, []);

  // clear a field's error as soon as the user edits that field
  const clearErr = (key: string) =>
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const { [key]: _removed, ...rest } = prev;
      return rest;
    });

  const switchMode = (next: PageMode) => {
    setMode(next);
    setErrors({});
    setBanner(null);
  };

  /* ------------------------------ LOGIN ------------------------------ */
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;

    const cleanUser = loginId.trim();
    const newErrors: Record<string, string> = {};
    if (!cleanUser) newErrors.loginId = 'Username or phone number is required.';
    if (!loginPassword) newErrors.loginPassword = 'Password is required.';
    if (Object.keys(newErrors).length) {
      setErrors(newErrors);
      setBanner(null);
      return;
    }

    setErrors({});
    setBanner(null);
    setIsLoggingIn(true);
    let signedIn = false;

    const finish = (user: UserProfile, text: string) => {
      signedIn = true;
      persistUser(user, remember);
      setBanner({ type: 'success', text });
      later(() => onSuccess(user), 450);
    };

    try {
      // Real PHP / MySQL backend
      const res = await fetch('api/login.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username: cleanUser, password: loginPassword }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok && data.success) {
          const user: UserProfile = {
            name: data.user?.username || data.user?.name || cleanUser,
            username: data.user?.username || cleanUser,
            phone_number: data.user?.phone_number || '',
            joinedDate: todayLabel(),
          };
          finish(user, data.message || `Welcome back, ${user.name}! Heading to Home...`);
        } else {
          setBanner({
            type: 'error',
            text: data.message || 'Invalid username or password. Please try again.',
          });
        }
        return;
      }
      throw new Error('PHP backend not responding');
    } catch {
      // Preview / no-backend fallback: accounts saved in this browser
      const normId = cleanPhoneNumber(cleanUser);
      const found = readRegisteredUsers().find(
        (u) =>
          (u.username?.toLowerCase() === cleanUser.toLowerCase() ||
            u.phone_number === cleanUser ||
            (normId.length === 10 && u.phone_number === normId)) &&
          u.password === loginPassword
      );

      if (found) {
        const userName = found.username || found.name || cleanUser;
        const user: UserProfile = {
          name: userName,
          username: userName,
          phone_number: found.phone_number || cleanUser,
          joinedDate: todayLabel(),
        };
        finish(user, `Welcome back, ${user.name}! Heading to Home...`);
      } else {
        setBanner({
          type: 'error',
          text: 'Invalid credentials. Please check your details, or create an account.',
        });
      }
    } finally {
      if (!signedIn) setIsLoggingIn(false);
    }
  };

  /* ------------------------------ SIGN UP ------------------------------ */
  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSigningUp) return;

    const cleanName = signUpName.trim();
    const normPhone = cleanPhoneNumber(signUpPhone);
    const newErrors: Record<string, string> = {};

    if (!cleanName) newErrors.signUpName = 'Full Name / Username is required.';
    else if (cleanName.length < 2) newErrors.signUpName = 'Name must be at least 2 characters.';

    if (!normPhone) newErrors.signUpPhone = 'Phone number is required.';
    else if (normPhone.length !== 10) newErrors.signUpPhone = 'Please enter a valid 10-digit mobile number.';

    if (!signUpPassword) newErrors.signUpPassword = 'Password is required.';
    else if (signUpPassword.length < 6) newErrors.signUpPassword = 'Password must be at least 6 characters long.';

    if (!signUpConfirm) newErrors.signUpConfirm = 'Please confirm your password.';
    else if (signUpConfirm !== signUpPassword) newErrors.signUpConfirm = 'Passwords do not match.';

    if (Object.keys(newErrors).length) {
      setErrors(newErrors);
      setBanner(null);
      return;
    }

    setErrors({});
    setBanner(null);
    setIsSigningUp(true);

    const goToLogin = (text: string, delay: number) => {
      setLoginId(cleanName);
      setLoginPassword('');
      later(() => {
        setMode('login');
        setErrors({});
        setBanner({ type: 'success', text });
      }, delay);
    };

    try {
      const res = await fetch('api/signup.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          username: cleanName,
          name: cleanName,
          phone_number: normPhone,
          password: signUpPassword,
          confirm_password: signUpConfirm,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        if (res.ok && data.success) {
          setBanner({ type: 'success', text: 'Account created successfully! Taking you to Sign In...' });
          goToLogin('Account ready! Please sign in with your password.', 1000);
        } else {
          setBanner({
            type: 'error',
            text: data.message || 'Registration failed. Please check your information.',
          });
          if (data.errors) {
            const mapped: Record<string, string> = {};
            if (data.errors.username) mapped.signUpName = data.errors.username;
            if (data.errors.phone_number) mapped.signUpPhone = data.errors.phone_number;
            if (data.errors.password) mapped.signUpPassword = data.errors.password;
            if (data.errors.confirm_password) mapped.signUpConfirm = data.errors.confirm_password;
            setErrors(mapped);
          }
        }
        return;
      }
      throw new Error('PHP backend not responding');
    } catch {
      // Preview / no-backend fallback: store the account in this browser
      const registered = readRegisteredUsers();
      const duplicate = registered.some(
        (u) => u.username?.toLowerCase() === cleanName.toLowerCase() || u.phone_number === normPhone
      );

      if (duplicate) {
        setBanner({
          type: 'error',
          text: 'An account with this username or phone number already exists. Please sign in.',
        });
        setErrors({ signUpPhone: 'Phone number or username is already registered.' });
      } else {
        registered.push({
          id: Date.now(),
          username: cleanName,
          name: cleanName,
          phone_number: normPhone,
          password: signUpPassword,
          created_at: new Date().toISOString(),
        });
        try {
          localStorage.setItem(USERS_DB_KEY, JSON.stringify(registered));
        } catch {
          // ignore
        }
        setBanner({ type: 'success', text: 'Account created successfully! Taking you to Sign In...' });
        goToLogin('Account created! Please enter your password to sign in.', 1100);
      }
    } finally {
      setIsSigningUp(false);
    }
  };

  const handleForgot = () => {
    setErrors({});
    setBanner({
      type: 'info',
      text: 'Online password reset is not available yet. Please write to info@trippism.ap.gov.in, or create a new account.',
    });
  };

  /* ------------------------------ UI ------------------------------ */
  const isLogin = mode === 'login';

  return (
    <div className={`tp-auth ${isLogin ? 'tp-login' : 'tp-signup'}`}>
      {/* Artwork: pin logo, "Trippism" wordmark, tagline (part of the reference image) */}
      <div className="tp-top">
        <div className="tp-hero" role="img" aria-label="Trippism – More places, more stories">
          <h1 className="tp-sr">Trippism – More places, more stories</h1>
          <p className="tp-sr">
            Discover every district of Andhra Pradesh — from historical places and temples to famous spots,
            local food and more.
          </p>
        </div>
      </div>

      <div className="tp-bottom">
        <main className="tp-card" id="trippismAuthCard">
          <img className="tp-logo" src={wordmark} alt="Trippism" draggable={false} />
          <p className="tp-sub">
            {isLogin
              ? 'Sign in to continue your journey with Trippism'
              : 'Create your account to start exploring Trippism'}
          </p>

          {banner && (
            <div className={`tp-alert tp-${banner.type}`} role={banner.type === 'error' ? 'alert' : 'status'}>
              {banner.text}
            </div>
          )}

          {isLogin ? (
            <form className="tp-form" onSubmit={handleLogin} noValidate>
              <div className="tp-group">
                <div className={`tp-field ${errors.loginId ? 'tp-invalid' : ''}`}>
                  <Icon name="user" className="tp-ico" />
                  <input
                    className="tp-input"
                    type="text"
                    name="username"
                    autoComplete="username"
                    placeholder="Username or Phone Number"
                    aria-label="Username or Phone Number"
                    value={loginId}
                    onChange={(e) => {
                      setLoginId(e.target.value);
                      clearErr('loginId');
                    }}
                  />
                </div>
                {errors.loginId && <p className="tp-err">{errors.loginId}</p>}
              </div>

              <div className="tp-group">
                <div className={`tp-field ${errors.loginPassword ? 'tp-invalid' : ''}`}>
                  <Icon name="lock" className="tp-ico" />
                  <input
                    className="tp-input"
                    type={showLoginPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="current-password"
                    placeholder="Password"
                    aria-label="Password"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      clearErr('loginPassword');
                    }}
                  />
                  <button
                    type="button"
                    className="tp-eye"
                    onClick={() => setShowLoginPassword((v) => !v)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                  >
                    <Icon name={showLoginPassword ? 'eye' : 'eyeOff'} className="tp-ico" />
                  </button>
                </div>
                {errors.loginPassword && <p className="tp-err">{errors.loginPassword}</p>}
              </div>

              <div className="tp-row">
                <label className="tp-remember">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                  <span className="tp-tick">
                    <Icon name="check" />
                  </span>
                  Remember me
                </label>
                <button type="button" className="tp-forgot" onClick={handleForgot}>
                  Forgot password?
                </button>
              </div>

              <button type="submit" className="tp-btn tp-btn-primary" disabled={isLoggingIn}>
                {isLoggingIn ? (
                  <span className="tp-spin" aria-label="Signing in" />
                ) : (
                  <>
                    Sign In <Icon name="arrow" className="tp-ico" />
                  </>
                )}
              </button>

              <div className="tp-or" aria-hidden="true">
                OR
              </div>

              <button type="button" className="tp-btn tp-btn-secondary" onClick={() => switchMode('signup')}>
                <Icon name="userPlus" className="tp-ico" />
                Create an Account
              </button>
            </form>
          ) : (
            <form className="tp-form" onSubmit={handleSignUp} noValidate>
              <div className="tp-group">
                <div className={`tp-field ${errors.signUpName ? 'tp-invalid' : ''}`}>
                  <Icon name="user" className="tp-ico" />
                  <input
                    className="tp-input"
                    type="text"
                    name="name"
                    autoComplete="name"
                    placeholder="Full Name / Username"
                    aria-label="Full Name or Username"
                    value={signUpName}
                    onChange={(e) => {
                      setSignUpName(e.target.value);
                      clearErr('signUpName');
                    }}
                  />
                </div>
                {errors.signUpName && <p className="tp-err">{errors.signUpName}</p>}
              </div>

              <div className="tp-group">
                <div className={`tp-field ${errors.signUpPhone ? 'tp-invalid' : ''}`}>
                  <Icon name="phone" className="tp-ico" />
                  <span className="tp-prefix">+91</span>
                  <input
                    className="tp-input"
                    type="tel"
                    name="phone"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="Phone Number"
                    aria-label="Phone Number"
                    maxLength={14}
                    value={signUpPhone}
                    onChange={(e) => {
                      setSignUpPhone(e.target.value);
                      clearErr('signUpPhone');
                    }}
                  />
                </div>
                {errors.signUpPhone && <p className="tp-err">{errors.signUpPhone}</p>}
              </div>

              <div className="tp-group">
                <div className={`tp-field ${errors.signUpPassword ? 'tp-invalid' : ''}`}>
                  <Icon name="lock" className="tp-ico" />
                  <input
                    className="tp-input"
                    type={showSignUpPassword ? 'text' : 'password'}
                    name="new-password"
                    autoComplete="new-password"
                    placeholder="Password"
                    aria-label="Password"
                    value={signUpPassword}
                    onChange={(e) => {
                      setSignUpPassword(e.target.value);
                      clearErr('signUpPassword');
                    }}
                  />
                  <button
                    type="button"
                    className="tp-eye"
                    onClick={() => setShowSignUpPassword((v) => !v)}
                    aria-label={showSignUpPassword ? 'Hide password' : 'Show password'}
                  >
                    <Icon name={showSignUpPassword ? 'eye' : 'eyeOff'} className="tp-ico" />
                  </button>
                </div>
                {errors.signUpPassword && <p className="tp-err">{errors.signUpPassword}</p>}
              </div>

              <div className="tp-group">
                <div className={`tp-field ${errors.signUpConfirm ? 'tp-invalid' : ''}`}>
                  <Icon name="lock" className="tp-ico" />
                  <input
                    className="tp-input"
                    type={showSignUpConfirm ? 'text' : 'password'}
                    name="confirm-password"
                    autoComplete="new-password"
                    placeholder="Confirm Password"
                    aria-label="Confirm Password"
                    value={signUpConfirm}
                    onChange={(e) => {
                      setSignUpConfirm(e.target.value);
                      clearErr('signUpConfirm');
                    }}
                  />
                  <button
                    type="button"
                    className="tp-eye"
                    onClick={() => setShowSignUpConfirm((v) => !v)}
                    aria-label={showSignUpConfirm ? 'Hide password' : 'Show password'}
                  >
                    <Icon name={showSignUpConfirm ? 'eye' : 'eyeOff'} className="tp-ico" />
                  </button>
                </div>
                {errors.signUpConfirm && <p className="tp-err">{errors.signUpConfirm}</p>}
              </div>

              <button type="submit" className="tp-btn tp-btn-primary" disabled={isSigningUp}>
                {isSigningUp ? (
                  <span className="tp-spin" aria-label="Creating account" />
                ) : (
                  <>
                    Create Account <Icon name="arrow" className="tp-ico" />
                  </>
                )}
              </button>

              <p className="tp-switch">
                Already have an account?{' '}
                <button type="button" className="tp-link" onClick={() => switchMode('login')}>
                  Sign In
                </button>
              </p>
            </form>
          )}

          <div className="tp-links" aria-hidden="true">
            <span>Explore</span>
            <i className="tp-dot" />
            <span>Plan</span>
            <i className="tp-dot" />
            <span>Travel</span>
          </div>
        </main>
      </div>
    </div>
  );
};

export default AuthPage;
