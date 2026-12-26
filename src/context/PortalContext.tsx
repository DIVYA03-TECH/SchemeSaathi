import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  isGoogleSignInInProgress,
  signOutFirebase,
  subscribeFirebaseAuthState,
} from '../lib/firebase';
import {
  loginWithGoogle,
  logoutAccount,
  syncUserProfileToServer,
  toSavedOpportunitySnapshots,
  type AuthSessionResponse,
  type UserPublicRecord,
} from '../services/authService';
import {
  INITIAL_USER_PROFILE,
  type OpportunityRecord,
  type OpportunityType,
  type UserProfileData,
} from '../types/portal';

export const MAX_COMPARE_ITEMS = 3;

interface PortalContextValue {
  opportunityType: OpportunityType | null;
  setOpportunityType: (type: OpportunityType | null) => void;
  profileData: UserProfileData;
  setProfileData: (data: UserProfileData) => void;
  updateProfileField: <K extends keyof UserProfileData>(
    field: K,
    value: UserProfileData[K],
  ) => void;
  savedOpportunities: OpportunityRecord[];
  isOpportunitySaved: (id: string) => boolean;
  toggleSaveOpportunity: (opportunity: OpportunityRecord) => void;
  removeSavedOpportunity: (id: string) => void;
  compareOpportunities: OpportunityRecord[];
  isInCompare: (id: string) => boolean;
  toggleCompareOpportunity: (
    opportunity: OpportunityRecord,
  ) => 'added' | 'removed' | 'limit_reached';
  clearCompare: () => void;
  onboardingCompleted: boolean;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  featuredSchemeId: string | null;
  setFeaturedSchemeId: (id: string | null) => void;
  resetPortal: () => void;
  authToken: string | null;
  currentUser: UserPublicRecord | null;
  authChecking: boolean;
  applyAuthSession: (session: AuthSessionResponse) => void;
  logoutUserSession: () => Promise<void>;
}

const STORAGE_KEY = 'isip_portal_state_v1';
const SAVED_STORAGE_KEY = 'isip_saved_opportunities_v1';
const COMPARE_STORAGE_KEY = 'schemesaathi_compare_v1';
const ONBOARDING_STORAGE_KEY = 'schemesaathi_welcome_seen_v2';
const FEATURED_STORAGE_KEY = 'schemesaathi_featured_id_v1';

const PortalContext = createContext<PortalContextValue | undefined>(undefined);

function loadStoredState(): {
  opportunityType: OpportunityType | null;
  profileData: UserProfileData;
} {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { opportunityType: null, profileData: INITIAL_USER_PROFILE };
    }
    const parsed = JSON.parse(raw) as {
      opportunityType?: OpportunityType | null;
      profileData?: Partial<UserProfileData>;
    };
    return {
      opportunityType: parsed.opportunityType ?? null,
      profileData: {
        ...INITIAL_USER_PROFILE,
        ...(parsed.profileData ?? {}),
      },
    };
  } catch {
    return { opportunityType: null, profileData: INITIAL_USER_PROFILE };
  }
}

function loadArrayFromLocalStorage(key: string): OpportunityRecord[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OpportunityRecord[]) : [];
  } catch {
    return [];
  }
}

function getUserOnboardingKey(userId: string): string {
  return `${ONBOARDING_STORAGE_KEY}:${userId}`;
}

function loadUserOnboardingDone(userId: string): boolean {
  try {
    return localStorage.getItem(getUserOnboardingKey(userId)) === 'true';
  } catch {
    return false;
  }
}

function loadFeaturedSchemeId(): string | null {
  try {
    return localStorage.getItem(FEATURED_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

function hasPopulatedProfileFields(profile: UserProfileData): boolean {
  return Boolean(
    profile.age ||
      profile.state ||
      profile.gender ||
      profile.highestQualification ||
      profile.academicYear ||
      profile.branchOrStream ||
      profile.cgpaOrPercentage ||
      profile.experience ||
      profile.socialCategory ||
      profile.annualFamilyIncome ||
      profile.disabilityStatus ||
      profile.preferredLocation ||
      profile.preferredMode ||
      profile.skills.length > 0 ||
      profile.interests.length > 0,
  );
}

export function PortalProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(loadStoredState);
  const [opportunityType, setOpportunityType] =
    useState<OpportunityType | null>(initial.opportunityType);
  const [profileData, setProfileData] = useState<UserProfileData>(
    initial.profileData,
  );
  const [savedOpportunities, setSavedOpportunities] = useState<
    OpportunityRecord[]
  >(() => loadArrayFromLocalStorage(SAVED_STORAGE_KEY));
  const [compareOpportunities, setCompareOpportunities] = useState<
    OpportunityRecord[]
  >(() =>
    loadArrayFromLocalStorage(COMPARE_STORAGE_KEY).slice(0, MAX_COMPARE_ITEMS),
  );
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(false);
  const [featuredSchemeId, setFeaturedSchemeIdState] = useState<string | null>(
    loadFeaturedSchemeId,
  );

  // Hold user Bearer session strictly in memory — never in localStorage/sessionStorage
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserPublicRecord | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const lastSyncedSignatureRef = useRef<string>('');
  const savedMutatedLocallyRef = useRef<boolean>(false);
  const hasAttemptedGoogleRestoreRef = useRef<boolean>(false);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ opportunityType, profileData }),
      );
    } catch {
      // Ignore storage quota / private mode issues
    }
  }, [opportunityType, profileData]);

  useEffect(() => {
    try {
      localStorage.setItem(
        SAVED_STORAGE_KEY,
        JSON.stringify(savedOpportunities),
      );
    } catch {
      // Ignore storage quota / private mode issues
    }
  }, [savedOpportunities]);

  useEffect(() => {
    try {
      localStorage.setItem(
        COMPARE_STORAGE_KEY,
        JSON.stringify(compareOpportunities),
      );
    } catch {
      // Ignore storage quota / private mode issues
    }
  }, [compareOpportunities]);

  // Keep authenticated user's server profile & saved opportunities synced automatically
  useEffect(() => {
    if (!authToken || !currentUser) return;
    const includeSaved =
      savedMutatedLocallyRef.current || savedOpportunities.length > 0;
    const snapshot = {
      opportunityType,
      profileData,
      savedOpportunities: includeSaved
        ? toSavedOpportunitySnapshots(savedOpportunities)
        : currentUser.savedOpportunities,
    };
    const nextSig = JSON.stringify(snapshot);
    if (nextSig === lastSyncedSignatureRef.current) {
      return;
    }

    const timer = window.setTimeout(() => {
      lastSyncedSignatureRef.current = nextSig;
      void syncUserProfileToServer(authToken, {
        opportunityType,
        profileData,
        savedOpportunities: includeSaved ? savedOpportunities : undefined,
      })
        .then((updatedUser) => {
          setCurrentUser(updatedUser);
        })
        .catch(() => {
          // Allow future retry if transient error occurred
          lastSyncedSignatureRef.current = '';
        });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [authToken, currentUser, opportunityType, profileData, savedOpportunities]);

  const applyAuthSession = useCallback((session: AuthSessionResponse) => {
    setAuthToken(session.token);
    setCurrentUser(session.user);
    savedMutatedLocallyRef.current = false;

    const serverProfile: UserProfileData = {
      ...INITIAL_USER_PROFILE,
      ...(session.user.profileData ?? {}),
    };
    const nextType = session.user.opportunityType ?? null;
    const serverHasProfile = hasPopulatedProfileFields(serverProfile);

    if (serverHasProfile) {
      setProfileData(serverProfile);
    }
    if (nextType) {
      setOpportunityType(nextType);
    }

    const effectiveSaved =
      savedOpportunities.length > 0
        ? toSavedOpportunitySnapshots(savedOpportunities)
        : (session.user.savedOpportunities ?? []);

    const userOnboarded = loadUserOnboardingDone(session.user.id);
    setOnboardingCompleted(userOnboarded);

    lastSyncedSignatureRef.current = JSON.stringify({
      opportunityType: nextType ?? opportunityType,
      profileData: serverHasProfile ? serverProfile : profileData,
      savedOpportunities: effectiveSaved,
    });
  }, [opportunityType, profileData, savedOpportunities]);

  useEffect(() => {
    const unsubscribe = subscribeFirebaseAuthState((firebaseUser) => {
      if (!firebaseUser) {
        setAuthChecking(false);
        return;
      }
      if (
        authToken ||
        hasAttemptedGoogleRestoreRef.current ||
        isGoogleSignInInProgress()
      ) {
        setAuthChecking(false);
        return;
      }
      hasAttemptedGoogleRestoreRef.current = true;
      void firebaseUser
        .getIdToken()
        .then((idToken) =>
          loginWithGoogle({
            idToken,
            opportunityType: initial.opportunityType,
            profileData: initial.profileData,
            savedOpportunities,
          }),
        )
        .then((session) => {
          applyAuthSession(session);
        })
        .catch(() => {
          // Stay signed out if server verification fails or session was revoked
        })
        .finally(() => {
          setAuthChecking(false);
        });
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const logoutUserSession = useCallback(async () => {
    const tok = authToken;
    hasAttemptedGoogleRestoreRef.current = false;
    setAuthToken(null);
    setCurrentUser(null);
    setOnboardingCompleted(false);
    setOpportunityType(null);
    setProfileData(INITIAL_USER_PROFILE);
    lastSyncedSignatureRef.current = '';
    savedMutatedLocallyRef.current = false;
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    await Promise.all([logoutAccount(tok), signOutFirebase()]);
  }, [authToken]);

  const updateProfileField = <K extends keyof UserProfileData>(
    field: K,
    value: UserProfileData[K],
  ) => {
    setProfileData((prev) => ({ ...prev, [field]: value }));
  };

  const isOpportunitySaved = (id: string) =>
    savedOpportunities.some((item) => item.id === id);

  const toggleSaveOpportunity = (opportunity: OpportunityRecord) => {
    savedMutatedLocallyRef.current = true;
    setSavedOpportunities((prev) => {
      if (prev.some((item) => item.id === opportunity.id)) {
        return prev.filter((item) => item.id !== opportunity.id);
      }
      return [opportunity, ...prev];
    });
  };

  const removeSavedOpportunity = (id: string) => {
    savedMutatedLocallyRef.current = true;
    setSavedOpportunities((prev) => prev.filter((item) => item.id !== id));
  };

  const isInCompare = (id: string) =>
    compareOpportunities.some((item) => item.id === id);

  const toggleCompareOpportunity = (
    opportunity: OpportunityRecord,
  ): 'added' | 'removed' | 'limit_reached' => {
    const exists = compareOpportunities.some(
      (item) => item.id === opportunity.id,
    );
    if (exists) {
      setCompareOpportunities((prev) =>
        prev.filter((item) => item.id !== opportunity.id),
      );
      return 'removed';
    }
    if (compareOpportunities.length >= MAX_COMPARE_ITEMS) {
      return 'limit_reached';
    }
    setCompareOpportunities((prev) => [...prev, opportunity]);
    return 'added';
  };

  const clearCompare = () => {
    setCompareOpportunities([]);
  };

  const completeOnboarding = () => {
    setOnboardingCompleted(true);
    try {
      if (currentUser?.id) {
        localStorage.setItem(getUserOnboardingKey(currentUser.id), 'true');
      }
      localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    } catch {
      // Ignore
    }
  };

  const resetOnboarding = () => {
    setOnboardingCompleted(false);
    try {
      if (currentUser?.id) {
        localStorage.removeItem(getUserOnboardingKey(currentUser.id));
      }
      localStorage.removeItem(ONBOARDING_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const setFeaturedSchemeId = (id: string | null) => {
    setFeaturedSchemeIdState(id);
    try {
      if (id) {
        localStorage.setItem(FEATURED_STORAGE_KEY, id);
      } else {
        localStorage.removeItem(FEATURED_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  };

  const resetPortal = () => {
    setOpportunityType(null);
    setProfileData(INITIAL_USER_PROFILE);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <PortalContext.Provider
      value={{
        opportunityType,
        setOpportunityType,
        profileData,
        setProfileData,
        updateProfileField,
        savedOpportunities,
        isOpportunitySaved,
        toggleSaveOpportunity,
        removeSavedOpportunity,
        compareOpportunities,
        isInCompare,
        toggleCompareOpportunity,
        clearCompare,
        onboardingCompleted,
        completeOnboarding,
        resetOnboarding,
        featuredSchemeId,
        setFeaturedSchemeId,
        resetPortal,
        authToken,
        currentUser,
        authChecking,
        applyAuthSession,
        logoutUserSession,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error('usePortal must be used within a PortalProvider');
  }
  return ctx;
}
