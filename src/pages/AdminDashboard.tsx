import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Clock,
  Database,
  DownloadCloud,
  Edit3,
  ExternalLink,
  Globe,
  History,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import PortalFooter from '../components/PortalFooter';
import PortalHeader from '../components/PortalHeader';
import SelectInput from '../components/form/SelectInput';
import { Button } from '../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { Skeleton } from '../components/ui/skeleton';
import { usePortal } from '../context/PortalContext';
import { RECOMMENDED_PORTALS } from '../data/recommendedPortals';
import {
  applyAdminVerificationDecision,
  fetchAdminAuthStatus,
  fetchAdminOpportunities,
  fetchAdminSources,
  fetchAdminUsers,
  fetchAssistantOverview,
  fetchExtractionHistory,
  fetchOpportunityAuditLogs,
  fetchSchedulerStatus,
  loginAdmin,
  logoutAdmin,
  registerAdminSource,
  resolveAssistantFeedback,
  setupAdminPasscode,
  syncAdminSourceNow,
  syncAllActiveSources,
  triggerRagReindex,
  updateAdminOpportunityFields,
  updateAdminSource,
  type AdminAuthStatus,
  type AdminExtractionJob,
  type AdminOpportunityAuditLog,
  type AdminOpportunityRaw,
  type AdminSourceRecord,
  type AssistantAdminOverview,
  type SchedulerStatus,
  type SourceCategory,
  type SourceType,
  type VerificationStatus,
} from '../services/adminService';
import type { UserPublicRecord } from '../services/authService';
import {
  fetchPortalHealth,
  type PortalHealthStats,
} from '../services/opportunityService';
import { isValidOfficialUrl } from '../utils/opportunityHelpers';

type AdminTab = 'users' | 'verification' | 'sources' | 'history' | 'assistant';

const STATUS_BADGE_MAP: Record<
  VerificationStatus,
  { bg: string; label: string }
> = {
  Verified: {
    bg: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    label: 'Verified',
  },
  'Pending Review': {
    bg: 'border-amber-200 bg-amber-50 text-amber-800',
    label: 'Pending Review',
  },
  Discovered: {
    bg: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    label: 'Discovered',
  },
  Rejected: {
    bg: 'border-rose-200 bg-rose-50 text-rose-800',
    label: 'Rejected',
  },
  Expired: {
    bg: 'border-slate-300 bg-slate-100 text-slate-700',
    label: 'Expired',
  },
};

function formatShortDate(raw?: string | null): string {
  if (!raw) return 'Never';
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) return raw;
  return new Date(parsed).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminDashboard() {
  const { featuredSchemeId, setFeaturedSchemeId } = usePortal();
  // Hold session Bearer token strictly in memory — never in localStorage
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authInput, setAuthInput] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [health, setHealth] = useState<PortalHealthStats | null>(null);
  const [records, setRecords] = useState<AdminOpportunityRaw[]>([]);
  const [sources, setSources] = useState<AdminSourceRecord[]>([]);
  const [jobs, setJobs] = useState<AdminExtractionJob[]>([]);
  const [scheduler, setScheduler] = useState<SchedulerStatus | null>(null);
  const [assistantOverview, setAssistantOverview] =
    useState<AssistantAdminOverview | null>(null);
  const [registeredUsers, setRegisteredUsers] = useState<UserPublicRecord[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [reindexingRag, setReindexingRag] = useState(false);

  const [isLoadingData, setIsLoadingData] = useState(false);
  const [syncingSourceId, setSyncingSourceId] = useState<number | null>(null);
  const [syncingAll, setSyncingAll] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>(
    'all',
  );
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Add Source Form State
  const [showAddSourceModal, setShowAddSourceModal] = useState(false);
  const [newSourceName, setNewSourceName] = useState('');
  const [newSourceUrl, setNewSourceUrl] = useState('');
  const [newSourceCategory, setNewSourceCategory] =
    useState<SourceCategory>('schemes');
  const [newSourceType, setNewSourceType] = useState<SourceType>('webpage');
  const [newSourceInterval, setNewSourceInterval] = useState('1440');
  const [savingSource, setSavingSource] = useState(false);

  // Review / Edit Modal State
  const [editingRecord, setEditingRecord] =
    useState<AdminOpportunityRaw | null>(null);
  const [editDraft, setEditDraft] = useState({
    name: '',
    organization: '',
    state: '',
    description: '',
    eligibility: '',
    benefits: '',
    stipend: '',
    application_deadline: '',
    application_url: '',
    source_url: '',
    review_notes: '',
  });
  const [auditLogs, setAuditLogs] = useState<AdminOpportunityAuditLog[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const checkAuth = useCallback(async (tokenToCheck: string | null) => {
    setAuthChecking(true);
    try {
      const status = await fetchAdminAuthStatus(tokenToCheck);
      setAuthStatus(status);
      if (!status.authenticated && tokenToCheck) {
        setAdminToken(null);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to check admin status.',
      );
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkAuth(adminToken);
  }, [checkAuth, adminToken]);

  const loadWorkspaceData = useCallback(
    async (token: string, signal?: AbortSignal) => {
      setIsLoadingData(true);
      try {
        const [healthRes, oppRes, srcRes, historyRes, schedRes, assistantRes, usersRes] =
          await Promise.all([
            fetchPortalHealth(signal),
            fetchAdminOpportunities(token, { signal }),
            fetchAdminSources(token, signal),
            fetchExtractionHistory(token, signal),
            fetchSchedulerStatus(token, signal),
            fetchAssistantOverview(token, signal),
            fetchAdminUsers(token, signal),
          ]);
        setHealth(healthRes);
        setRecords(oppRes.items);
        setSources(srcRes.registeredSources);
        setJobs(historyRes);
        setScheduler(schedRes);
        setAssistantOverview(assistantRes);
        setRegisteredUsers(usersRes.users);
        setSelectedUserId((prev) => {
          if (prev && usersRes.users.some((u) => u.id === prev)) return prev;
          return usersRes.users[0]?.id ?? null;
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          toast.error(
            err instanceof Error
              ? err.message
              : 'Failed to load admin data.',
          );
        }
      } finally {
        setIsLoadingData(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (!adminToken || !authStatus?.authenticated) return;
    const controller = new AbortController();
    void loadWorkspaceData(adminToken, controller.signal);
    return () => controller.abort();
  }, [adminToken, authStatus?.authenticated, loadWorkspaceData]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!authInput.trim()) return;
    setAuthSubmitting(true);
    try {
      const res = authStatus?.requiresSetup
        ? await setupAdminPasscode(authInput.trim())
        : await loginAdmin(authInput.trim());
      setAdminToken(res.token);
      setAuthInput('');
      toast.success(
        authStatus?.requiresSetup
          ? 'Admin passcode created and unlocked.'
          : 'Authenticated to SchemeSaathi Admin.',
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Authentication failed.',
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await logoutAdmin(adminToken);
    setAdminToken(null);
    setRecords([]);
    setSources([]);
    setJobs([]);
    setRegisteredUsers([]);
    setSelectedUserId(null);
    toast.success('Signed out of Admin.');
  };

  const handleSyncSourceNow = async (source: AdminSourceRecord) => {
    if (!adminToken) return;
    setSyncingSourceId(source.id);
    try {
      const res = await syncAdminSourceNow(adminToken, source.id);
      toast.success(res.message);
      await loadWorkspaceData(adminToken);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : `Failed to sync "${source.name}".`,
      );
      await loadWorkspaceData(adminToken);
    } finally {
      setSyncingSourceId(null);
    }
  };

  const handleSyncAllSources = async () => {
    if (!adminToken) return;
    setSyncingAll(true);
    try {
      const res = await syncAllActiveSources(adminToken);
      toast.success(
        `Batch sync finished: ${res.succeeded}/${res.attempted} succeeded (${res.failed} failed, ${res.expired_marked} expired).`,
      );
      await loadWorkspaceData(adminToken);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Batch sync failed.');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleReindexRag = async () => {
    if (!adminToken) return;
    setReindexingRag(true);
    try {
      const res = await triggerRagReindex(adminToken);
      toast.success(
        `Re-indexed ${res.schemeCount} schemes (${res.chunkCount} chunks, ${res.embeddedChunkCount} vectors).`,
      );
      await loadWorkspaceData(adminToken);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to re-index RAG data.',
      );
    } finally {
      setReindexingRag(false);
    }
  };

  const handleResolveAssistantItem = async (feedbackId: number) => {
    if (!adminToken) return;
    try {
      await resolveAssistantFeedback(adminToken, feedbackId);
      toast.success('Marked feedback item as resolved.');
      await loadWorkspaceData(adminToken);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Unable to mark item resolved.',
      );
    }
  };

  const handleToggleSourceActive = async (source: AdminSourceRecord) => {
    if (!adminToken) return;
    try {
      await updateAdminSource(adminToken, source.id, {
        active: !source.active,
      });
      toast.success(
        `${source.name} ${!source.active ? 'enabled' : 'paused'}.`,
      );
      await loadWorkspaceData(adminToken);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update source.',
      );
    }
  };

  const handleAddSource = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setSavingSource(true);
    try {
      await registerAdminSource(adminToken, {
        name: newSourceName.trim(),
        source_url: newSourceUrl.trim(),
        category: newSourceCategory,
        source_type: newSourceType,
        government_level: 'central',
        sync_interval_minutes: Number.parseInt(newSourceInterval, 10) || 1440,
        active: true,
      });
      toast.success('Official source registered.');
      setShowAddSourceModal(false);
      setNewSourceName('');
      setNewSourceUrl('');
      await loadWorkspaceData(adminToken);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to register source.',
      );
    } finally {
      setSavingSource(false);
    }
  };

  const openEditModal = async (record: AdminOpportunityRaw) => {
    setEditingRecord(record);
    setEditDraft({
      name: record.name,
      organization: record.organization,
      state: record.state,
      description: record.description,
      eligibility: record.eligibility,
      benefits: record.benefits ?? '',
      stipend: record.stipend ?? '',
      application_deadline: record.application_deadline ?? '',
      application_url: record.application_url,
      source_url: record.source_url,
      review_notes: record.review_notes ?? '',
    });
    if (adminToken) {
      setLoadingAudit(true);
      try {
        const logs = await fetchOpportunityAuditLogs(adminToken, record.id);
        setAuditLogs(logs);
      } catch {
        setAuditLogs([]);
      } finally {
        setLoadingAudit(false);
      }
    }
  };

  const handleSaveFieldEdits = async () => {
    if (!adminToken || !editingRecord) return;
    setSavingEdit(true);
    try {
      const updated = await updateAdminOpportunityFields(
        adminToken,
        editingRecord.id,
        {
          name: editDraft.name.trim(),
          organization: editDraft.organization.trim(),
          state: editDraft.state.trim() || 'All India',
          description: editDraft.description.trim(),
          eligibility: editDraft.eligibility.trim(),
          benefits: editDraft.benefits.trim() || null,
          stipend: editDraft.stipend.trim() || null,
          application_deadline: editDraft.application_deadline.trim() || null,
          application_url: editDraft.application_url.trim(),
          source_url: editDraft.source_url.trim(),
          review_notes: editDraft.review_notes.trim() || null,
        },
      );
      setEditingRecord(updated);
      toast.success('Saved extracted field edits and logged audit trail.');
      await loadWorkspaceData(adminToken);
      const logs = await fetchOpportunityAuditLogs(adminToken, updated.id);
      setAuditLogs(logs);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save edits.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleVerificationDecision = async (
    id: number,
    targetStatus: VerificationStatus,
    notes?: string,
  ) => {
    if (!adminToken) return;
    setActionId(id);
    try {
      const updated = await applyAdminVerificationDecision(
        adminToken,
        id,
        targetStatus,
        notes,
      );
      toast.success(`Updated status to ${updated.verification_status}.`);
      if (editingRecord?.id === id) {
        setEditingRecord(updated);
        const logs = await fetchOpportunityAuditLogs(adminToken, id);
        setAuditLogs(logs);
      }
      await loadWorkspaceData(adminToken);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Verification update failed.',
      );
    } finally {
      setActionId(null);
    }
  };

  const statusCounts = useMemo(() => {
    const counts: Record<VerificationStatus, number> = {
      Verified: 0,
      'Pending Review': 0,
      Discovered: 0,
      Rejected: 0,
      Expired: 0,
    };
    for (const r of records) {
      counts[r.verification_status] = (counts[r.verification_status] ?? 0) + 1;
    }
    return counts;
  }, [records]);

  const filteredRecords = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    return records.filter((item) => {
      if (statusFilter !== 'all' && item.verification_status !== statusFilter) {
        return false;
      }
      if (
        categoryFilter !== 'all' &&
        item.opportunity_type.toLowerCase() !== categoryFilter
      ) {
        return false;
      }
      if (needle) {
        const haystack = [
          item.name,
          item.organization,
          item.state,
          item.opportunity_type,
          item.source_url,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [records, statusFilter, categoryFilter, searchTerm]);

  const filteredUsers = useMemo(() => {
    const needle = userSearchTerm.trim().toLowerCase();
    if (!needle) return registeredUsers;
    return registeredUsers.filter((u) => {
      const haystack = [
        u.name,
        u.email,
        u.profileData.state,
        u.profileData.highestQualification,
        u.profileData.socialCategory,
        u.profileData.branchOrStream,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [registeredUsers, userSearchTerm]);

  const selectedUser = useMemo(() => {
    if (!filteredUsers.length) return null;
    return (
      filteredUsers.find((u) => u.id === selectedUserId) ?? filteredUsers[0]
    );
  }, [filteredUsers, selectedUserId]);

  return (
    <div className="portal-backdrop flex min-h-screen flex-col text-[#123B2A] dark:text-white">
      <PortalHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5DEC9] pb-6 sm:flex-row sm:items-end dark:border-[#75B9B3]/20">
          <div>
            <h1 className="headline-balance font-display text-2xl font-extrabold tracking-tight text-[#123B2A] sm:text-3xl dark:text-white">
              Registered Users &amp; Opportunity Management
            </h1>
            <p className="mt-1.5 text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
              View complete details for each registered user, review extracted
              opportunities, and manage verification statuses.
            </p>
          </div>

          {authStatus?.authenticated && adminToken && (
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => loadWorkspaceData(adminToken)}
                disabled={isLoadingData}
              >
                <RefreshCw
                  className={isLoadingData ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleSignOut}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </Button>
            </div>
          )}
        </div>

        {/* Auth Gate */}
        {authChecking ? (
          <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-8 shadow-xs dark:border-[#75B9B3]/25 dark:bg-[#123B2A]">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="mt-4 h-12 w-full max-w-md" />
          </div>
        ) : !authStatus?.authenticated ? (
          <section
            aria-label="Admin authentication"
            className="mx-auto max-w-lg rounded-[22px] border border-[#E5DEC9] bg-white p-6 shadow-xs sm:p-8 dark:border-[#75B9B3]/25 dark:bg-[#123B2A]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#E8F5EE] text-[#198754]">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#123B2A] dark:text-white">
                  {authStatus?.requiresSetup
                    ? 'Initialize Admin Passcode'
                    : 'Sign In to Admin'}
                </h2>
                <p className="text-xs text-[#355E4B] dark:text-[#FAF8F0]/85">
                  {authStatus?.requiresSetup
                    ? 'Create a server-hashed admin passcode (minimum 8 characters) to protect user records and verification controls.'
                    : authStatus?.envManaged
                      ? 'Enter the server ADMIN_API_KEY to unlock user records and verification.'
                      : 'Enter your administrator passcode to view registered users and manage records.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleAuthSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-secret-input"
                  className="block text-xs font-semibold text-[#123B2A] dark:text-[#FAF8F0]"
                >
                  {authStatus?.requiresSetup
                    ? 'New Admin Passcode'
                    : authStatus?.envManaged
                      ? 'Server ADMIN_API_KEY'
                      : 'Admin Passcode'}
                </label>
                <div className="relative mt-1.5">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#198754] dark:text-[#75B9B3]"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-secret-input"
                    type="password"
                    required
                    minLength={authStatus?.requiresSetup ? 8 : 1}
                    value={authInput}
                    onChange={(e) => setAuthInput(e.target.value)}
                    placeholder={
                      authStatus?.requiresSetup
                        ? 'Enter at least 8 characters'
                        : 'Enter credentials'
                    }
                    className="min-h-[42px] w-full rounded-[14px] border border-[#E5DEC9] bg-white pr-3 pl-9 text-sm text-[#123B2A] focus-visible:border-[#198754] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754]/20 dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
                  />
                </div>
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={authSubmitting}
              >
                {authSubmitting
                  ? 'Verifying...'
                  : authStatus?.requiresSetup
                    ? 'Set Passcode & Unlock'
                    : 'Sign In'}
              </Button>
            </form>
          </section>
        ) : (
          <>
            {/* KPI Summary Cards */}
            <section aria-label="Portal summary metrics">
              <dl className="grid grid-cols-2 gap-4 lg:grid-cols-6">
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-4 shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  <dt className="text-xs font-medium text-[#355E4B] dark:text-[#75B9B3]/80">
                    Registered Users
                  </dt>
                  <dd className="font-mono mt-1 text-2xl font-bold text-[#123B2A] tabular-nums dark:text-[#E8F5EE]">
                    {registeredUsers.length}
                  </dd>
                </div>
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-4 shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  <dt className="text-xs font-medium text-[#355E4B] dark:text-[#75B9B3]/80">
                    Verified &amp; Public
                  </dt>
                  <dd className="font-mono mt-1 text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
                    {statusCounts.Verified}
                  </dd>
                </div>
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-4 shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  <dt className="text-xs font-medium text-[#355E4B] dark:text-[#75B9B3]/80">
                    Pending Review
                  </dt>
                  <dd className="font-mono mt-1 text-2xl font-bold text-[#198754] tabular-nums dark:text-[#F5A623]">
                    {statusCounts['Pending Review']}
                  </dd>
                </div>
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-4 shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  <dt className="text-xs font-medium text-[#355E4B] dark:text-[#75B9B3]/80">
                    Discovered
                  </dt>
                  <dd className="font-mono mt-1 text-2xl font-bold text-[#123B2A] tabular-nums dark:text-[#E8F5EE]">
                    {statusCounts.Discovered}
                  </dd>
                </div>
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-4 shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  <dt className="text-xs font-medium text-[#355E4B] dark:text-[#75B9B3]/80">
                    Expired / Rejected
                  </dt>
                  <dd className="font-mono mt-1 text-2xl font-bold text-[#355E4B] tabular-nums dark:text-[#FAF8F0]">
                    {statusCounts.Expired + statusCounts.Rejected}
                  </dd>
                </div>
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-4 shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  <dt className="text-xs font-medium text-[#355E4B] dark:text-[#75B9B3]/80">
                    Registered Sources
                  </dt>
                  <dd className="font-mono mt-1 text-2xl font-bold text-[#123B2A] tabular-nums dark:text-white">
                    {sources.length}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Local Featured Scheme of the Week Selector */}
            <section
              aria-label="Featured Scheme of the Week"
              className="flex flex-col gap-3 rounded-[20px] border border-[#E5DEC9] bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-[#75B9B3]/20 dark:bg-[#123B2A]"
            >
              <div>
                <h2 className="font-display text-sm font-bold text-[#123B2A] dark:text-[#75B9B3]">
                  Scheme of the Week Highlight (Home Page)
                </h2>
                <p className="text-xs text-[#355E4B] dark:text-[#FAF8F0]/80">
                  Choose which verified portal is highlighted in the featured spotlight on the Home page.
                </p>
              </div>
              <div className="w-full sm:w-72">
                <SelectInput
                  aria-label="Select Scheme of the Week"
                  value={featuredSchemeId || 'pm-internship'}
                  onChange={(e) => {
                    setFeaturedSchemeId(e.target.value);
                    toast.success('Updated featured Scheme of the Week.');
                  }}
                >
                  {RECOMMENDED_PORTALS.map((portal) => (
                    <option key={portal.id} value={portal.id}>
                      {portal.name} ({portal.category})
                    </option>
                  ))}
                </SelectInput>
              </div>
            </section>

            {/* Primary Navigation Tabs */}
            <nav
              aria-label="Admin sections"
              className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DEC9] pb-3 dark:border-[#75B9B3]/20"
            >
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('users')}
                  className={`inline-flex items-center gap-2 rounded-[14px] px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                    activeTab === 'users'
                      ? 'bg-[#198754] text-white'
                      : 'bg-white text-[#123B2A] border border-[#E5DEC9] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FAF8F0]'
                  }`}
                >
                  <Users className="h-4 w-4" aria-hidden="true" />
                  <span>Registered Users ({registeredUsers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('verification')}
                  className={`inline-flex items-center gap-2 rounded-[14px] px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                    activeTab === 'verification'
                      ? 'bg-[#198754] text-white'
                      : 'bg-white text-[#123B2A] border border-[#E5DEC9] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FAF8F0]'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Verification Queue ({records.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('sources')}
                  className={`inline-flex items-center gap-2 rounded-[14px] px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                    activeTab === 'sources'
                      ? 'bg-[#198754] text-white'
                      : 'bg-white text-[#123B2A] border border-[#E5DEC9] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FAF8F0]'
                  }`}
                >
                  <Globe className="h-4 w-4" aria-hidden="true" />
                  <span>Official Sources ({sources.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={`inline-flex items-center gap-2 rounded-[14px] px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                    activeTab === 'history'
                      ? 'bg-[#198754] text-white'
                      : 'bg-white text-[#123B2A] border border-[#E5DEC9] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FAF8F0]'
                  }`}
                >
                  <History className="h-4 w-4" aria-hidden="true" />
                  <span>Sync History &amp; Logs ({jobs.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('assistant')}
                  className={`inline-flex items-center gap-2 rounded-[14px] px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                    activeTab === 'assistant'
                      ? 'bg-[#198754] text-white'
                      : 'bg-white text-[#123B2A] border border-[#E5DEC9] hover:bg-[#FAF8F0] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#FAF8F0]'
                  }`}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Saathi Assistant (
                    {assistantOverview?.reviewQueue.filter((i) => !i.resolved)
                      .length ?? 0}
                    )
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {activeTab === 'sources' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAddSourceModal(true)}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add Official Source</span>
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSyncAllSources}
                  disabled={syncingAll}
                >
                  <DownloadCloud className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {syncingAll
                      ? 'Syncing Active Portals...'
                      : 'Sync All Active Sources'}
                  </span>
                </Button>
              </div>
            </nav>

            {/* TAB 0: Registered Users & Complete Details */}
            {activeTab === 'users' && (
              <section
                aria-label="Registered users and profile details"
                className="grid gap-5 lg:grid-cols-12"
              >
                {/* Users Directory List */}
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white shadow-xs lg:col-span-5 dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  <div className="border-b border-[#E5DEC9] p-4 dark:border-[#75B9B3]/15">
                    <h2 className="font-display text-sm font-bold text-[#123B2A] dark:text-white">
                      People Signed Up ({filteredUsers.length})
                    </h2>
                    <div className="relative mt-2.5">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#198754] dark:text-[#75B9B3]"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={userSearchTerm}
                        onChange={(e) => setUserSearchTerm(e.target.value)}
                        placeholder="Search name, email, state, qualification..."
                        aria-label="Search registered users"
                        className="min-h-[38px] w-full rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 pr-3 pl-9 text-xs text-[#123B2A] placeholder:text-[#355E4B]/65 focus-visible:border-[#198754] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754]/20 dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
                      />
                    </div>
                  </div>

                  {isLoadingData ? (
                    <div className="space-y-2.5 p-4">
                      {[1, 2, 3].map((idx) => (
                        <Skeleton key={idx} className="h-14 w-full rounded-lg" />
                      ))}
                    </div>
                  ) : filteredUsers.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#355E4B] dark:text-[#FAF8F0]/80">
                      {registeredUsers.length === 0
                        ? 'No users have registered yet. Accounts created on the Login / Sign Up page will appear here with all their details.'
                        : 'No registered users match your search.'}
                    </div>
                  ) : (
                    <ul className="max-h-[620px] divide-y divide-[#E5DEC9]/60 overflow-y-auto dark:divide-[#75B9B3]/15">
                      {filteredUsers.map((person) => {
                        const isSelected = selectedUser?.id === person.id;
                        return (
                          <li key={person.id}>
                            <button
                              type="button"
                              onClick={() => setSelectedUserId(person.id)}
                              className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#E8F5EE] dark:bg-[#0C261B]/75'
                                  : 'hover:bg-[#FAF8F0]/75 dark:hover:bg-[#0C261B]/40'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-bold text-[#123B2A] dark:text-white">
                                  {person.name}
                                </p>
                                <p className="truncate text-xs text-[#355E4B] dark:text-[#FAF8F0]/80">
                                  {person.email}
                                </p>
                                <p className="mt-1 text-[11px] font-medium text-[#123B2A] dark:text-[#E8F5EE]">
                                  {[
                                    person.profileData.state || 'State not set',
                                    person.profileData.highestQualification ||
                                      'Qualification not set',
                                  ].join(' · ')}
                                </p>
                              </div>
                              <div className="shrink-0 text-right">
                                <span className="inline-block rounded-md border border-[#E5DEC9] bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#123B2A] tabular-nums dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                                  {person.savedOpportunities.length} saved
                                </span>
                                <p className="mt-1 font-mono text-[10px] text-[#355E4B] tabular-nums dark:text-[#75B9B3]/75">
                                  {formatShortDate(person.lastLoginAt)}
                                </p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Selected Person Full Details Panel */}
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-5 shadow-xs lg:col-span-7 dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  {!selectedUser ? (
                    <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center text-sm text-[#355E4B] dark:text-[#FAF8F0]/80">
                      <Users className="mb-2 h-8 w-8 text-[#355E4B]/70" aria-hidden="true" />
                      <p>Select a user on the left to inspect all details for that person.</p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {/* Header */}
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5DEC9] pb-4 dark:border-[#75B9B3]/20">
                        <div className="flex items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-[#198754] text-lg font-extrabold text-white">
                            {selectedUser.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h2 className="font-display text-lg font-extrabold text-[#123B2A] dark:text-white">
                              {selectedUser.name}
                            </h2>
                            <p className="flex items-center gap-1.5 text-xs text-[#355E4B] dark:text-[#FAF8F0]/85">
                              <Mail className="h-3.5 w-3.5 text-[#198754]" aria-hidden="true" />
                              <span>{selectedUser.email}</span>
                            </p>
                          </div>
                        </div>

                        <div className="text-right font-mono text-[11px] text-[#355E4B] tabular-nums dark:text-[#FAF8F0]/80">
                          <div>ID: {selectedUser.id}</div>
                          <div>Logins: {selectedUser.loginCount}</div>
                          <div>Joined: {formatShortDate(selectedUser.createdAt)}</div>
                          <div>Last Login: {formatShortDate(selectedUser.lastLoginAt)}</div>
                        </div>
                      </div>

                      {/* Basic Information */}
                      <div>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                          Basic &amp; Academic Details
                        </h3>
                        <dl className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Age</dt>
                            <dd className="font-mono mt-0.5 text-xs font-bold text-[#123B2A] tabular-nums dark:text-white">
                              {selectedUser.profileData.age || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">State / UT</dt>
                            <dd className="mt-0.5 text-xs font-bold text-[#123B2A] dark:text-white">
                              {selectedUser.profileData.state || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Gender</dt>
                            <dd className="mt-0.5 text-xs font-bold text-[#123B2A] dark:text-white">
                              {selectedUser.profileData.gender || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Highest Qualification</dt>
                            <dd className="mt-0.5 text-xs font-bold text-[#123B2A] dark:text-white">
                              {selectedUser.profileData.highestQualification || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Academic Year</dt>
                            <dd className="mt-0.5 text-xs font-bold text-[#123B2A] dark:text-white">
                              {selectedUser.profileData.academicYear || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Branch / Stream</dt>
                            <dd className="mt-0.5 text-xs font-bold text-[#123B2A] dark:text-white">
                              {selectedUser.profileData.branchOrStream || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">CGPA / Percentage</dt>
                            <dd className="font-mono mt-0.5 text-xs font-bold text-[#123B2A] tabular-nums dark:text-white">
                              {selectedUser.profileData.cgpaOrPercentage || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Experience Level</dt>
                            <dd className="mt-0.5 text-xs font-bold text-[#123B2A] dark:text-white">
                              {selectedUser.profileData.experience || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Opportunity Track</dt>
                            <dd className="mt-0.5 text-xs font-bold capitalize text-[#123B2A] dark:text-[#E8F5EE]">
                              {selectedUser.opportunityType || 'Not selected'}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      {/* Eligibility & Preferences */}
                      <div>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                          Eligibility &amp; Preferences
                        </h3>
                        <dl className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Social Category</dt>
                            <dd className="mt-0.5 text-xs font-bold text-[#123B2A] dark:text-white">
                              {selectedUser.profileData.socialCategory || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Annual Family Income</dt>
                            <dd className="mt-0.5 text-xs font-bold text-[#123B2A] dark:text-white">
                              {selectedUser.profileData.annualFamilyIncome || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Disability Status</dt>
                            <dd className="mt-0.5 text-xs font-bold text-[#123B2A] dark:text-white">
                              {selectedUser.profileData.disabilityStatus || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Preferred Location</dt>
                            <dd className="mt-0.5 text-xs font-bold text-[#123B2A] dark:text-white">
                              {selectedUser.profileData.preferredLocation || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Preferred Mode</dt>
                            <dd className="mt-0.5 text-xs font-bold text-[#123B2A] dark:text-white">
                              {selectedUser.profileData.preferredMode || 'Not provided'}
                            </dd>
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-2.5 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <dt className="text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">Profile Updated</dt>
                            <dd className="font-mono mt-0.5 text-xs font-bold text-[#123B2A] tabular-nums dark:text-white">
                              {formatShortDate(selectedUser.updatedAt)}
                            </dd>
                          </div>
                        </dl>

                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-3 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <p className="text-[11px] font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                              Skills
                            </p>
                            {selectedUser.profileData.skills.length === 0 ? (
                              <p className="mt-1 text-xs text-[#355E4B]/75 dark:text-[#FAF8F0]/65">
                                None listed
                              </p>
                            ) : (
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {selectedUser.profileData.skills.map((skill) => (
                                  <span
                                    key={skill}
                                    className="rounded-md border border-[#E5DEC9] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#123B2A] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-white"
                                  >
                                    {skill}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 p-3 dark:border-[#75B9B3]/15 dark:bg-[#0C261B]">
                            <p className="text-[11px] font-semibold text-[#355E4B] dark:text-[#75B9B3]/80">
                              Interests
                            </p>
                            {selectedUser.profileData.interests.length === 0 ? (
                              <p className="mt-1 text-xs text-[#355E4B]/75 dark:text-[#FAF8F0]/65">
                                None selected
                              </p>
                            ) : (
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {selectedUser.profileData.interests.map((interest) => (
                                  <span
                                    key={interest}
                                    className="rounded-md border border-[#F5A623]/40 bg-[#FEF0D1] px-2 py-0.5 text-[11px] font-semibold text-[#123B2A] dark:bg-[#123B2A]/50 dark:text-[#FAF8F0]"
                                  >
                                    {interest}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Saved Opportunities */}
                      <div>
                        <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#198754] dark:text-[#75B9B3]">
                          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            Saved Opportunities ({selectedUser.savedOpportunities.length})
                          </span>
                        </h3>
                        {selectedUser.savedOpportunities.length === 0 ? (
                          <p className="mt-2 rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/45 p-3 text-xs text-[#355E4B] dark:border-[#75B9B3]/15 dark:bg-[#0C261B] dark:text-[#FAF8F0]/75">
                            This user has not saved any opportunities yet.
                          </p>
                        ) : (
                          <ul className="mt-2.5 space-y-2">
                            {selectedUser.savedOpportunities.map((saved) => (
                              <li
                                key={saved.id}
                                className="flex items-center justify-between gap-3 rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/60 px-3 py-2.5 text-xs dark:border-[#75B9B3]/20 dark:bg-[#0C261B]"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-bold text-[#123B2A] dark:text-white">
                                    {saved.title}
                                  </p>
                                  <p className="truncate text-[11px] text-[#355E4B] dark:text-[#FAF8F0]/80">
                                    {[saved.category, saved.organization, saved.state]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                  {saved.applicationDeadline && (
                                    <span className="font-mono text-[11px] text-[#355E4B] tabular-nums dark:text-[#75B9B3]">
                                      {saved.applicationDeadline}
                                    </span>
                                  )}
                                  {saved.officialApplicationUrl && (
                                    <a
                                      href={saved.officialApplicationUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      aria-label={`Open ${saved.title}`}
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#E5DEC9] bg-white text-[#123B2A] hover:bg-[#FEF0D1] dark:border-[#75B9B3]/25 dark:bg-[#123B2A] dark:text-[#E8F5EE]"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                    </a>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* TAB 1: Verification Workflow */}
            {activeTab === 'verification' && (
              <section
                aria-label="Verification workflow"
                className="rounded-[20px] border border-[#E5DEC9] bg-white shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]"
              >
                <div className="flex flex-col gap-3 border-b border-[#E5DEC9] p-5 sm:flex-row sm:items-center sm:justify-between dark:border-[#75B9B3]/15">
                  <div className="relative flex-1 max-w-md">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#198754] dark:text-[#75B9B3]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search title, ministry, state, or source URL..."
                      aria-label="Search opportunities"
                      className="min-h-[40px] w-full rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0]/60 pr-3 pl-9 text-sm text-[#123B2A] placeholder:text-[#355E4B]/65 focus-visible:border-[#198754] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754]/20 dark:border-[#75B9B3]/25 dark:bg-[#0C261B] dark:text-white"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-44">
                      <SelectInput
                        aria-label="Filter by verification status"
                        value={statusFilter}
                        onChange={(e) =>
                          setStatusFilter(
                            e.target.value as 'all' | VerificationStatus,
                          )
                        }
                      >
                        <option value="all">All Statuses</option>
                        <option value="Pending Review">Pending Review</option>
                        <option value="Discovered">Discovered</option>
                        <option value="Verified">Verified</option>
                        <option value="Rejected">Rejected</option>
                        <option value="Expired">Expired</option>
                      </SelectInput>
                    </div>

                    <div className="w-40">
                      <SelectInput
                        aria-label="Filter by opportunity type"
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                      >
                        <option value="all">All Types</option>
                        <option value="scholarship">Scholarships</option>
                        <option value="internship">Internships</option>
                        <option value="scheme">Schemes</option>
                        <option value="apprenticeship">Apprenticeships</option>
                      </SelectInput>
                    </div>
                  </div>
                </div>

                {isLoadingData ? (
                  <div className="space-y-3 p-6">
                    {[1, 2, 3, 4].map((idx) => (
                      <Skeleton key={idx} className="h-14 w-full rounded-lg" />
                    ))}
                  </div>
                ) : filteredRecords.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#355E4B] dark:text-[#FAF8F0]/80">
                    No records match the selected verification filters.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#E5DEC9] bg-[#FAF8F0]/85 text-xs font-bold text-[#123B2A] dark:border-[#75B9B3]/20 dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                          <th className="px-5 py-3.5">Opportunity &amp; Notes</th>
                          <th className="px-4 py-3.5">Type &amp; State</th>
                          <th className="px-4 py-3.5">Verification Status</th>
                          <th className="px-4 py-3.5">Deadline</th>
                          <th className="px-5 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5DEC9]/60 dark:divide-[#75B9B3]/15">
                        {filteredRecords.map((item) => {
                          const badge =
                            STATUS_BADGE_MAP[item.verification_status] ??
                            STATUS_BADGE_MAP['Pending Review'];
                          return (
                            <tr
                              key={item.id}
                              className="transition-colors hover:bg-[#FAF8F0]/75 dark:hover:bg-[#0C261B]/40"
                            >
                              <td className="max-w-md px-5 py-4">
                                <p className="font-semibold text-[#123B2A] line-clamp-1 dark:text-white">
                                  {item.name}
                                </p>
                                <p className="mt-0.5 text-xs text-[#355E4B] line-clamp-1 dark:text-[#75B9B3]/80">
                                  {item.organization}
                                </p>
                                {item.review_notes && (
                                  <p className="mt-1 flex items-start gap-1 text-[11px] text-[#123B2A] line-clamp-2 dark:text-[#F5A623]">
                                    <AlertTriangle
                                      className="mt-0.5 h-3 w-3 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>{item.review_notes}</span>
                                  </p>
                                )}
                              </td>
                              <td className="px-4 py-4 text-xs capitalize">
                                <p className="font-bold text-[#123B2A] dark:text-[#E8F5EE]">
                                  {item.opportunity_type}
                                </p>
                                <p className="mt-0.5 text-[#355E4B] dark:text-[#75B9B3]/80">
                                  {item.state}
                                </p>
                              </td>
                              <td className="px-4 py-4">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${badge.bg}`}
                                >
                                  {item.verification_status === 'Verified' ? (
                                    <CheckCircle2
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  ) : item.verification_status === 'Rejected' ? (
                                    <XCircle
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <ShieldAlert
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>{badge.label}</span>
                                </span>
                              </td>
                              <td className="px-4 py-4 font-mono text-xs text-[#355E4B] tabular-nums whitespace-nowrap dark:text-[#FAF8F0]/80">
                                {item.application_deadline || 'Not stated'}
                              </td>
                              <td className="px-5 py-4 text-right">
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  {isValidOfficialUrl(item.source_url) && (
                                    <a
                                      href={item.source_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Preview official source URL"
                                      aria-label={`Open official source for ${item.name}`}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E5DEC9] text-[#355E4B] hover:border-[#198754] hover:text-[#198754] dark:border-[#75B9B3]/25 dark:text-[#FAF8F0]"
                                    >
                                      <ExternalLink
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                    </a>
                                  )}

                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => openEditModal(item)}
                                  >
                                    <Edit3
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Review &amp; Edit</span>
                                  </Button>

                                  {item.verification_status !== 'Verified' && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={actionId === item.id}
                                      onClick={() =>
                                        handleVerificationDecision(
                                          item.id,
                                          'Verified',
                                        )
                                      }
                                    >
                                      <span>Approve</span>
                                    </Button>
                                  )}

                                  {item.verification_status !== 'Rejected' && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      disabled={actionId === item.id}
                                      onClick={() =>
                                        handleVerificationDecision(
                                          item.id,
                                          'Rejected',
                                        )
                                      }
                                      className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                                    >
                                      <span>Reject</span>
                                    </Button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* TAB 2: Official Sources Management */}
            {activeTab === 'sources' && (
              <section
                aria-label="Official sources registry"
                className="rounded-[20px] border border-[#E5DEC9] bg-white shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]"
              >
                <div className="border-b border-[#E5DEC9] px-5 py-4 dark:border-[#75B9B3]/15">
                  <h2 className="font-display text-base font-bold text-[#123B2A] dark:text-white">
                    Official Portal Source Registry
                  </h2>
                  <p className="mt-0.5 text-xs text-[#355E4B] dark:text-[#FAF8F0]/85">
                    Each source enforces SSRF protection, robots.txt compliance,
                    rate limits, and per-source concurrency locks. Access-restricted
                    portals (HTTP 403 WAF) are paused automatically without bypassing
                    controls.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#E5DEC9] bg-[#FAF8F0]/85 text-xs font-bold text-[#123B2A] dark:border-[#75B9B3]/20 dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                        <th className="px-5 py-3.5">Source &amp; URL</th>
                        <th className="px-4 py-3.5">Category / Type</th>
                        <th className="px-4 py-3.5">Sync Status</th>
                        <th className="px-4 py-3.5">Counts</th>
                        <th className="px-4 py-3.5">Schedule</th>
                        <th className="px-5 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DEC9]/60 dark:divide-[#75B9B3]/15">
                      {sources.map((src) => (
                        <tr
                          key={src.id}
                          className="hover:bg-[#FAF8F0]/75 dark:hover:bg-[#0C261B]/40"
                        >
                          <td className="max-w-sm px-5 py-4">
                            <p className="font-semibold text-[#123B2A] dark:text-white">
                              {src.name}
                            </p>
                            <a
                              href={src.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-[#198754] hover:underline break-all dark:text-[#E8F5EE]"
                            >
                              <span>{src.source_url}</span>
                              <ExternalLink
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                            </a>
                            {src.last_error_message && (
                              <p className="mt-1.5 text-[11px] text-[#355E4B] dark:text-[#F5A623]">
                                {src.last_error_message}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-4 text-xs capitalize">
                            <p className="font-semibold text-[#123B2A] dark:text-white">
                              {src.category}
                            </p>
                            <p className="mt-0.5 text-[#355E4B] dark:text-[#FAF8F0]/80">
                              {src.source_type} ({src.access_status})
                            </p>
                          </td>
                          <td className="px-4 py-4 text-xs">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 font-semibold ${
                                src.last_sync_status === 'completed'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : src.last_sync_status === 'access_restricted' ||
                                      src.last_sync_status === 'failed'
                                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                                    : 'border-[#E5DEC9] bg-[#FAF8F0] text-[#123B2A]'
                              }`}
                            >
                              {src.last_sync_status}
                            </span>
                            <p className="mt-1 text-[11px] text-[#355E4B] dark:text-[#FAF8F0]/75">
                              Last: {formatShortDate(src.last_fetched_at)}
                            </p>
                          </td>
                          <td className="px-4 py-4 font-mono text-xs text-[#123B2A] tabular-nums dark:text-[#FAF8F0]">
                            <div>Found: {src.opportunities_discovered}</div>
                            <div>Updated: {src.records_updated}</div>
                          </td>
                          <td className="px-4 py-4 text-xs text-[#355E4B] dark:text-[#FAF8F0]/85">
                            <div>Every {src.sync_interval_minutes}m</div>
                            <button
                              type="button"
                              onClick={() => handleToggleSourceActive(src)}
                              className={`mt-1 font-semibold underline cursor-pointer ${
                                src.active
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : 'text-[#355E4B] dark:text-[#FAF8F0]/70'
                              }`}
                            >
                              {src.active ? 'Active' : 'Disabled'}
                            </button>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={
                                !src.active || syncingSourceId === src.id
                              }
                              onClick={() => handleSyncSourceNow(src)}
                            >
                              <RefreshCw
                                className={
                                  syncingSourceId === src.id
                                    ? 'h-3.5 w-3.5 animate-spin'
                                    : 'h-3.5 w-3.5'
                                }
                                aria-hidden="true"
                              />
                              <span>
                                {syncingSourceId === src.id
                                  ? 'Syncing...'
                                  : 'Sync Now'}
                              </span>
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* TAB 3: Sync History & Scheduler Logs */}
            {activeTab === 'history' && (
              <section
                aria-label="Extraction sync history and scheduler"
                className="space-y-4"
              >
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-5 shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                      <Clock
                        className="h-5 w-5 text-[#198754] dark:text-[#75B9B3]"
                        aria-hidden="true"
                      />
                      <div>
                        <h2 className="font-display text-sm font-bold text-[#123B2A] dark:text-white">
                          Background Sync Scheduler
                        </h2>
                        <p className="text-xs text-[#355E4B] dark:text-[#FAF8F0]/85">
                          Status:{' '}
                          <span className="font-bold text-[#123B2A] dark:text-white">
                            {scheduler?.running ? 'Running' : 'Stopped'}
                          </span>{' '}
                          · Check every {scheduler?.check_interval_seconds ?? 300}s
                          · Last check: {formatShortDate(scheduler?.last_tick_at)}
                        </p>
                      </div>
                    </div>
                    {health && (
                      <div className="text-xs text-[#355E4B] dark:text-[#FAF8F0]">
                        Total verified live:{' '}
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                          {health.verifiedOpportunities}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-[20px] border border-[#E5DEC9] bg-white shadow-xs overflow-x-auto dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  {jobs.length === 0 ? (
                    <div className="p-10 text-center text-sm text-[#355E4B] dark:text-[#FAF8F0]/85">
                      No sync jobs have executed yet. Trigger Sync Now on a
                      source to view detailed extraction logs.
                    </div>
                  ) : (
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#E5DEC9] bg-[#FAF8F0]/85 text-xs font-bold text-[#123B2A] dark:border-[#75B9B3]/20 dark:bg-[#0C261B] dark:text-[#FAF8F0]">
                          <th className="px-5 py-3.5">Job &amp; Source</th>
                          <th className="px-4 py-3.5">Trigger</th>
                          <th className="px-4 py-3.5">Status</th>
                          <th className="px-4 py-3.5">Records</th>
                          <th className="px-4 py-3.5">Error Log</th>
                          <th className="px-5 py-3.5">Started</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5DEC9]/60 dark:divide-[#75B9B3]/15">
                        {jobs.map((job) => (
                          <tr
                            key={job.id}
                            className="hover:bg-[#FAF8F0]/75 dark:hover:bg-[#0C261B]/40"
                          >
                            <td className="px-5 py-3.5 text-xs">
                              <p className="font-semibold text-[#123B2A] dark:text-white">
                                {job.source_name || `Source #${job.source_id}`}
                              </p>
                              <p className="font-mono text-[11px] text-[#355E4B] dark:text-[#75B9B3]/80">
                                Job #{job.id}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-xs capitalize text-[#355E4B] dark:text-[#FAF8F0]">
                              {job.trigger_type}
                            </td>
                            <td className="px-4 py-3.5 text-xs">
                              <span
                                className={`inline-flex rounded-md border px-2 py-0.5 font-semibold ${
                                  job.status === 'completed'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : job.status === 'failed'
                                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                                      : 'border-indigo-200 bg-indigo-50 text-indigo-800'
                                }`}
                              >
                                {job.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs text-[#123B2A] tabular-nums dark:text-[#FAF8F0]">
                              {job.records_extracted} found ·{' '}
                              {job.records_created} new · {job.records_updated}{' '}
                              upd
                            </td>
                            <td className="max-w-xs px-4 py-3.5 text-xs text-rose-700 dark:text-rose-300">
                              {job.error_message || '—'}
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs text-[#355E4B] whitespace-nowrap dark:text-[#FAF8F0]/80">
                              {formatShortDate(job.started_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </section>
            )}

            {/* TAB 4: Saathi Assistant Analytics, RAG Index & Review Queue */}
            {activeTab === 'assistant' && (
              <section
                aria-label="Saathi Assistant overview and feedback queue"
                className="space-y-5"
              >
                {/* Assistant KPIs & Re-index Action */}
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-5 shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#123B2A] dark:text-[#E8F5EE]">
                        Saathi Assistant Knowledge Base &amp; Chats
                      </h2>
                      <p className="mt-0.5 text-xs text-[#355E4B] dark:text-[#FAF8F0]/80">
                        Model: {assistantOverview?.ragStatus.embeddingModel ?? 'gemini-embedding-2'} ·{' '}
                        {assistantOverview?.ragStatus.schemeCount ?? 0} schemes ·{' '}
                        {assistantOverview?.ragStatus.chunkCount ?? 0} chunks (
                        {assistantOverview?.ragStatus.embeddedChunkCount ?? 0} embedded) · Last indexed:{' '}
                        {formatShortDate(assistantOverview?.ragStatus.indexedAt)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleReindexRag}
                      disabled={reindexingRag}
                    >
                      <RefreshCw
                        className={
                          reindexingRag ? 'h-4 w-4 animate-spin' : 'h-4 w-4'
                        }
                        aria-hidden="true"
                      />
                      <span>
                        {reindexingRag ? 'Re-indexing...' : 'Re-index data'}
                      </span>
                    </Button>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0]/70 p-3 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                      <dt className="text-[11px] font-semibold text-[#355E4B] dark:text-[#75B9B3]">
                        Chats Today
                      </dt>
                      <dd className="font-mono mt-1 text-xl font-bold text-[#123B2A] tabular-nums dark:text-white">
                        {assistantOverview?.chatsToday ?? 0}
                      </dd>
                    </div>
                    <div className="rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0]/70 p-3 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                      <dt className="text-[11px] font-semibold text-[#355E4B] dark:text-[#75B9B3]">
                        Total AI Chats
                      </dt>
                      <dd className="font-mono mt-1 text-xl font-bold text-[#123B2A] tabular-nums dark:text-white">
                        {assistantOverview?.totalChats ?? 0}
                      </dd>
                    </div>
                    <div className="rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0]/70 p-3 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                      <dt className="text-[11px] font-semibold text-[#355E4B] dark:text-[#75B9B3]">
                        Unresolved Review Items
                      </dt>
                      <dd className="font-mono mt-1 text-xl font-bold text-[#198754] tabular-nums dark:text-[#F5A623]">
                        {assistantOverview?.reviewQueue.filter((i) => !i.resolved)
                          .length ?? 0}
                      </dd>
                    </div>
                    <div className="rounded-[14px] border border-[#E5DEC9] bg-[#FAF8F0]/70 p-3 dark:border-[#75B9B3]/20 dark:bg-[#0C261B]">
                      <dt className="text-[11px] font-semibold text-[#355E4B] dark:text-[#75B9B3]">
                        Indexed Chunks
                      </dt>
                      <dd className="font-mono mt-1 text-xl font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
                        {assistantOverview?.ragStatus.chunkCount ?? 0}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Chats Per Day */}
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white p-5 shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  <h3 className="font-display text-sm font-bold text-[#123B2A] dark:text-white">
                    Chats Per Day
                  </h3>
                  {!assistantOverview?.chatsPerDay.length ? (
                    <p className="mt-2 text-xs text-[#355E4B] dark:text-[#FAF8F0]/75">
                      No assistant chat queries recorded yet.
                    </p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {assistantOverview.chatsPerDay.map((row) => (
                        <div
                          key={row.date}
                          className="rounded-[12px] border border-[#E5DEC9] bg-[#FAF8F0]/70 px-3 py-1.5 text-xs dark:border-[#75B9B3]/20 dark:bg-[#0C261B]"
                        >
                          <span className="font-mono font-semibold text-[#355E4B] dark:text-[#75B9B3]">
                            {row.date}:
                          </span>{' '}
                          <span className="font-mono font-bold text-[#123B2A] dark:text-white">
                            {row.count}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Unanswered, Downvoted & Reported Questions */}
                <div className="rounded-[20px] border border-[#E5DEC9] bg-white shadow-xs dark:border-[#75B9B3]/20 dark:bg-[#123B2A]">
                  <div className="border-b border-[#E5DEC9] px-5 py-4 dark:border-[#75B9B3]/15">
                    <h3 className="font-display text-sm font-bold text-[#123B2A] dark:text-white">
                      Unanswered, Downvoted &amp; Reported Questions
                    </h3>
                    <p className="mt-0.5 text-xs text-[#355E4B] dark:text-[#FAF8F0]/80">
                      PII-redacted feedback queue for verifying scheme knowledge and fixing gaps.
                    </p>
                  </div>

                  {!assistantOverview?.reviewQueue.length ? (
                    <div className="p-8 text-center text-xs text-[#355E4B] dark:text-[#FAF8F0]/75">
                      No unanswered, downvoted, or reported questions yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E5DEC9]/60 dark:divide-[#75B9B3]/15">
                      {assistantOverview.reviewQueue.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-start"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span
                                className={`rounded-md border px-2 py-0.5 font-bold capitalize ${
                                  item.rating === 'report'
                                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                                    : item.rating === 'down'
                                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                                      : 'border-indigo-200 bg-indigo-50 text-indigo-800'
                                }`}
                              >
                                {item.rating === 'report'
                                  ? 'Reported Wrong Info'
                                  : item.rating === 'down'
                                    ? 'Downvoted'
                                    : 'Unanswered'}
                              </span>
                              <span className="font-mono text-[#355E4B] dark:text-[#75B9B3]/80">
                                {formatShortDate(item.created_at)} · Lang:{' '}
                                {item.language.toUpperCase()}
                              </span>
                              {item.resolved && (
                                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800">
                                  Resolved
                                </span>
                              )}
                            </div>
                            <p className="text-sm font-bold text-[#123B2A] dark:text-white">
                              Q: {item.question}
                            </p>
                            <p className="text-xs text-[#355E4B] line-clamp-3 dark:text-[#FAF8F0]/85">
                              A: {item.answer}
                            </p>
                            {item.reason && (
                              <p className="text-[11px] font-medium text-[#355E4B] dark:text-[#75B9B3]">
                                Note: {item.reason}
                              </p>
                            )}
                          </div>

                          <div className="shrink-0">
                            {!item.resolved && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  handleResolveAssistantItem(item.id)
                                }
                              >
                                <CheckCircle2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>Mark Resolved</span>
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <PortalFooter />

      {/* Add Source Modal */}
      <Dialog open={showAddSourceModal} onOpenChange={setShowAddSourceModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Register Official Portal Source</DialogTitle>
            <DialogDescription>
              Add a verified government portal, ministry webpage, or PDF document
              URL. Private or local URLs are blocked automatically.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddSource} className="space-y-4 px-6 py-4">
            <div>
              <label
                htmlFor="src-name"
                className="block text-xs font-semibold text-slate-700"
              >
                Source Name
              </label>
              <input
                id="src-name"
                required
                minLength={2}
                value={newSourceName}
                onChange={(e) => setNewSourceName(e.target.value)}
                placeholder="e.g., AICTE Scholarship Announcements"
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="src-url"
                className="block text-xs font-semibold text-slate-700"
              >
                Official URL
              </label>
              <input
                id="src-url"
                type="url"
                required
                value={newSourceUrl}
                onChange={(e) => setNewSourceUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="src-cat"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Category
                </label>
                <SelectInput
                  id="src-cat"
                  value={newSourceCategory}
                  onChange={(e) =>
                    setNewSourceCategory(e.target.value as SourceCategory)
                  }
                >
                  <option value="schemes">Schemes</option>
                  <option value="scholarships">Scholarships</option>
                  <option value="internships">Internships</option>
                  <option value="apprenticeships">Apprenticeships</option>
                  <option value="all">All</option>
                </SelectInput>
              </div>
              <div>
                <label
                  htmlFor="src-type"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Source Type
                </label>
                <SelectInput
                  id="src-type"
                  value={newSourceType}
                  onChange={(e) => setNewSourceType(e.target.value as SourceType)}
                >
                  <option value="webpage">Webpage</option>
                  <option value="PDF">PDF</option>
                  <option value="API">API</option>
                  <option value="feed">Feed</option>
                </SelectInput>
              </div>
            </div>
            <div>
              <label
                htmlFor="src-int"
                className="block text-xs font-semibold text-slate-700"
              >
                Sync Interval (Minutes)
              </label>
              <input
                id="src-int"
                type="number"
                min={15}
                max={43200}
                value={newSourceInterval}
                onChange={(e) => setNewSourceInterval(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-slate-300 px-3 text-sm"
              />
            </div>
            <DialogFooter className="-mx-6 -mb-4 mt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddSourceModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingSource}>
                {savingSource ? 'Registering...' : 'Register Source'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review, Edit Fields & Audit Trail Modal */}
      <Dialog
        open={Boolean(editingRecord)}
        onOpenChange={(open) => {
          if (!open) setEditingRecord(null);
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Review Extracted Record</DialogTitle>
            <DialogDescription>
              Verify extracted details against the original official link, edit
              incomplete fields, and approve, reject, or mark expired.
            </DialogDescription>
          </DialogHeader>

          {editingRecord && (
            <div className="max-h-[65vh] space-y-5 overflow-y-auto px-6 py-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-700">
                    Current Status:{' '}
                  </span>
                  <span className="font-bold text-indigo-800">
                    {editingRecord.verification_status}
                  </span>
                  {editingRecord.confidence_score != null && (
                    <span className="ml-3 text-slate-500">
                      Extraction confidence:{' '}
                      {(editingRecord.confidence_score * 100).toFixed(0)}%
                    </span>
                  )}
                </div>
                {isValidOfficialUrl(editingRecord.source_url) && (
                  <a
                    href={editingRecord.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
                  >
                    <span>Open Original Source</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Opportunity Name
                  </label>
                  <input
                    value={editDraft.name}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, name: e.target.value })
                    }
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Ministry / Organization
                  </label>
                  <input
                    value={editDraft.organization}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        organization: e.target.value,
                      })
                    }
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    State / Applicability
                  </label>
                  <input
                    value={editDraft.state}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, state: e.target.value })
                    }
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Application Deadline (YYYY-MM-DD)
                  </label>
                  <input
                    value={editDraft.application_deadline}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        application_deadline: e.target.value,
                      })
                    }
                    placeholder="Leave empty if unknown"
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Benefits / Scholarship Amount
                  </label>
                  <input
                    value={editDraft.benefits}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, benefits: e.target.value })
                    }
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Official Application URL
                  </label>
                  <input
                    value={editDraft.application_url}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        application_url: e.target.value,
                      })
                    }
                    className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Eligibility Summary
                </label>
                <textarea
                  rows={3}
                  value={editDraft.eligibility}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, eligibility: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Reviewer Notes
                </label>
                <input
                  value={editDraft.review_notes}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, review_notes: e.target.value })
                  }
                  placeholder="Note missing criteria or confirmation details..."
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              {/* Audit Trail */}
              <div className="border-t border-slate-200 pt-4">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                  <Database className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Verification Audit Log</span>
                </h3>
                {loadingAudit ? (
                  <p className="mt-2 text-xs text-slate-500">Loading history...</p>
                ) : auditLogs.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">
                    No prior changes recorded for this record.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {auditLogs.slice(0, 8).map((log) => (
                      <li
                        key={log.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center justify-between font-semibold text-slate-800">
                          <span className="capitalize">
                            {log.action.replace(/_/g, ' ')} ({log.actor})
                          </span>
                          <span className="font-mono text-[11px] font-normal text-slate-500">
                            {formatShortDate(log.created_at)}
                          </span>
                        </div>
                        {log.previous_status !== log.new_status && (
                          <p className="mt-0.5 text-slate-600">
                            Status: {log.previous_status ?? 'none'} →{' '}
                            {log.new_status}
                          </p>
                        )}
                        {log.notes && (
                          <p className="mt-0.5 text-slate-500">{log.notes}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="flex-wrap justify-between">
            <div className="flex flex-wrap gap-2">
              {editingRecord && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    disabled={actionId === editingRecord.id}
                    onClick={() =>
                      handleVerificationDecision(
                        editingRecord.id,
                        'Verified',
                        editDraft.review_notes || undefined,
                      )
                    }
                  >
                    Approve (Verified)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={actionId === editingRecord.id}
                    onClick={() =>
                      handleVerificationDecision(
                        editingRecord.id,
                        'Expired',
                        editDraft.review_notes || undefined,
                      )
                    }
                  >
                    Mark Expired
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-rose-700 hover:bg-rose-50"
                    disabled={actionId === editingRecord.id}
                    onClick={() =>
                      handleVerificationDecision(
                        editingRecord.id,
                        'Rejected',
                        editDraft.review_notes || undefined,
                      )
                    }
                  >
                    Reject
                  </Button>
                </>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingRecord(null)}
              >
                Close
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={savingEdit}
                onClick={handleSaveFieldEdits}
              >
                {savingEdit ? 'Saving...' : 'Save Field Edits'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
