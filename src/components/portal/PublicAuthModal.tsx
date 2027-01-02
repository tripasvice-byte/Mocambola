import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  MailCheck,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { Club, PublicNotificationPrefs, UserAccount } from '../../types';
import { isClubBlockedForPublic } from '../../utils/competitionEngine';
import { ClubCrest } from '../shared/ClubCrest';

const MOZ_PROVINCES = [
  'Maputo Cidade',
  'Maputo Província',
  'Gaza',
  'Inhambane',
  'Sofala',
  'Manica',
  'Tete',
  'Zambézia',
  'Nampula',
  'Cabo Delgado',
  'Niassa',
];

const COUNTRIES = [
  'Moçambique',
  'África do Sul',
  'Angola',
  'Tanzânia',
  'Zimbabué',
  'Malawi',
  'Zâmbia',
  'Eswatini',
  'Portugal',
  'Brasil',
  'Outro',
];

type AuthSubView = 'login' | 'register' | 'recover' | 'activate' | 'verify_email' | 'google_setup';

interface PublicAuthFormProps {
  initialMode?: 'register' | 'login';
  onSuccess?: (user?: UserAccount) => void;
  onCancelToHome?: () => void;
  compact?: boolean;
}

export const PublicAuthForm: React.FC<PublicAuthFormProps> = ({
  initialMode = 'login',
  onSuccess,
  onCancelToHome,
  compact = false,
}) => {
  const {
    state,
    t,
    tRole,
    registerPublicFan,
    loginAccount,
    loginQuickPublicFan,
    loginWithGoogle,
    activateInvitedAccount,
    resetAccountPassword,
    verifyFanEmail,
  } = useMocambola();

  const [view, setView] = useState<AuthSubView>(initialMode);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Google setup states
  const [googleEmail, setGoogleEmail] = useState('adepto.google@gmail.com');
  const [googleName, setGoogleName] = useState('Adepto Google');
  const [googleUsername, setGoogleUsername] = useState('');
  const [googlePassword, setGooglePassword] = useState('');

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showDemoSwitcher, setShowDemoSwitcher] = useState(false);

  // Recover / Activate fields
  const [recoveryId, setRecoveryId] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Public fan-only registration fields
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('Moçambique');
  const [province, setProvince] = useState('');
  const [favoriteClubId, setFavoriteClubId] = useState<string>('');
  const [clubQuery, setClubQuery] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPass, setShowRegPass] = useState(false);
  const [showRegConfirm, setShowRegConfirm] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [prefs, setPrefs] = useState<Partial<PublicNotificationPrefs>>({
    goals: true,
    matches: true,
    cards: true,
    news: true,
    transfers: true,
    onlyFavoriteTeam: false,
    soundEnabled: true,
  });

  // Verification step user
  const [pendingVerifyUser, setPendingVerifyUser] = useState<UserAccount | null>(null);

  const filteredClubs = useMemo(() => {
    const q = clubQuery.trim().toLowerCase();
    return state.clubs.filter((c) => {
      if (isClubBlockedForPublic(c, state)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.province.toLowerCase().includes(q)
      );
    });
  }, [state.clubs, state.leagueVisibility, clubQuery]);

  const selectedClub = useMemo(
    () => (favoriteClubId ? state.clubs.find((c) => c.id === favoriteClubId) : undefined),
    [state.clubs, favoriteClubId]
  );

  const demoAccountsByCategory = useMemo(() => {
    const active = state.users.filter((u) => u.status === 'ativo');
    const priorityIds = [
      'usr-1',
      'usr-2',
      'usr-3',
      'usr-4',
      'usr-editor-1',
      'usr-jorn-1',
      'usr-media-1',
      'usr-6',
      'usr-5',
      'usr-7',
      'usr-9',
    ];
    const picked = priorityIds
      .map((id) => active.find((u) => u.id === id))
      .filter((u): u is UserAccount => Boolean(u));
    return picked;
  }, [state.users]);

  const clearMessages = () => {
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    setSubmitting(true);
    try {
      const res = await loginAccount({
        identifier,
        password: loginPassword,
        rememberMe,
      });
      if (!res.ok) {
        setErrorMsg(res.errorMessage || (res.errorKey ? t(res.errorKey) : t('authx.fail')));
        return;
      }
      onSuccess?.(res.user);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    if (regPassword !== regConfirmPassword) {
      setErrorMsg(t('authx.passMismatch'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await registerPublicFan({
        name,
        username,
        email,
        country,
        province: province || undefined,
        favoriteClubId: favoriteClubId || undefined,
        password: regPassword,
        termsAccepted,
        notificationPrefs: prefs,
      });
      if (!res.ok) {
        setErrorMsg(res.errorMessage || (res.errorKey ? t(res.errorKey) : t('authx.createFail')));
        return;
      }
      if (res.requiresEmailVerification && res.user) {
        setPendingVerifyUser(res.user);
        setView('verify_email');
        return;
      }
      onSuccess?.(res.user);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    if (newPassword !== confirmNewPassword) {
      setErrorMsg(t('authx.newPassMismatch'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await resetAccountPassword({
        identifier: recoveryId,
        newPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.errorMessage || t('authx.resetFail'));
        return;
      }
      setInfoMsg(t('authx.resetOk'));
      setIdentifier(recoveryId);
      setLoginPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setView('login');
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();
    if (newPassword !== confirmNewPassword) {
      setErrorMsg(t('authx.passMismatch'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await activateInvitedAccount({
        identifier: recoveryId,
        token: inviteCode,
        newPassword,
      });
      if (!res.ok) {
        setErrorMsg(res.errorMessage || t('authx.inviteFail'));
        return;
      }
      onSuccess?.(res.user);
    } finally {
      setSubmitting(false);
    }
  };

  if (view === 'verify_email' && pendingVerifyUser) {
    return (
      <div className="space-y-4 py-2 text-center">
        <div className="w-12 h-12 rounded-full bg-[#ECFDF5] text-[#0B6633] flex items-center justify-center mx-auto">
          <MailCheck className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <h3 className="font-display font-extrabold text-lg text-[#0F172A]">
            {t('authx.verifyTitle')}
          </h3>
          <p className="text-xs text-[#475569] max-w-md mx-auto leading-relaxed">
            {t('authx.verifyDesc1')} <strong>@{pendingVerifyUser.username}</strong> {t('authx.verifyDesc2')}{' '}
            <strong>{pendingVerifyUser.email}</strong>. {t('authx.verifyDesc3')}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => {
              verifyFanEmail();
              onSuccess?.({ ...pendingVerifyUser, emailVerified: true });
            }}
            className="px-4 py-2.5 rounded-lg bg-[#0B6633] hover:bg-[#085228] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{t('authx.verifyNow')}</span>
          </button>
          <button
            type="button"
            onClick={() => onSuccess?.(pendingVerifyUser)}
            className="px-4 py-2.5 rounded-lg border border-[#CBD5E1] text-[#334155] text-xs font-semibold hover:bg-[#F8FAFC] cursor-pointer"
          >
            {t('authx.verifyLater')}
          </button>
        </div>
      </div>
    );
  }

  if (view === 'google_setup') {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          clearMessages();
          setSubmitting(true);
          try {
            const res = await loginWithGoogle(
              googleEmail,
              googleName,
              googleUsername.trim() || googlePassword.trim()
                ? { username: googleUsername.trim() || undefined, password: googlePassword || undefined }
                : undefined
            );
            if (!res.ok) {
              setErrorMsg(res.errorMessage || t('authx.googleFail'));
              return;
            }
            onSuccess?.(res.user);
          } finally {
            setSubmitting(false);
          }
        }}
        className="space-y-4 py-2"
      >
        <div className="w-12 h-12 rounded-full bg-emerald-50 text-[#0B6633] flex items-center justify-center mx-auto">
          <Sparkles className="w-6 h-6 text-emerald-600" />
        </div>
        <div className="space-y-1 text-center">
          <h3 className="font-display font-extrabold text-lg text-[#0F172A]">
            {t('authx.gmailTitle')}
          </h3>
          <p className="text-xs text-[#475569] max-w-md mx-auto leading-relaxed">
            {t('authx.gmailDesc')}
          </p>
        </div>

        {errorMsg && (
          <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="space-y-3 bg-[#F8FAFC] border border-[#CBD5E1] p-4 rounded-xl">
          <div>
            <label className="block text-[11px] font-bold text-[#334155] mb-1">{t('authx.gmailLabel')}</label>
            <input
              type="email"
              required
              value={googleEmail}
              onChange={(e) => setGoogleEmail(e.target.value)}
              className="w-full text-xs border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#334155] mb-1">{t('fan.fullName')}</label>
            <input
              type="text"
              value={googleName}
              onChange={(e) => setGoogleName(e.target.value)}
              placeholder="Ex: Franzissi Tripalonga"
              className="w-full text-xs border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
            />
          </div>

          <div className="pt-2 border-t border-[#E2E8F0]">
            <p className="text-[11px] font-bold text-[#0B6633] mb-2">
              {t('authx.optCreds')}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-[#334155] mb-1">{t('authx.usernameOpt')}</label>
                <input
                  type="text"
                  value={googleUsername}
                  onChange={(e) => setGoogleUsername(e.target.value)}
                  placeholder="Ex: franzissi"
                  className="w-full text-xs border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-[#334155] mb-1">{t('authx.passOpt')}</label>
                <input
                  type="password"
                  value={googlePassword}
                  onChange={(e) => setGooglePassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full text-xs border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2.5 rounded-lg bg-[#0B6633] hover:bg-[#085228] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{t('authx.saveAndEnter')}</span>
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={async () => {
              clearMessages();
              setSubmitting(true);
              try {
                const res = await loginWithGoogle(googleEmail, googleName);
                if (!res.ok) {
                  setErrorMsg(res.errorMessage || t('authx.googleFail'));
                  return;
                }
                onSuccess?.(res.user);
              } finally {
                setSubmitting(false);
              }
            }}
            className="px-5 py-2.5 rounded-lg border border-[#CBD5E1] text-[#334155] text-xs font-semibold hover:bg-[#F8FAFC] cursor-pointer"
          >
            {t('authx.skipGmail')}
          </button>
        </div>
      </form>
    );
  }

  const googleLoginBtn = (
    <>
      <button
        type="button"
        onClick={() => {
          clearMessages();
          setView('google_setup');
        }}
        className="w-full py-2.5 px-4 rounded-lg bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#111318] font-bold text-xs inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer mb-3"
      >
        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.19v3.15C3.17 21.36 7.23 24 12 24z"/>
          <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27H1.19C.43 8.12 0 9.87 0 11.7c0 1.83.43 3.58 1.19 5.12l4.09-2.55z"/>
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.23 0 3.17 2.64 1.19 6.58l4.09 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
        </svg>
        <span>{t('authx.continueGoogle')}</span>
      </button>

      <div className="relative flex py-2 items-center">
        <div className="flex-grow border-t border-[#CBD5E1]"></div>
        <span className="flex-shrink mx-3 text-[11px] text-[#64748B] font-medium">{t('authx.orEmail')}</span>
        <div className="flex-grow border-t border-[#CBD5E1]"></div>
      </div>
    </>
  );

  return (
    <div className="space-y-4">
      {(view === 'login' || view === 'register') && (
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F1F5F9] rounded-lg">
          <button
            type="button"
            onClick={() => {
              clearMessages();
              setView('login');
            }}
            className={`py-2 px-3 rounded-md text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              view === 'login'
                ? 'bg-[#0B6633] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>{t('auth.signIn')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              clearMessages();
              setView('register');
            }}
            className={`py-2 px-3 rounded-md text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              view === 'register'
                ? 'bg-[#0B6633] text-white shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{t('auth.createAccount')}</span>
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {infoMsg && (
        <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
          {infoMsg}
        </div>
      )}

      {view === 'login' && (
        <form onSubmit={handleLogin} className="space-y-3.5">
          {googleLoginBtn}
          <div>
            <label className="block text-[11px] font-bold text-[#334155] mb-1">
              {t('authx.emailOrUser')}
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Ex: tomas.adepto / email@mz"
              autoComplete="username"
              className="w-full text-xs border border-[#CBD5E1] rounded-lg px-3 py-2.5 bg-white focus:outline-none focus:border-[#0B6633]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#334155] mb-1">
              {t('authx.passReq')}
            </label>
            <div className="relative">
              <input
                type={showLoginPass ? 'text' : 'password'}
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder={t('authx.passPh')}
                autoComplete="current-password"
                className="w-full text-xs border border-[#CBD5E1] rounded-lg ps-3 pe-10 py-2.5 bg-white focus:outline-none focus:border-[#0B6633]"
              />
              <button
                type="button"
                onClick={() => setShowLoginPass((s) => !s)}
                aria-label={showLoginPass ? t('authx.hidePass') : t('authx.showPass')}
                className="absolute end-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 text-[#334155] font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="accent-[#0B6633]"
              />
              <span>{t('authx.rememberMe')}</span>
            </label>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  clearMessages();
                  setRecoveryId(identifier);
                  setView('activate');
                }}
                className="text-[#0B6633] hover:underline font-semibold cursor-pointer"
              >
                {t('authx.activateInvite')}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearMessages();
                  setRecoveryId(identifier);
                  setView('recover');
                }}
                className="text-[#475569] hover:text-[#0B6633] hover:underline font-semibold cursor-pointer"
              >
                {t('authx.recoverPass')}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0B6633] hover:bg-[#085228] disabled:opacity-60 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{submitting ? t('authx.validating') : t('auth.signIn')}</span>
          </button>

          <div className="pt-2 text-center text-xs text-[#475569]">
            <span>{t('authx.noAccount')} </span>
            <button
              type="button"
              onClick={() => {
                clearMessages();
                setView('register');
              }}
              className="font-bold text-[#0B6633] hover:underline cursor-pointer"
            >
              {t('auth.createAccount')}
            </button>
          </div>

          {/* Collapsible quick demo switcher for previewing institutional & fan roles */}
          <div className="pt-3 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setShowDemoSwitcher((v) => !v)}
              className="w-full flex items-center justify-between text-[11px] font-bold text-[#475569] hover:text-[#0F172A] py-1 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0B6633]" />
                <span>{t('authx.demoSwitcher')}</span>
              </span>
              {showDemoSwitcher ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showDemoSwitcher && (
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[210px] overflow-y-auto pr-1">
                {demoAccountsByCategory.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      const res = loginQuickPublicFan(acc.id, rememberMe);
                      if (res.ok) onSuccess?.(res.user);
                    }}
                    className="px-2.5 py-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-[#ECFDF5] hover:border-[#0B6633] text-start transition-colors cursor-pointer"
                  >
                    <p className="text-[11px] font-bold text-[#0F172A] truncate">{acc.name}</p>
                    <p className="text-[10px] font-semibold text-[#0B6633] truncate">{tRole(acc.role)}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </form>
      )}

      {view === 'register' && (
        <form onSubmit={handleRegister} className="space-y-3.5">
          {googleLoginBtn}
          <div className="px-3 py-2 rounded-lg bg-[#ECFDF5] border border-[#0B6633]/20 text-[11px] text-[#064E3B] font-medium">
            {t('authx.fanOnlyNotice')}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#334155] mb-1">
                {t('fan.fullName')} *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Sérgio Mabjaia"
                className="w-full text-xs border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#334155] mb-1">
                {t('authx.usernameReq')}
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ex: sergio.mabjaia"
                className="w-full text-xs border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#334155] mb-1">
                E-mail *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="adepto@email.mz"
                className="w-full text-xs border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  {t('authx.countryReq')}
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full text-xs border border-[#CBD5E1] rounded-lg px-2.5 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#334155] mb-1">
                  {t('authx.provinceOpt')}
                </label>
                {country === 'Moçambique' ? (
                  <select
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    className="w-full text-xs border border-[#CBD5E1] rounded-lg px-2.5 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
                  >
                    <option value="">{t('common.optional')}</option>
                    {MOZ_PROVINCES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={province}
                    onChange={(e) => setProvince(e.target.value)}
                    placeholder={t('common.optional')}
                    className="w-full text-xs border border-[#CBD5E1] rounded-lg px-2.5 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Optional Favorite Club Selector */}
          <div className="border border-[#E2E8F0] rounded-xl p-3 bg-[#F8FAFC]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <p className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-[#0B6633]" />
                <span>{t('authx.favClubOpt')}</span>
              </p>
              {selectedClub ? (
                <button
                  type="button"
                  onClick={() => setFavoriteClubId('')}
                  className="text-[11px] font-semibold text-[#0B6633] hover:underline cursor-pointer"
                >
                  {selectedClub.name} ×
                </button>
              ) : (
                <span className="text-[11px] text-[#64748B]">{t('authx.chooseLater')}</span>
              )}
            </div>

            <div className="relative mb-2">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute start-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={clubQuery}
                onChange={(e) => setClubQuery(e.target.value)}
                placeholder={t('auth.searchClub')}
                className="w-full text-xs border border-[#CBD5E1] rounded-lg ps-8 pe-3 py-1.5 bg-white focus:outline-none focus:border-[#0B6633]"
              />
            </div>

            <div className={`grid grid-cols-2 sm:grid-cols-3 gap-1.5 overflow-y-auto pr-1 ${compact ? 'max-h-[120px]' : 'max-h-[155px]'}`}>
              {filteredClubs.slice(0, 18).map((club: Club) => {
                const isSelected = favoriteClubId === club.id;
                return (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => setFavoriteClubId((prev) => (prev === club.id ? '' : club.id))}
                    className={`p-1.5 rounded-lg border text-start flex items-center gap-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#ECFDF5] border-[#0B6633] ring-1 ring-[#0B6633]'
                        : 'bg-white border-[#E2E8F0] hover:border-[#94A3B8]'
                    }`}
                  >
                    <ClubCrest
                      clubId={club.id}
                      logoUrl={club.logoUrl}
                      shortName={club.shortName}
                      primaryColor={club.primaryColor}
                      secondaryColor={club.secondaryColor}
                      shieldStyle={club.shieldStyle}
                      size={22}
                    />
                    <span className="text-[11px] font-bold text-[#0F172A] truncate flex-1">{club.shortName}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#0B6633] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#334155] mb-1">
                {t('authx.passMin6')}
              </label>
              <div className="relative">
                <input
                  type={showRegPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="w-full text-xs border border-[#CBD5E1] rounded-lg ps-3 pe-10 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
                />
                <button
                  type="button"
                  onClick={() => setShowRegPass((v) => !v)}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                  aria-label={t('authx.showPass')}
                >
                  {showRegPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#334155] mb-1">
                {t('authx.confirmPass')}
              </label>
              <div className="relative">
                <input
                  type={showRegConfirm ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={regConfirmPassword}
                  onChange={(e) => setRegConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  className="w-full text-xs border border-[#CBD5E1] rounded-lg ps-3 pe-10 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
                />
                <button
                  type="button"
                  onClick={() => setShowRegConfirm((v) => !v)}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 text-[#64748B] cursor-pointer"
                  aria-label={t('authx.showPass')}
                >
                  {showRegConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="border border-[#E2E8F0] rounded-xl p-2.5 bg-white">
            <p className="text-[11px] font-extrabold text-[#0F172A] flex items-center gap-1.5 mb-1.5">
              <BellRing className="w-3.5 h-3.5 text-[#FF4B44]" />
              <span>{t('authx.desiredAlerts')}</span>
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#334155]">
              {(
                [
                  ['goals', t('notif.prefGoals')],
                  ['matches', t('notif.prefMatches')],
                  ['news', t('notif.prefNews')],
                  ['transfers', t('notif.prefTransfers')],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[key])}
                    onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                    className="accent-[#0B6633]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="flex items-start gap-2 text-xs text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="accent-[#0B6633] mt-0.5"
              required
            />
            <span>
              {t('authx.termsPrefix')} <strong>{t('authx.termsUse')}</strong> {t('authx.termsAnd')}{' '}
              <strong>{t('authx.termsPrivacy')}</strong> {t('authx.termsSuffix')}
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0B6633] hover:bg-[#085228] disabled:opacity-60 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#F5C518]" />
            <span>{submitting ? t('authx.creating') : t('auth.createAccount')}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <button
              type="button"
              onClick={() => {
                clearMessages();
                setView('login');
              }}
              className="font-bold text-[#0B6633] hover:underline cursor-pointer"
            >
              {t('authx.alreadyAccount')}
            </button>
            {onCancelToHome && (
              <button
                type="button"
                onClick={onCancelToHome}
                className="font-semibold text-[#475569] hover:text-[#0F172A] inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t('authx.backHome')}</span>
              </button>
            )}
          </div>
        </form>
      )}

      {(view === 'recover' || view === 'activate') && (
        <form onSubmit={view === 'recover' ? handleRecover : handleActivate} className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-[#0F172A] flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-[#0B6633]" />
              <span>
                {view === 'activate'
                  ? t('authx.activateTitle')
                  : t('authx.recoverTitle')}
              </span>
            </h3>
            <button
              type="button"
              onClick={() => {
                clearMessages();
                setView('login');
              }}
              className="text-xs font-semibold text-[#0B6633] hover:underline cursor-pointer"
            >
              {t('authx.backLogin')}
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#334155] mb-1">
              {t('authx.emailOrUser')}
            </label>
            <input
              type="text"
              required
              value={recoveryId}
              onChange={(e) => setRecoveryId(e.target.value)}
              placeholder="utilizador@mocambola.co.mz"
              className="w-full text-xs border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
            />
          </div>

          {view === 'activate' && (
            <div>
              <label className="block text-[11px] font-bold text-[#334155] mb-1">
                {t('authx.inviteCode')}
              </label>
              <input
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                placeholder="MCB-XXXX-XXXX"
                className="w-full text-xs font-mono border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#334155] mb-1">
                {t('authx.newPassReq')}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={t('authx.min6Ph')}
                className="w-full text-xs border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#334155] mb-1">
                {t('authx.confirmPass')}
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder={t('authx.repeatPassPh')}
                className="w-full text-xs border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-lg bg-[#0B6633] hover:bg-[#085228] text-white font-bold text-xs cursor-pointer"
          >
            {view === 'activate' ? t('authx.activateBtn') : t('authx.saveNewPass')}
          </button>
        </form>
      )}
    </div>
  );
};

export const PublicAuthModal: React.FC<{
  open: boolean;
  initialMode?: 'register' | 'login';
  reasonTitle?: string;
  onClose: () => void;
  onAuthSuccess?: (user: UserAccount) => void;
  onContinueBasic?: (target: 'news' | 'results') => void;
}> = ({ open, initialMode = 'login', reasonTitle, onClose, onAuthSuccess }) => {
  const { t } = useMocambola();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('authx.modalAria')}
    >
      <div
        className="relative w-full max-w-2xl bg-white text-[#111318] rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-6 py-4 text-white flex items-center justify-between gap-4 shrink-0"
          style={{
            background: 'linear-gradient(120deg, #002D14 0%, #06612E 60%, #0B1220 100%)',
          }}
        >
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/aistudio/mocambola_2026_3fb4fab1.png"
              alt="MOÇAMBOLA"
              className="w-12 h-12 object-contain shrink-0 drop-shadow-md"
            />
            <div>
              <p className="text-[11px] font-bold text-[#F5C518] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{reasonTitle || t('authx.centralAccess')}</span>
              </p>
              <h2 className="font-display font-extrabold text-xl mt-0.5 leading-tight">
                {initialMode === 'register' ? t('authx.createFanTitle') : t('authx.loginPortalTitle')}
              </h2>
              <p className="text-xs text-white/80 mt-1 max-w-xl leading-relaxed">
                {t('authx.modalDesc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto">
          <PublicAuthForm
            key={initialMode}
            initialMode={initialMode}
            compact
            onSuccess={(user) => {
              onClose();
              if (user) onAuthSuccess?.(user);
            }}
            onCancelToHome={onClose}
          />
        </div>
      </div>
    </div>
  );
};

export const ChangeFavoriteTeamModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { state, favoriteClub, updatePublicFavoriteClub, t } = useMocambola();
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState<'all' | 'moz' | 'africa'>('all');

  const clubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.clubs.filter((c) => {
      if (isClubBlockedForPublic(c, state)) return false;
      if (region === 'moz' && c.country && c.country !== 'Moçambique') return false;
      if (region === 'africa' && (!c.country || c.country === 'Moçambique')) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.shortName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
      );
    });
  }, [state.clubs, state.leagueVisibility, query, region]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('auth.changeClub')}
    >
      <div
        className="w-full max-w-2xl bg-white text-[#111318] rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#0B1220] text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-display font-bold text-lg">{t('auth.chooseFavClub')}</h2>
            {favoriteClub && (
              <p className="text-xs text-white/75 mt-0.5">
                {t('auth.selectedClub')}: <strong className="text-[#F5C518]">{favoriteClub.name}</strong>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-3 overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute start-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('auth.searchClub')}
                className="w-full text-xs border border-[#CBD5E1] rounded-lg ps-8 pe-3 py-2 bg-white focus:outline-none focus:border-[#0B6633]"
              />
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['all', t('common.all')],
                  ['moz', t('clubs.mozClubs')],
                  ['africa', t('clubs.africaClubs')],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRegion(id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    region === id
                      ? 'bg-[#0B6633] text-white'
                      : 'bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {clubs.map((club) => {
              const isSelected = favoriteClub?.id === club.id;
              return (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => {
                    updatePublicFavoriteClub(club.id);
                    onClose();
                  }}
                  className={`p-3 rounded-xl border text-start flex items-center gap-2.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#ECFDF5] border-[#0B6633] ring-1 ring-[#0B6633]'
                      : 'bg-white border-[#E2E8F0] hover:border-[#0B6633]'
                  }`}
                >
                  <ClubCrest
                    clubId={club.id}
                    logoUrl={club.logoUrl}
                    shortName={club.shortName}
                    primaryColor={club.primaryColor}
                    secondaryColor={club.secondaryColor}
                    shieldStyle={club.shieldStyle}
                    size={30}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#0F172A] truncate">{club.name}</p>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {club.city} · {club.country && club.country !== 'Moçambique' ? club.country : club.province}
                    </p>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-[#0B6633] shrink-0" />}
                </button>
              );
            })}
        </div>
      </div>
    </div>
  </div>
);
};

export const PublicAccountGate: React.FC<{
  sectionLabel: string;
  onNavigateBasic: (page: any, opts?: any) => void;
}> = ({ sectionLabel, onNavigateBasic }) => {
  const { t } = useMocambola();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');

  return (
    <div className="max-w-4xl mx-auto px-4 py-16 text-center">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xl p-8 sm:p-12 space-y-6">
        <img
          src="/assets/aistudio/mocambola_2026_3fb4fab1.png"
          alt="MOÇAMBOLA"
          className="w-20 h-20 object-contain mx-auto drop-shadow-lg"
        />
        <div className="space-y-2 max-w-lg mx-auto">
          <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-[#0B6633]/10 text-[#0B6633] tracking-wide uppercase">
            {t('authx.gateBadge')}
          </span>
          <h2 className="font-display font-extrabold text-2xl text-[#0F172A]">
            {t('authx.gateTitle').replace('{section}', sectionLabel)}
          </h2>
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            {t('authx.gateDesc').replace('{section}', sectionLabel.toLowerCase())}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              setAuthMode('register');
              setAuthModalOpen(true);
            }}
            className="px-6 py-3 rounded-xl bg-[#0B6633] hover:bg-[#085228] text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[#F5C518]" />
            <span>{t('authx.gateCreateBtn')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('login');
              setAuthModalOpen(true);
            }}
            className="px-6 py-3 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#111318] font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4 text-[#0B6633]" />
            <span>{t('auth.signIn')}</span>
          </button>
        </div>

        <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-center gap-4 text-xs text-[#64748B]">
          <span>{t('authx.gateVisitorNote')}</span>
          <button
            type="button"
            onClick={() => onNavigateBasic('home')}
            className="font-bold text-[#0B6633] hover:underline cursor-pointer"
          >
            {t('nav.home')}
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => onNavigateBasic('news')}
            className="font-bold text-[#0B6633] hover:underline cursor-pointer"
          >
            {t('nav.news')}
          </button>
          <span>•</span>
          <button
            type="button"
            onClick={() => onNavigateBasic('matches')}
            className="font-bold text-[#0B6633] hover:underline cursor-pointer"
          >
            {t('matches.results')}
          </button>
        </div>
      </div>

      <PublicAuthModal
        open={authModalOpen}
        initialMode={authMode}
        reasonTitle={t('authx.gateAccess').replace('{section}', sectionLabel)}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
};
