import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import PortalFooter from '../components/PortalFooter';
import PortalHeader from '../components/PortalHeader';
import { Button } from '../components/ui/button';
import { usePortal } from '../context/PortalContext';
import { signInWithGooglePopup } from '../lib/firebase';
import {
  loginAccount,
  loginWithGoogle,
  signupAccount,
} from '../services/authService';

type AuthMode = 'login' | 'signup';

interface RedirectState {
  from?: string;
}

export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectState = (location.state as RedirectState | null) ?? null;

  const {
    opportunityType,
    profileData,
    savedOpportunities,
    currentUser,
    applyAuthSession,
    logoutUserSession,
  } = usePortal();

  const [mode, setMode] = useState<AuthMode>('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleModeSwitch = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    const trimmedName = name.trim();

    if (mode === 'signup' && trimmedName.length < 2) {
      setErrorMessage(
        t('auth.errorName', 'Please enter your full name (at least 2 characters).'),
      );
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMessage(
        t('auth.errorEmail', 'Please enter a valid email address.'),
      );
      return;
    }
    if (password.length < 6) {
      setErrorMessage(
        t('auth.errorPassword', 'Password must be at least 6 characters long.'),
      );
      return;
    }

    setSubmitting(true);
    try {
      const session =
        mode === 'signup'
          ? await signupAccount({
              name: trimmedName,
              email: trimmedEmail,
              password,
              opportunityType,
              profileData,
              savedOpportunities,
            })
          : await loginAccount({
              email: trimmedEmail,
              password,
              opportunityType,
              profileData,
              savedOpportunities,
            });

      applyAuthSession(session);
      toast.success(
        mode === 'signup'
          ? t('auth.signupSuccess', 'Account created! Welcome to SchemeSaathi.')
          : t('auth.loginSuccess', 'Welcome back to SchemeSaathi!'),
      );
      setPassword('');

      const destination =
        redirectState?.from && redirectState.from !== '/login'
          ? redirectState.from
          : '/';
      navigate(destination);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : t('auth.errorGeneric', 'Authentication failed. Please try again.');
      setErrorMessage(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setGoogleSubmitting(true);
    try {
      const { idToken } = await signInWithGooglePopup();
      const session = await loginWithGoogle({
        idToken,
        opportunityType,
        profileData,
        savedOpportunities,
      });
      applyAuthSession(session);
      toast.success(
        session.isNewUser
          ? t('auth.signupSuccess', 'Account created! Welcome to SchemeSaathi.')
          : t('auth.loginSuccess', 'Welcome back to SchemeSaathi!'),
      );
      const destination =
        redirectState?.from && redirectState.from !== '/login'
          ? redirectState.from
          : '/';
      navigate(destination);
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMessage(
          t('auth.googleCancelled', 'Google sign-in was cancelled. Please try again.'),
        );
      } else if (code === 'auth/popup-blocked') {
        setErrorMessage(
          t(
            'auth.googlePopupBlocked',
            'Pop-up was blocked by your browser. Please allow pop-ups and try again.',
          ),
        );
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : t('auth.googleError', 'Unable to sign in with Google. Please try again.'),
        );
      }
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logoutUserSession();
    toast.success(t('auth.logoutSuccess', 'Logged out successfully.'));
  };

  return (
    <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
      {currentUser && <PortalHeader />}

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid w-full gap-8 lg:grid-cols-12 lg:items-center">
          {/* Left Context Card */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-5 lg:col-span-5"
          >
            {!currentUser && (
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#198754] text-lg font-extrabold text-white shadow-xs ring-2 ring-[#F5A623]/70"
                >
                  S
                </span>
                <span className="font-display text-xl font-extrabold tracking-tight text-[#123B2A] dark:text-white">
                  {t('brand', 'SchemeSaathi')}
                </span>
              </div>
            )}

            <div className="inline-flex items-center gap-2 rounded-full border border-[#75B9B3]/45 bg-[#E8F5EE] px-3.5 py-1.5 text-xs font-bold text-[#123B2A] shadow-2xs dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FEF0D1]">
              <ShieldCheck className="h-4 w-4 text-[#198754] dark:text-[#F5A623]" aria-hidden="true" />
              <span>{t('auth.badge', 'SchemeSaathi Member Account')}</span>
            </div>

            <h1 className="headline-balance font-display text-3xl font-extrabold tracking-tight text-[#123B2A] sm:text-4xl dark:text-white">
              {t('auth.heroTitle', 'Save your profile & unlock tailored matches')}
            </h1>

            <p className="text-sm leading-relaxed text-[#355E4B] dark:text-[#FAF8F0]/85">
              {t(
                'auth.heroSubtitle',
                'Sign up or log in to keep your eligibility details, saved schemes, and preferences synced whenever you check new opportunities.',
              )}
            </p>

            <ul className="space-y-3 pt-1 text-sm text-[#123B2A] dark:text-[#FAF8F0]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#198754] dark:text-[#75B9B3]"
                  aria-hidden="true"
                />
                <span>
                  {t(
                    'auth.benefit1',
                    'Keep your academic, income, and state eligibility details ready.',
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#198754] dark:text-[#75B9B3]"
                  aria-hidden="true"
                />
                <span>
                  {t(
                    'auth.benefit2',
                    'Track saved schemes, scholarships, internships, and apprenticeships.',
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#198754] dark:text-[#75B9B3]"
                  aria-hidden="true"
                />
                <span>
                  {t(
                    'auth.benefit3',
                    'Passwords are encrypted with salted server-side hashing.',
                  )}
                </span>
              </li>
            </ul>
          </motion.section>

          {/* Right Auth / Account Card */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05 }}
            aria-label={t('auth.formLabel', 'Account Sign In and Registration')}
            className="rounded-[24px] border border-[#E5DEC9] bg-white p-6 shadow-md sm:p-8 lg:col-span-7 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
          >
            {currentUser ? (
              <div className="space-y-6">
                <div className="flex items-start justify-between gap-4 border-b border-[#E5DEC9] pb-5 dark:border-[#75B9B3]/20">
                  <div className="flex items-center gap-3.5">
                    {currentUser.photoUrl && /^https:\/\//i.test(currentUser.photoUrl) ? (
                      <img
                        src={currentUser.photoUrl}
                        alt={currentUser.name}
                        referrerPolicy="no-referrer"
                        className="h-12 w-12 rounded-[16px] border border-[#E5DEC9] object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-[#198754] text-lg font-extrabold text-white">
                        {currentUser.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <h2 className="font-display text-xl font-extrabold text-[#123B2A] dark:text-white">
                        {currentUser.name}
                      </h2>
                      <p className="text-sm text-[#355E4B] dark:text-[#FAF8F0]/80">
                        {currentUser.email}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-bold text-[#123B2A]">
                    {t('auth.signedInBadge', 'Signed In')}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] p-3 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                    <dt className="text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]">
                      {t('auth.stateLabel', 'State')}
                    </dt>
                    <dd className="mt-1 text-sm font-bold text-[#123B2A] dark:text-white">
                      {profileData.state || currentUser.profileData.state || 'Not set'}
                    </dd>
                  </div>
                  <div className="rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] p-3 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                    <dt className="text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]">
                      {t('auth.qualificationLabel', 'Qualification')}
                    </dt>
                    <dd className="mt-1 truncate text-sm font-bold text-[#123B2A] dark:text-white">
                      {profileData.highestQualification ||
                        currentUser.profileData.highestQualification ||
                        'Not set'}
                    </dd>
                  </div>
                  <div className="col-span-2 rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0] p-3 sm:col-span-1 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                    <dt className="text-xs font-semibold text-[#355E4B] dark:text-[#75B9B3]">
                      {t('auth.savedLabel', 'Saved Items')}
                    </dt>
                    <dd className="font-mono mt-1 text-sm font-bold text-[#198754] tabular-nums dark:text-[#E8F5EE]">
                      {savedOpportunities.length}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    to="/"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] bg-[#198754] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#146C43]"
                  >
                    <span>{t('auth.goToHome', 'Continue to Home')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/profile"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] border border-[#E5DEC9] bg-white px-4 py-2.5 text-sm font-bold text-[#123B2A] transition-colors hover:border-[#198754] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/30 dark:bg-[#0C261B] dark:text-white"
                  >
                    <span>{t('auth.goToProfile', 'Update Eligibility Profile')}</span>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleLogout}
                    className="ml-auto min-h-[44px]"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>{t('nav.logout', 'Logout')}</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div>
                {/* Mode Toggle Tabs */}
                <div
                  role="tablist"
                  aria-label={t('auth.modeTabs', 'Choose login or sign up')}
                  className="grid grid-cols-2 gap-2 rounded-[16px] border border-[#E5DEC9] bg-[#FAF8F0] p-1.5 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'signup'}
                    onClick={() => handleModeSwitch('signup')}
                    className={`flex min-h-[42px] items-center justify-center gap-2 rounded-[12px] text-sm font-bold transition-all cursor-pointer ${
                      mode === 'signup'
                        ? 'bg-[#198754] text-white shadow-xs'
                        : 'text-[#355E4B] hover:text-[#123B2A] dark:text-[#FAF8F0]/80 dark:hover:text-white'
                    }`}
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    <span>{t('auth.signupTab', 'Sign Up')}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === 'login'}
                    onClick={() => handleModeSwitch('login')}
                    className={`flex min-h-[42px] items-center justify-center gap-2 rounded-[12px] text-sm font-bold transition-all cursor-pointer ${
                      mode === 'login'
                        ? 'bg-[#198754] text-white shadow-xs'
                        : 'text-[#355E4B] hover:text-[#123B2A] dark:text-[#FAF8F0]/80 dark:hover:text-white'
                    }`}
                  >
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>{t('auth.loginTab', 'Login')}</span>
                  </button>
                </div>

                <div className="mt-5">
                  <h2 className="font-display text-xl font-extrabold text-[#123B2A] dark:text-white">
                    {mode === 'signup'
                      ? t('auth.signupHeading', 'Create your SchemeSaathi account')
                      : t('auth.loginHeading', 'Welcome back')}
                  </h2>
                  <p className="mt-1 text-xs text-[#355E4B] dark:text-[#FAF8F0]/80">
                    {mode === 'signup'
                      ? t(
                          'auth.signupSubheading',
                          'Enter your name, email address, and password to get started.',
                        )
                      : t(
                          'auth.loginSubheading',
                          'Sign in with your registered email and password.',
                        )}
                  </p>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-[14px] border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/50 dark:text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Official-style Sign in with Google button */}
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={googleSubmitting || submitting}
                  className="mt-5 flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-3 rounded-[14px] border border-[#DADCE0] bg-white px-4 py-2.5 text-sm font-semibold text-[#1F1F1F] shadow-2xs transition-all hover:border-[#C6C9CE] hover:bg-[#F8F9FA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754]/30 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/25 dark:bg-white dark:text-[#1F1F1F] dark:hover:bg-[#F1F3F4]"
                >
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    className="h-5 w-5 shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                  <span>
                    {googleSubmitting
                      ? t('auth.googleSubmitting', 'Connecting to Google...')
                      : t('auth.googleButton', 'Sign in with Google')}
                  </span>
                </button>

                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-[#E5DEC9] dark:bg-[#75B9B3]/25" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#355E4B]/80 dark:text-[#FAF8F0]/65">
                    {t('auth.orEmail', 'or continue with email')}
                  </span>
                  <div className="h-px flex-1 bg-[#E5DEC9] dark:bg-[#75B9B3]/25" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === 'signup' && (
                    <div>
                      <label
                        htmlFor="auth-name"
                        className="block text-xs font-bold text-[#123B2A] dark:text-[#FAF8F0]"
                      >
                        {t('auth.nameLabel', 'Full Name')}
                      </label>
                      <div className="relative mt-1.5">
                        <User
                          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#198754] dark:text-[#75B9B3]"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-name"
                          type="text"
                          required
                          minLength={2}
                          autoComplete="name"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={t('auth.namePlaceholder', 'Enter your full name')}
                          className="min-h-[44px] w-full rounded-[14px] border border-[#E5DEC9] bg-white pr-3.5 pl-10 text-sm text-[#123B2A] placeholder:text-[#355E4B]/55 focus-visible:border-[#198754] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754]/25 dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-xs font-bold text-[#123B2A] dark:text-[#FAF8F0]"
                    >
                      {t('auth.emailLabel', 'Email Address')}
                    </label>
                    <div className="relative mt-1.5">
                      <Mail
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#198754] dark:text-[#75B9B3]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={t('auth.emailPlaceholder', 'you@example.com')}
                        className="min-h-[44px] w-full rounded-[14px] border border-[#E5DEC9] bg-white pr-3.5 pl-10 text-sm text-[#123B2A] placeholder:text-[#355E4B]/55 focus-visible:border-[#198754] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754]/25 dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-bold text-[#123B2A] dark:text-[#FAF8F0]"
                    >
                      {t('auth.passwordLabel', 'Password')}
                    </label>
                    <div className="relative mt-1.5">
                      <KeyRound
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#198754] dark:text-[#75B9B3]"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete={
                          mode === 'signup' ? 'new-password' : 'current-password'
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t(
                          'auth.passwordPlaceholder',
                          'At least 6 characters',
                        )}
                        className="min-h-[44px] w-full rounded-[14px] border border-[#E5DEC9] bg-white pr-11 pl-10 text-sm text-[#123B2A] placeholder:text-[#355E4B]/55 focus-visible:border-[#198754] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754]/25 dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword
                            ? t('auth.hidePassword', 'Hide password')
                            : t('auth.showPassword', 'Show password')
                        }
                        className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[10px] text-[#355E4B] hover:bg-[#FAF8F0] hover:text-[#123B2A] dark:text-[#75B9B3] dark:hover:bg-white/10 cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={submitting || googleSubmitting}
                    className="mt-2 min-h-[46px] w-full rounded-[14px] bg-[#198754] text-sm font-semibold text-white shadow-xs hover:bg-[#146C43]"
                  >
                    {submitting
                      ? t('auth.submitting', 'Please wait...')
                      : mode === 'signup'
                        ? t('auth.signupButton', 'Create Account & Sign Up')
                        : t('auth.loginButton', 'Sign In')}
                  </Button>
                </form>

                <p className="mt-4 text-center text-xs text-[#355E4B] dark:text-[#FAF8F0]/75">
                  {mode === 'login' ? (
                    <>
                      {t('auth.noAccountPrompt', "Don't have an account yet?")}{' '}
                      <button
                        type="button"
                        onClick={() => handleModeSwitch('signup')}
                        className="font-bold text-[#198754] underline decoration-[#F5A623] underline-offset-2 hover:text-[#146C43] dark:text-[#FEF0D1] cursor-pointer"
                      >
                        {t('auth.switchToSignup', 'Sign Up')}
                      </button>
                    </>
                  ) : (
                    <>
                      {t('auth.hasAccountPrompt', 'Already registered?')}{' '}
                      <button
                        type="button"
                        onClick={() => handleModeSwitch('login')}
                        className="font-bold text-[#198754] underline decoration-[#F5A623] underline-offset-2 hover:text-[#146C43] dark:text-[#FEF0D1] cursor-pointer"
                      >
                        {t('auth.switchToLogin', 'Login')}
                      </button>
                    </>
                  )}
                </p>
              </div>
            )}
          </motion.section>
        </div>
      </main>

      {currentUser && <PortalFooter />}
    </div>
  );
}
