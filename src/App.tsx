import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, X } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import type {
  AdminPreviewRole,
  AppTab,
  ChurchArea,
  DevotionalDay,
  DevotionalPlan,
  GeneratePlanInput,
  GroupDevotional,
  HighlightedVerseItem,
  HighlightTone,
  MemberComplianceSummary,
  GroupMemberRecord,
  MemberPlanProgress,
  MemberPrivateReflections,
  PastorRecord,
  ReminderConfig,
  RoleNotificationAudience,
  RoleWeeklyNotification,
  UserRole,
} from './types/devotional';
import {
  addPastorRecord,
  checkUserAdminDoc,
  checkUserPastorDoc,
  deleteCustomVerseFromFirestore,
  deleteGroupDevotional,
  deleteGroupMember,
  ensureUserProfileAndMembership,
  fetchGroupDevotionals,
  fetchPastors,
  removePastorRecord,
  subscribeGroupDevotionals,
  fetchGroupMembers,
  fetchMemberPrivateReflectionsMap,
  fetchMemberProgressMap,
  fetchMembersComplianceForAdmin,
  fetchUserCustomVerses,
  loadLocalCustomVerses,
  loadLocalDemoGroupDevotionals,
  loadLocalDemoProgress,
  loadPersistedGroupDevotionals,
  recordPlanIdAsDeleted,
  saveCustomVerseToFirestore,
  saveGroupDevotional,
  saveLocalCustomVerses,
  saveLocalDemoGroupDevotionals,
  saveLocalDemoProgress,
  saveMemberPrivateReflections,
  saveMemberProgress,
  savePersistedGroupDevotionals,
  replacePersistedGroupDevotionals,
  toggleMemberActive,
  subscribeMemberActive,
  saveMemberDisplayName,
  saveAccountDisplayName,
  fetchChurchAreas,
  saveChurchArea,
  fetchChurchAreaForLeader,
  fetchChurchAreaById,
  saveChurchAreaDevotional,
  subscribeChurchArea,
  saveMemberArea,
} from './services/devotionalStorage';
import {
  buildGroupDevotionalPayload,
  buildPreviewRoleNotification,
  createBlankPastorTemplatePlan,
  extractMemberProgressPayload,
  extractPlanHighlightedVerses,
  extractPrivateReflectionsPayload,
  generateSafeId,
  getEffectiveAreaAssignedWeekStart,
  getFirstAccessibleDay,
  getGroupDevotionalWeekStatus,
  getNextMondayDateKey,
  getNextPendingDay,
  getReminderMinuteKey,
  getRoleWeeklyNotifications,
  isAdminEmail,
  isDevotionalDayLocked,
  mergeGroupDevotionalWithProgress,
  normalizeDayContent,
  resolveEffectiveChurchArea,
  sanitizePlan,
  shouldAssignForNextWeek,
  shouldTriggerReminder,
} from './utils/planLogic';
import {
  dispatchDevotionalPushNotification,
  getNotificationPermission,
  registerReminderServiceWorker,
  requestPushPermission,
  type PushPermissionState,
} from './utils/notifications';
import { TopNav } from './components/TopNav';
import { AdminPreviewBar } from './components/AdminPreviewBar';
import { AuthGate } from './components/AuthGate';
import { MemberNameModal } from './components/MemberNameModal';
import { PlanCreator } from './components/PlanCreator';
import { PastorAreasView } from './components/PastorAreasView';
import { DevotionalEditor } from './components/DevotionalEditor';
import { PlanReader } from './components/PlanReader';
import { PlanLibrary } from './components/PlanLibrary';
import { GroupMembersView } from './components/GroupMembersView';
import { HighlightedVersesView } from './components/HighlightedVersesView';
import { RemindersCenter } from './components/RemindersCenter';
import { RoleNotificationBanner } from './components/RoleNotificationBanner';
import { SettingsView } from './components/SettingsView';
import { registerDevicePushToken, unregisterDevicePushToken } from './services/pushNotifications';
import { clearQuizAnswers } from './components/ComprehensionQuiz';

function detectLocalhostDemoRole(): UserRole | null {
  if (typeof window === 'undefined') return null;
  const host = window.location.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') return null;
  const demo = new URLSearchParams(window.location.search).get('demo');
  if (demo === 'admin' || demo === 'member' || demo === 'pastor') return demo;
  return null;
}

export default function App() {
  const demoRole = useMemo(() => detectLocalhostDemoRole(), []);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(() => Boolean(demoRole));
  const [isAdmin, setIsAdmin] = useState<boolean>(() => demoRole === 'admin');
  const [isPastor, setIsPastor] = useState<boolean>(() => demoRole === 'pastor');
  const [memberPaused, setMemberPaused] = useState(false);
  const [accountDisplayName, setAccountDisplayName] = useState('');
  const [isSavingAccountName, setIsSavingAccountName] = useState(false);
  const [groupMembers, setGroupMembers] = useState<GroupMemberRecord[]>([]);
  const [pastors, setPastors] = useState<PastorRecord[]>([]);
  const [churchAreas, setChurchAreas] = useState<ChurchArea[]>([]);
  const [leaderArea, setLeaderArea] = useState<ChurchArea | null>(null);
  const [memberArea, setMemberArea] = useState<ChurchArea | null>(null);
  const [memberNameRequired, setMemberNameRequired] = useState(false);
  const [isSavingMemberName, setIsSavingMemberName] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);

  const [groupDevotionals, setGroupDevotionals] = useState<GroupDevotional[]>(() =>
    loadPersistedGroupDevotionals()
  );
  const [memberProgressMap, setMemberProgressMap] = useState<Record<string, MemberPlanProgress>>(
    () => (demoRole ? loadLocalDemoProgress(demoRole) : {})
  );
  const [memberPrivateReflectionsMap, setMemberPrivateReflectionsMap] = useState<
    Record<string, MemberPrivateReflections>
  >({});
  const [customVerses, setCustomVerses] = useState<HighlightedVerseItem[]>(() =>
    demoRole ? loadLocalCustomVerses(demoRole) : []
  );
  const [memberSummaries, setMemberSummaries] = useState<MemberComplianceSummary[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);

  const [activePlanId, setActivePlanId] = useState<string | null>(() => {
    const loaded = loadPersistedGroupDevotionals();
    return loaded[0]?.id ?? null;
  });
  const [selectedDayNumber, setSelectedDayNumber] = useState<number>(1);

  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get('view');
    const supportedTabs: AppTab[] = [
      'create', 'library', 'area-selection', 'areas', 'reader', 'editor',
      'members', 'settings', 'verses', 'reminders', 'shared',
    ];
    if (requestedTab && supportedTabs.includes(requestedTab as AppTab)) return requestedTab as AppTab;
    if (demoRole === 'admin' || demoRole === 'pastor') return 'create';
    return 'library';
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStage, setGenerationStage] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [isTogglingPublish, setIsTogglingPublish] = useState(false);
  const [isSavingEditor, setIsSavingEditor] = useState(false);
  const [editingDraftPlan, setEditingDraftPlan] = useState<DevotionalPlan | null>(null);
  const [editorInitialDay, setEditorInitialDay] = useState<number>(1);
  const [isRefiningDay, setIsRefiningDay] = useState(false);
  const [repairingPlanId, setRepairingPlanId] = useState<string | null>(null);

  const [permissionState, setPermissionState] = useState<PushPermissionState>(() =>
    getNotificationPermission()
  );

  useEffect(() => {
    if (!authReady || !user?.uid || demoRole || getNotificationPermission() !== 'granted') return;
    void registerDevicePushToken(user.uid)
      .then(() => setPermissionState('granted'))
      .catch((error) => {
        console.error('Could not register this device for remote push notifications:', error);
        setPermissionState('setup-required');
      });
  }, [authReady, user?.uid, demoRole]);
  const [lastNotificationPreview, setLastNotificationPreview] = useState<{
    title: string;
    body: string;
  } | null>(null);
  const [bannerToast, setBannerToast] = useState<string | null>(null);
  const [clockTick, setClockTick] = useState<number>(() => Date.now());
  const [dismissedRoleNotifIds, setDismissedRoleNotifIds] = useState<string[]>([]);
  const [previewTestNotification, setPreviewTestNotification] =
    useState<RoleWeeklyNotification | null>(null);

  const [previewRole, setPreviewRole] = useState<AdminPreviewRole | null>(null);
  const [previewAreaId, setPreviewAreaId] = useState<string>('');
  const [previewAreaOverrides, setPreviewAreaOverrides] = useState<
    Record<
      string,
      {
        assignedDevotionalId: string;
        assignedWeekStart: string;
        nextDevotionalId?: string;
        nextWeekStart?: string;
      }
    >
  >({});
  const [previewProgressMap, setPreviewProgressMap] = useState<Record<string, MemberPlanProgress>>({});
  const [previewPrivateReflectionsMap, setPreviewPrivateReflectionsMap] = useState<
    Record<string, MemberPrivateReflections>
  >({});
  const [previewCustomVerses, setPreviewCustomVerses] = useState<HighlightedVerseItem[]>([]);
  const [previewExtraDevotionals, setPreviewExtraDevotionals] = useState<GroupDevotional[]>([]);
  const [previewUpdatedDevotionals, setPreviewUpdatedDevotionals] = useState<Record<string, GroupDevotional>>({});
  const [previewDeletedIds, setPreviewDeletedIds] = useState<string[]>([]);

  const firedReminderKeysRef = useRef<Set<string>>(new Set());
  const previewDispatchedNotifRef = useRef<Set<string>>(new Set());
  const progressSaveTimerRef = useRef<number | null>(null);
  const contentSaveTimerRef = useRef<number | null>(null);

  const isAuthenticated = Boolean(user) || Boolean(demoRole);
  const isPreviewMode = isAdmin && previewRole !== null;
  const viewIsAdmin = isAdmin && previewRole === null;
  const viewIsPastor = isPreviewMode ? previewRole === 'pastor' : isPastor;
  const userScopeId = user?.uid || (demoRole ? `demo_${demoRole}` : 'anon');
  const viewUserScopeId = isPreviewMode ? `preview_${previewRole}` : userScopeId;

  const showToast = useCallback((msg: string) => {
    setBannerToast(msg);
    setTimeout(() => {
      setBannerToast((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  // Service worker registration for daily push reminders & role alerts
  useEffect(() => {
    registerReminderServiceWorker();
    if ('serviceWorker' in navigator) {
      const handler = (event: MessageEvent) => {
        if (event.data?.type !== 'NOTIFICATION_CLICKED') return;
        const { planId, targetTab, dayNumber } = event.data as {
          planId?: string | null;
          targetTab?: AppTab | null;
          dayNumber?: number | null;
        };
        if (planId && planId !== 'default') {
          setActivePlanId(planId);
        }
        if (typeof dayNumber === 'number' && dayNumber >= 1 && dayNumber <= 6) {
          setSelectedDayNumber(dayNumber);
        }
        if (
          targetTab === 'create' ||
          targetTab === 'library' ||
          targetTab === 'area-selection' ||
          targetTab === 'reader' ||
          targetTab === 'reminders'
        ) {
          setActiveTab(targetTab);
        } else if (planId) {
          setActiveTab('reader');
        }
      };
      navigator.serviceWorker.addEventListener('message', handler);
      return () => navigator.serviceWorker.removeEventListener('message', handler);
    }
  }, []);

  const refreshMembersOverview = useCallback(async () => {
    if (!user || (!isAdmin && !isPastor && !leaderArea)) return;
    const canSeeAll = isAdmin || isPastor;
    setIsLoadingMembers(true);
    try {
      const [members, areas, loadedPastors] = await Promise.all([
        fetchGroupMembers(canSeeAll ? '' : leaderArea?.id || ''),
        canSeeAll ? fetchChurchAreas().catch(() => null) : Promise.resolve(null),
        canSeeAll ? fetchPastors().catch(() => null) : Promise.resolve(null),
      ]);
      const pastorUidSet = new Set((loadedPastors || pastors).map((p) => p.uid));
      const nonPastorMembers = members.filter((m) => !pastorUidSet.has(m.uid));
      // SECURITY INVARIANT: Only Admin may fetch privateReflections (never Pastors or Area Leaders).
      const summaries = await fetchMembersComplianceForAdmin(nonPastorMembers, isAdmin && !isPastor);
      setGroupMembers(nonPastorMembers);
      setMemberSummaries(summaries);
      if (canSeeAll && Array.isArray(areas)) {
        setChurchAreas(areas);
      }
      if (canSeeAll && Array.isArray(loadedPastors)) {
        setPastors(loadedPastors);
      }
    } catch (err) {
      console.error('Error loading members overview:', err);
    } finally {
      setIsLoadingMembers(false);
    }
  }, [user, isAdmin, isPastor, leaderArea, pastors]);

  // Firebase Auth subscription & isolated role-based cloud load
  useEffect(() => {
    if (demoRole) return;

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setMemberNameRequired(false);
      setEditingDraftPlan(null);
      if (!nextUser) {
        setIsAdmin(false);
        setIsPastor(false);
        setMemberPaused(false);
        setAccountDisplayName('');
        setGroupMembers([]);
        setPastors([]);
        setChurchAreas([]);
        setLeaderArea(null);
        setMemberArea(null);
        // Retain persisted devotionals so created plans never disappear when unauthenticated
        const cached = loadPersistedGroupDevotionals();
        setGroupDevotionals(cached.filter((p) => p.published));
        setMemberProgressMap({});
        setCustomVerses([]);
        setMemberSummaries([]);
        setActivePlanId((curr) => curr || cached[0]?.id || null);
        setAuthReady(true);
        return;
      }

      setIsLoadingData(true);
      try {
        const emailAdmin = isAdminEmail(nextUser.email);
        const docAdmin = emailAdmin ? true : await checkUserAdminDoc(nextUser.uid);
        const adminFlag = emailAdmin || docAdmin;
        const pastorFlag = !adminFlag ? await checkUserPastorDoc(nextUser.uid) : false;
        const canSeeChurchOverview = adminFlag || pastorFlag;
        setIsAdmin(adminFlag);
        setIsPastor(pastorFlag);

        const membership = await ensureUserProfileAndMembership(nextUser, adminFlag, pastorFlag);
        setAccountDisplayName(membership.displayName);
        let currentLeaderArea: ChurchArea | null = null;
        let currentMemberArea: ChurchArea | null = null;
        if (!canSeeChurchOverview && membership.areaId) {
          try {
            currentMemberArea = await fetchChurchAreaById(membership.areaId);
            setMemberArea(currentMemberArea);
          } catch (areaError) {
            console.error('Could not load the member area:', areaError);
            setMemberArea(null);
          }
        } else {
          setMemberArea(null);
        }
        if (!canSeeChurchOverview) {
          try {
            currentLeaderArea = await fetchChurchAreaForLeader(nextUser.uid);
            setLeaderArea(currentLeaderArea);
            // Repair legacy leader memberships so Firestore area-scoped reads work.
            if (currentLeaderArea && membership.areaId !== currentLeaderArea.id) {
              await saveMemberArea(nextUser.uid, currentLeaderArea.id);
            }
          } catch (areaError) {
            console.error('Could not load assigned church area:', areaError);
            setLeaderArea(null);
          }
        } else {
          setLeaderArea(null);
        }
        setMemberNameRequired(!canSeeChurchOverview && membership.active && membership.needsName);
        if (!canSeeChurchOverview && !membership.active) {
          setMemberPaused(true);
          const cached = loadPersistedGroupDevotionals();
          setGroupDevotionals(cached.filter((p) => p.published));
          setMemberProgressMap({});
          setCustomVerses([]);
          setAuthReady(true);
          return;
        }

        setMemberPaused(false);
        const [devotionalResult, progressResult, reflectionResult, verseResult] = await Promise.allSettled([
          fetchGroupDevotionals(
            canSeeChurchOverview,
            Boolean(currentLeaderArea),
            (currentMemberArea || currentLeaderArea)?.assignedDevotionalId || ''
          ),
          fetchMemberProgressMap(nextUser.uid),
          canSeeChurchOverview
            ? Promise.resolve({} as Record<string, MemberPrivateReflections>)
            : fetchMemberPrivateReflectionsMap(nextUser.uid),
          fetchUserCustomVerses(nextUser.uid),
        ]);
        let groupSyncFailed = false;
        const failedSyncSections: string[] = [];

        if (devotionalResult.status === 'fulfilled') {
          const cloudPlans = devotionalResult.value;
          setGroupDevotionals(cloudPlans);
          replacePersistedGroupDevotionals(cloudPlans);
          const assignedId = (currentMemberArea || currentLeaderArea)?.assignedDevotionalId || '';
          setActivePlanId((current) => {
            if (assignedId && cloudPlans.some((plan) => plan.id === assignedId)) return assignedId;
            if (current && cloudPlans.some((plan) => plan.id === current)) return current;
            return cloudPlans[0]?.id ?? null;
          });
        } else {
          groupSyncFailed = true;
          console.error('Could not load group devotionals from Firestore:', devotionalResult.reason);
          const cached = loadPersistedGroupDevotionals();
          const areaScopedMember = Boolean(currentLeaderArea || currentMemberArea?.leaderUid);
          const visible = adminFlag
            ? cached
            : pastorFlag
              ? cached.filter((p) => p.published || p.ownerId === nextUser.uid)
              : areaScopedMember
                ? []
                : cached.filter((p) => p.published);
          setGroupDevotionals(visible);
          setActivePlanId((current) => {
            const assignedId = (currentMemberArea || currentLeaderArea)?.assignedDevotionalId || '';
            if (assignedId && visible.some((plan) => plan.id === assignedId)) return assignedId;
            return current && visible.some((plan) => plan.id === current) ? current : visible[0]?.id ?? null;
          });
        }

        if (progressResult.status === 'fulfilled') setMemberProgressMap(progressResult.value);
        else {
          failedSyncSections.push('el avance diario');
          console.error('Could not load member progress from Firestore:', progressResult.reason);
        }
        if (reflectionResult.status === 'fulfilled') setMemberPrivateReflectionsMap(reflectionResult.value);
        else {
          failedSyncSections.push('las respuestas privadas');
          console.error('Could not load private reflections from Firestore:', reflectionResult.reason);
        }
        if (verseResult.status === 'fulfilled') setCustomVerses(verseResult.value);
        else {
          failedSyncSections.push('los versículos guardados');
          console.error('Could not load personal verses from Firestore:', verseResult.reason);
        }
        if (groupSyncFailed) {
          showToast('No se pudieron cargar los devocionales de Firebase. Se muestra la última copia guardada.');
        } else if (failedSyncSections.length > 0) {
          showToast(`Los devocionales sí están sincronizados. No se cargaron ${failedSyncSections.join(', ')}.`);
        }

        setActiveTab((curr) => {
          if (adminFlag) {
            return curr === 'verses' || curr === 'area-selection' || curr === 'areas' ? 'library' : curr;
          }
          if (pastorFlag) {
            return curr === 'verses' || curr === 'area-selection' ? 'library' : curr;
          }
          if (
            curr === 'create' ||
            curr === 'editor' ||
            curr === 'areas' ||
            ((curr === 'members' || curr === 'area-selection') && !currentLeaderArea)
          ) {
            return 'library';
          }
          return curr;
        });

        if (canSeeChurchOverview || currentLeaderArea) {
          const [rawMembers, loadedPastors] = await Promise.all([
            fetchGroupMembers(canSeeChurchOverview ? '' : currentLeaderArea?.id || ''),
            canSeeChurchOverview ? fetchPastors().catch(() => [] as PastorRecord[]) : Promise.resolve([] as PastorRecord[]),
          ]);
          const pastorUidSet = new Set(loadedPastors.map((p) => p.uid));
          const members = rawMembers.filter((m) => !pastorUidSet.has(m.uid));
          // SECURITY INVARIANT: Pastors must NEVER receive privateReflectionsByPlanId.
          const summaries = await fetchMembersComplianceForAdmin(members, adminFlag);
          setGroupMembers(members);
          setMemberSummaries(summaries);
          if (canSeeChurchOverview) {
            setPastors(loadedPastors);
            try {
              setChurchAreas(await fetchChurchAreas());
            } catch (areaError) {
              console.error('Could not load church areas:', areaError);
              setChurchAreas([]);
            }
          }
        }
      } catch (err) {
        console.error('Error loading user session data:', err);
        showToast('No se pudieron sincronizar todos los datos de la nube. Usando copia local.');
      } finally {
        setAuthReady(true);
        setIsLoadingData(false);
      }
    });

    return unsubscribe;
  }, [demoRole, showToast]);

  const currentClockDate = useMemo(() => new Date(clockTick), [clockTick]);

  // Keep group devotional content current across the admin, pastor, and member accounts.
  useEffect(() => {
    if (!authReady || !user || memberPaused || demoRole) return;
    const rawArea = resolveEffectiveChurchArea(memberArea || leaderArea, currentClockDate);
    const assignedDevotionalId = rawArea?.assignedDevotionalId || '';
    return subscribeGroupDevotionals(
      isAdmin || isPastor,
      Boolean(leaderArea),
      assignedDevotionalId,
      (items) => {
        setGroupDevotionals(items);
        replacePersistedGroupDevotionals(items);
        setActivePlanId((current) => current || items[0]?.id || null);
      },
      () => showToast('No se pudo mantener la sincronización en vivo con Firebase. Se conserva la última copia disponible.')
    );
  }, [authReady, currentClockDate, demoRole, isAdmin, isPastor, Boolean(leaderArea), memberPaused, showToast, user, memberArea, leaderArea]);

  useEffect(() => {
    if (!authReady || !user || isAdmin || isPastor || demoRole) return;
    return subscribeMemberActive(
      user.uid,
      (active) => setMemberPaused(!active),
      (error) => console.error('Could not watch member access status:', error)
    );
  }, [authReady, user, isAdmin, isPastor, demoRole]);

  useEffect(() => {
    if (!authReady || !user || isAdmin || isPastor) return;
    const area = memberArea || leaderArea;
    if (!area) return;
    return subscribeChurchArea(
      area.id,
      (updatedArea) => {
        if (memberArea?.id === updatedArea.id) setMemberArea(updatedArea);
        if (leaderArea?.id === updatedArea.id) setLeaderArea(updatedArea);
      },
      () => showToast('No se pudo actualizar en vivo el devocional de tu área.')
    );
  }, [authReady, user, isAdmin, isPastor, memberArea?.id, leaderArea?.id, showToast]);

  // Keep the local copy as an exact mirror of the latest authoritative list.
  useEffect(() => {
    replacePersistedGroupDevotionals(groupDevotionals);
  }, [groupDevotionals]);

  useEffect(() => {
    if (!demoRole) return;
    saveLocalDemoProgress(demoRole, memberProgressMap);
  }, [demoRole, memberProgressMap]);

  useEffect(() => {
    if (!demoRole) return;
    saveLocalCustomVerses(customVerses, demoRole);
  }, [demoRole, customVerses]);

  const effectiveGroupDevotionals = useMemo(() => {
    if (!isPreviewMode) return groupDevotionals;
    const deletedSet = new Set(previewDeletedIds);
    const baseUpdated = groupDevotionals
      .filter((d) => !deletedSet.has(d.id))
      .map((d) => previewUpdatedDevotionals[d.id] || d);
    const extras = previewExtraDevotionals.filter((d) => !deletedSet.has(d.id));
    return [...extras, ...baseUpdated];
  }, [isPreviewMode, groupDevotionals, previewDeletedIds, previewUpdatedDevotionals, previewExtraDevotionals]);

  const effectiveChurchAreas = useMemo(() => {
    const base = isPreviewMode
      ? churchAreas.map((area) =>
          previewAreaOverrides[area.id] ? { ...area, ...previewAreaOverrides[area.id] } : area
        )
      : churchAreas;
    return base.map((area) => resolveEffectiveChurchArea(area, currentClockDate));
  }, [isPreviewMode, churchAreas, previewAreaOverrides, currentClockDate]);

  const fallbackPreviewArea: ChurchArea = useMemo(() => {
    const firstPublishedId = effectiveGroupDevotionals.find((d) => d.published)?.id || '';
    const base: ChurchArea = {
      id: 'preview_area_demo',
      name: 'Área de prueba',
      leaderUid: 'preview_leader_uid',
      assignedDevotionalId: firstPublishedId,
      assignedWeekStart: '',
    };
    const override = previewAreaOverrides[base.id];
    return resolveEffectiveChurchArea(override ? { ...base, ...override } : base, currentClockDate);
  }, [effectiveGroupDevotionals, previewAreaOverrides, currentClockDate]);

  const selectedPreviewArea = useMemo(() => {
    if (!isPreviewMode) return null;
    if (previewRole === 'member' && previewAreaId === '__none__') return null;
    return (
      effectiveChurchAreas.find((a) => a.id === previewAreaId) ||
      effectiveChurchAreas[0] ||
      fallbackPreviewArea
    );
  }, [isPreviewMode, previewRole, previewAreaId, effectiveChurchAreas, fallbackPreviewArea]);

  const viewLeaderArea = useMemo(
    () =>
      resolveEffectiveChurchArea(
        isPreviewMode ? (previewRole === 'leader' ? selectedPreviewArea : null) : leaderArea,
        currentClockDate
      ),
    [isPreviewMode, previewRole, selectedPreviewArea, leaderArea, currentClockDate]
  );
  const viewMemberArea = useMemo(
    () =>
      resolveEffectiveChurchArea(
        isPreviewMode
          ? previewRole === 'member' || previewRole === 'leader'
            ? selectedPreviewArea
            : null
          : memberArea,
        currentClockDate
      ),
    [isPreviewMode, previewRole, selectedPreviewArea, memberArea, currentClockDate]
  );

  const effectiveProgressMap = isPreviewMode ? previewProgressMap : memberProgressMap;
  const effectivePrivateReflectionsMap = isPreviewMode
    ? previewPrivateReflectionsMap
    : memberPrivateReflectionsMap;
  const effectiveCustomVerses = isPreviewMode ? previewCustomVerses : customVerses;

  // Enforce strict client route isolation
  const safeTab: AppTab = useMemo(() => {
    const canAuthor = viewIsAdmin || viewIsPastor;
    if (
      !canAuthor &&
      (activeTab === 'create' ||
        activeTab === 'editor' ||
        activeTab === 'areas' ||
        ((activeTab === 'area-selection' || activeTab === 'members') && !viewLeaderArea))
    ) {
      return 'library';
    }
    if (viewIsAdmin && (activeTab === 'verses' || activeTab === 'area-selection' || activeTab === 'areas')) {
      return 'library';
    }
    if (viewIsPastor && (activeTab === 'verses' || activeTab === 'area-selection')) {
      return 'library';
    }
    return activeTab;
  }, [viewIsAdmin, viewIsPastor, activeTab, viewLeaderArea]);

  // Merge group devotionals with ONLY this authenticated user's isolated progress (or simulated preview progress)
  const mergedPlans = useMemo(() => {
    const visible = effectiveGroupDevotionals.filter((gd) => {
      if (viewIsAdmin) return true;
      if (viewIsPastor) {
        const pastorUid = isPreviewMode ? 'preview_pastor_uid' : user?.uid;
        return gd.published || (Boolean(pastorUid) && gd.ownerId === pastorUid);
      }
      if (viewLeaderArea) {
        return gd.published && Boolean(viewLeaderArea.assignedDevotionalId) && gd.id === viewLeaderArea.assignedDevotionalId;
      }
      if (viewMemberArea?.leaderUid) {
        return gd.published && Boolean(viewMemberArea.assignedDevotionalId) && gd.id === viewMemberArea.assignedDevotionalId;
      }
      if (viewMemberArea?.assignedDevotionalId) {
        return gd.published && gd.id === viewMemberArea.assignedDevotionalId;
      }
      return false;
    });
    return visible.map((gd) =>
      mergeGroupDevotionalWithProgress(
        gd,
        effectiveProgressMap[gd.id],
        effectivePrivateReflectionsMap[gd.id]
      )
    );
  }, [
    effectiveGroupDevotionals,
    effectiveProgressMap,
    effectivePrivateReflectionsMap,
    viewIsAdmin,
    viewIsPastor,
    isPreviewMode,
    user?.uid,
    viewMemberArea,
    viewLeaderArea,
  ]);

  // The area reading page stays scoped to its current assignment. Leaders get a separate picker.
  const availablePlans = useMemo(
    () => effectiveGroupDevotionals
      .filter((gd) => {
        if (viewIsAdmin || gd.published) return true;
        if (!viewIsPastor) return false;
        const pastorUid = isPreviewMode ? 'preview_pastor_uid' : user?.uid;
        return Boolean(pastorUid) && gd.ownerId === pastorUid;
      })
      .map((gd) => mergeGroupDevotionalWithProgress(
        gd,
        effectiveProgressMap[gd.id],
        effectivePrivateReflectionsMap[gd.id]
      )),
    [
      effectiveGroupDevotionals,
      effectiveProgressMap,
      effectivePrivateReflectionsMap,
      viewIsAdmin,
      viewIsPastor,
      isPreviewMode,
      user?.uid,
    ]
  );

  const libraryPlans = useMemo(
    () => (viewIsAdmin || viewIsPastor ? availablePlans : mergedPlans),
    [viewIsAdmin, viewIsPastor, availablePlans, mergedPlans]
  );

  const activeGroupArea = useMemo(() => viewLeaderArea || viewMemberArea, [viewLeaderArea, viewMemberArea]);

  const getPlanLockOptions = useCallback(
    (planId: string) => {
      if (viewIsAdmin || viewIsPastor) return { isAdmin: true };
      if (activeGroupArea && activeGroupArea.assignedDevotionalId === planId) {
        return {
          isAdmin: false,
          assignedWeekStart: getEffectiveAreaAssignedWeekStart(activeGroupArea),
        };
      }
      return { isAdmin: false };
    },
    [viewIsAdmin, viewIsPastor, activeGroupArea]
  );

  const activePlan = useMemo(() => {
    const canBrowseUnassigned = Boolean(viewLeaderArea) && (activeTab === 'area-selection' || activeTab === 'reader');
    const plans = canBrowseUnassigned ? availablePlans : libraryPlans;
    return plans.find((p) => p.id === activePlanId) || mergedPlans[0] || libraryPlans[0] || null;
  }, [activePlanId, activeTab, availablePlans, libraryPlans, mergedPlans, viewLeaderArea]);

  const allHighlightedVerses = useMemo(() => {
    const fromPlans = extractPlanHighlightedVerses(mergedPlans);
    return [...effectiveCustomVerses, ...fromPlans];
  }, [effectiveCustomVerses, mergedPlans]);

  const currentRoleAudience: RoleNotificationAudience = viewIsAdmin
    ? 'admin'
    : viewIsPastor
      ? 'pastor'
      : viewLeaderArea
        ? 'leader'
        : 'member';

  const roleWeeklyNotifications = useMemo(() => {
    if (!isAuthenticated || memberPaused) return [];
    return getRoleWeeklyNotifications({
      role: currentRoleAudience,
      now: currentClockDate,
      groupDevotionals: effectiveGroupDevotionals,
      area: viewLeaderArea || viewMemberArea,
      activePlan,
    });
  }, [
    isAuthenticated,
    memberPaused,
    currentRoleAudience,
    currentClockDate,
    effectiveGroupDevotionals,
    viewLeaderArea,
    viewMemberArea,
    activePlan,
  ]);

  const visibleRoleNotifications = useMemo(() => {
    const base = roleWeeklyNotifications.filter((n) => !dismissedRoleNotifIds.includes(n.id));
    if (previewTestNotification && !dismissedRoleNotifIds.includes(previewTestNotification.id)) {
      return [previewTestNotification, ...base];
    }
    return base;
  }, [roleWeeklyNotifications, dismissedRoleNotifIds, previewTestNotification]);

  // Automatic role in-app notice (deduplicated per notification ID). Remote push is sent by the weekly scheduler.
  useEffect(() => {
    if (!authReady || isLoadingData || !isAuthenticated || memberPaused) return;
    if (roleWeeklyNotifications.length === 0) return;

    const storageKey = `senda_dispatched_role_notifs_v1_${userScopeId}`;
    let persistedIds: string[] = [];
    if (!isPreviewMode) {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) persistedIds = parsed.filter((x): x is string => typeof x === 'string');
        }
      } catch {
        persistedIds = [];
      }
    }
    const dispatchedSet = isPreviewMode ? previewDispatchedNotifRef.current : new Set(persistedIds);
    const newlyFired: string[] = [];

    for (const notif of roleWeeklyNotifications) {
      if (dispatchedSet.has(notif.id)) continue;
      dispatchedSet.add(notif.id);
      newlyFired.push(notif.id);
      setLastNotificationPreview({ title: notif.title, body: notif.body });
      showToast(`${notif.title}: ${notif.body}`);
    }

    if (!isPreviewMode && newlyFired.length > 0) {
      try {
        const merged = Array.from(dispatchedSet).slice(-40);
        localStorage.setItem(storageKey, JSON.stringify(merged));
      } catch {
        // ignore storage quota errors
      }
    }
  }, [
    authReady,
    isLoadingData,
    isAuthenticated,
    memberPaused,
    roleWeeklyNotifications,
    userScopeId,
    isPreviewMode,
    showToast,
  ]);

  // Active daily reminder scheduler
  useEffect(() => {
    if (!isAuthenticated || memberPaused) return;
    const checkReminders = async () => {
      const now = new Date();
      for (const plan of mergedPlans) {
        if (shouldTriggerReminder(plan, now, firedReminderKeysRef.current)) {
          firedReminderKeysRef.current.add(getReminderMinuteKey(plan.id, now));
          const nextDay = getNextPendingDay(plan);
          const title = `Fuego Nuevo · ${plan.title}`;
          const body = `${plan.reminder.customMessage} (${nextDay.keyVerseRef})`;
          setLastNotificationPreview({ title, body });
          showToast(`${title}: ${body}`);
          await dispatchDevotionalPushNotification({
            title,
            body,
            planId: plan.id,
          });
        }
      }
    };

    const timer = window.setInterval(checkReminders, 15000);
    return () => window.clearInterval(timer);
  }, [isAuthenticated, memberPaused, mergedPlans, showToast]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Sesión iniciada correctamente.');
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          // fall through to message
        }
      }
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        console.error('Auth sign-in error:', code || err);
        const authErrorMessages: Record<string, string> = {
          'auth/unauthorized-domain':
            'Firebase no autoriza este sitio. En Authentication > Settings > Authorized domains agrega jordasx00x-png.github.io, sin https ni /Devocionales.',
          'auth/operation-not-allowed':
            'El acceso con Google está desactivado. Actívalo en Firebase > Authentication > Sign-in method.',
          'auth/invalid-oauth-client-id':
            'La configuración OAuth de Google no coincide con la de Firebase. Revisa el proveedor Google en Authentication.',
          'auth/network-request-failed':
            'No se pudo conectar con Firebase. Revisa tu conexión e inténtalo de nuevo.',
        };
        showToast(authErrorMessages[code] || `No se pudo iniciar sesión (${code || 'error desconocido'}).`);
      }
    }
  };

  const handleSaveMemberName = async (firstName: string, lastName: string) => {
    if (!user) return;
    const fullName = `${firstName.trim()} ${lastName.trim()}`.replace(/\s+/g, ' ').trim();
    if (fullName.length > 80) {
      throw new Error('El nombre completo debe tener máximo 80 caracteres.');
    }

    setIsSavingMemberName(true);
    try {
      await saveMemberDisplayName(user.uid, fullName);
      setAccountDisplayName(fullName);
      setMemberNameRequired(false);
      showToast('Tu nombre quedó registrado para el administrador.');
    } finally {
      setIsSavingMemberName(false);
    }
  };

  const handleSelectPreviewRole = useCallback(
    (nextRole: AdminPreviewRole | null) => {
      if (!isAdmin) return;
      setEditingDraftPlan(null);
      setPreviewRole(nextRole);

      if (nextRole === null) {
        setActiveTab((curr) =>
          curr === 'areas' || curr === 'verses' || curr === 'area-selection'
            ? 'library'
            : curr
        );
        showToast('Volviste a la vista real de Administrador.');
        return;
      }

      const defaultArea =
        effectiveChurchAreas.find((a) => a.id === previewAreaId) ||
        effectiveChurchAreas.find((a) => Boolean(a.assignedDevotionalId)) ||
        effectiveChurchAreas[0] ||
        null;
      if (defaultArea) {
        setPreviewAreaId(defaultArea.id);
      } else if (nextRole === 'leader' || nextRole === 'member') {
        setPreviewAreaId('preview_area_demo');
      }

      if (nextRole === 'pastor') {
        setEditingDraftPlan(createBlankPastorTemplatePlan('preview_pastor_uid', 'Pastor (Prueba)'));
        setEditorInitialDay(0);
        setActiveTab('create');
      } else {
        setActiveTab('library');
        if (defaultArea?.assignedDevotionalId) {
          setActivePlanId(defaultArea.assignedDevotionalId);
        }
        setSelectedDayNumber(1);
      }

      const label =
        nextRole === 'pastor'
          ? 'Pastor'
          : nextRole === 'leader'
            ? 'Encargado'
            : 'Miembro';
      showToast(`Modo prueba activo: viendo el sistema como ${label}.`);
    },
    [isAdmin, effectiveChurchAreas, previewAreaId, showToast]
  );

  const handleChangePreviewAreaId = useCallback(
    (nextAreaId: string) => {
      setPreviewAreaId(nextAreaId);
      setSelectedDayNumber(1);
      if (nextAreaId === '__none__') return;
      const matched = effectiveChurchAreas.find((a) => a.id === nextAreaId);
      if (matched?.assignedDevotionalId) {
        setActivePlanId(matched.assignedDevotionalId);
      }
    },
    [effectiveChurchAreas]
  );

  const handleSaveAccountName = async (nextName: string) => {
    if (isPreviewMode) {
      showToast('Modo prueba: el nombre real de tu cuenta no se modifica en esta simulación.');
      return;
    }
    if (!user || !nextName.trim()) return;
    const cleaned = nextName.trim().replace(/\s+/g, ' ');
    if (cleaned.length > 80) {
      showToast('El nombre no puede superar 80 caracteres.');
      return;
    }
    setIsSavingAccountName(true);
    try {
      await saveAccountDisplayName(user.uid, cleaned, isAdmin, isPastor);
      setAccountDisplayName(cleaned);
      if (isPastor) {
        setPastors((curr) =>
          curr.map((p) => (p.uid === user.uid ? { ...p, displayName: cleaned } : p))
        );
      }
      showToast('Nombre actualizado correctamente.');
    } catch (error) {
      console.error('Could not update account name:', error);
      showToast('No se pudo guardar el nombre. Intenta nuevamente.');
    } finally {
      setIsSavingAccountName(false);
    }
  };

  const handleCreateChurchArea = async (name: string) => {
    if (!user || !isAdmin) return;
    const area = { id: generateSafeId('area'), name: name.trim(), leaderUid: '' };
    try {
      const saved = await saveChurchArea(area);
      setChurchAreas((current) => [...current.filter((item) => item.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name, 'es')));
      showToast('Área creada correctamente.');
    } catch (error) {
      console.error('Could not create church area:', error);
      showToast('No se pudo crear el área. Firebase debe tener activas las reglas de áreas.');
      throw error;
    }
  };

  const handleAssignMemberArea = async (memberUid: string, areaId: string) => {
    if (!isAdmin) return;
    try {
      await saveMemberArea(memberUid, areaId);
      setGroupMembers((members) => members.map((member) =>
        member.uid === memberUid ? { ...member, areaId } : member
      ));
      showToast(areaId ? 'Miembro asignado al área.' : 'Miembro retirado del área.');
    } catch (error) {
      console.error('Could not assign member to area:', error);
      showToast('No se pudo guardar el área del miembro. Revisa las reglas de Firebase.');
    }
  };

  const handleClearAreaDevotional = async (areaId: string) => {
    if (!isAdmin) return;
    try {
      await saveChurchAreaDevotional(areaId, '');
      setChurchAreas((areas) =>
        areas.map((area) =>
          area.id === areaId
            ? {
                ...area,
                assignedDevotionalId: '',
                assignedWeekStart: '',
                nextDevotionalId: '',
                nextWeekStart: '',
              }
            : area
        )
      );
      showToast('Devocional retirado del grupo.');
    } catch (error) {
      console.error('Could not clear area devotional:', error);
      showToast('No se pudo retirar el devocional del grupo. Revisa las reglas de Firebase.');
      throw error;
    }
  };

  const handleAssignAreaLeader = async (areaId: string, leaderUid: string) => {
    if (!isAdmin) return;
    const current = churchAreas.find((area) => area.id === areaId);
    if (!current) return;
    try {
      const saved = await saveChurchArea({ ...current, leaderUid });
      if (current.leaderUid && current.leaderUid !== leaderUid) {
        const oldLeader = groupMembers.find((member) => member.uid === current.leaderUid);
        if (oldLeader?.areaId === areaId) {
          await saveMemberArea(current.leaderUid, '');
          setGroupMembers((members) => members.map((member) => member.uid === current.leaderUid ? { ...member, areaId: '' } : member));
        }
      }
      if (leaderUid) {
        await saveMemberArea(leaderUid, areaId);
        setGroupMembers((members) => members.map((member) => member.uid === leaderUid ? { ...member, areaId } : member));
      }
      setChurchAreas((items) => items.map((area) => area.id === saved.id ? saved : area));
      showToast(leaderUid ? 'Encargado asignado y añadido al área.' : 'Encargado retirado.');
    } catch (error) {
      console.error('Could not assign church area leader:', error);
      showToast('No se pudo guardar el encargado. Firebase debe tener activas las reglas de áreas.');
    }
  };

  const handleAddPastor = async (memberUid: string) => {
    if (!isAdmin || !user || !memberUid) return;
    const candidate = groupMembers.find((m) => m.uid === memberUid);
    const displayName = candidate?.displayName || 'Pastor';
    try {
      const created = await addPastorRecord(memberUid, displayName);
      setPastors((curr) =>
        [...curr.filter((p) => p.uid !== created.uid), created].sort((a, b) =>
          a.displayName.localeCompare(b.displayName, 'es')
        )
      );
      setGroupMembers((curr) => curr.filter((m) => m.uid !== memberUid));
      setMemberSummaries((curr) => curr.filter((s) => s.member.uid !== memberUid));
      setChurchAreas((curr) =>
        curr.map((area) => (area.leaderUid === memberUid ? { ...area, leaderUid: '' } : area))
      );
      showToast('Pastor añadido. No forma parte de ninguna área ni grupo de encargados.');
    } catch (error) {
      console.error('Could not add pastor:', error);
      showToast('No se pudo agregar al pastor. Verifica las reglas de Firebase e intenta nuevamente.');
      throw error;
    }
  };

  const handleRemovePastor = async (pastorUid: string) => {
    if (!isAdmin || !user || !pastorUid) return;
    const target = pastors.find((p) => p.uid === pastorUid);
    try {
      const restoredMember = await removePastorRecord(pastorUid, target?.displayName);
      setPastors((curr) => curr.filter((p) => p.uid !== pastorUid));
      if (restoredMember) {
        setGroupMembers((curr) => [restoredMember, ...curr.filter((m) => m.uid !== pastorUid)]);
        void refreshMembersOverview();
      }
      showToast('Pastor retirado de la categoría de pastores.');
    } catch (error) {
      console.error('Could not remove pastor:', error);
      showToast('No se pudo retirar al pastor. Verifica las reglas de Firebase.');
      throw error;
    }
  };

  const handleSignOut = async () => {
    if (demoRole) {
      window.location.href = import.meta.env.BASE_URL;
      return;
    }
    if (user?.uid && getNotificationPermission() === 'granted') {
      try {
        await unregisterDevicePushToken(user.uid);
      } catch (error) {
        console.warn('Could not remove this device push token before sign-out:', error);
      }
    }
    await signOut(auth);
    showToast('Sesión cerrada.');
  };

  const postJsonSafe = async <T,>(url: string, body: unknown): Promise<T> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, 1200));
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const raw = await res.text();
      let parsed: (T & { error?: string }) | null = null;
      try {
        parsed = raw ? (JSON.parse(raw) as T & { error?: string }) : null;
      } catch {
        parsed = null;
      }

      if (parsed && typeof parsed === 'object') {
        if ('error' in parsed && parsed.error) {
          throw new Error(parsed.error);
        }
        if (res.ok) {
          return parsed;
        }
      }

      if (attempt === 0 && (!parsed || res.status >= 502)) {
        continue;
      }

      throw new Error(
        res.ok
          ? 'La respuesta del servidor llegó incompleta. Intenta generar el devocional nuevamente.'
          : 'No pudimos completar la solicitud en el servidor. Intenta de nuevo en unos segundos.'
      );
    }
    throw new Error('No pudimos completar la solicitud en el servidor. Intenta de nuevo en unos segundos.');
  };

  // --- Admin-only AI generation & Pastor/Admin authoring actions ---
  const handleGeneratePlan = async (
    input: GeneratePlanInput & { publishImmediately: boolean }
  ) => {
    if (!isAdmin || isPastor) return;
    setIsGenerating(true);
    setGenerationStage('Redactando devocional de 6 días...');
    setGenerateError(null);
    try {
      const data = await postJsonSafe<{
        plan: {
          title: string;
          subtitle: string;
          theme: string;
          focus: DevotionalPlan['focus'];
          estimatedMinutes: number;
          bibleVersion: string;
          weeklySummary: string;
          days: Array<Partial<DevotionalDay>>;
        };
      }>('/api/plans/generate', {
        theme: input.theme,
        focus: input.focus,
        estimatedMinutes: input.estimatedMinutes,
        bibleVersion: input.bibleVersion,
        extraNotes: input.extraNotes,
      });

      const generated = data.plan;
      if (!generated || !Array.isArray(generated.days) || generated.days.length === 0) {
        throw new Error('No se pudo estructurar el devocional semanal.');
      }

      const newId = generateSafeId('plan');
      const adminUid = user?.uid || 'admin_demo';
      const authorName =
        user?.displayName || user?.email?.split('@')[0] || 'Administrador';
      const draftPlan = sanitizePlan(
        {
          ...generated,
          id: newId,
          published: input.publishImmediately,
          days: generated.days as DevotionalDay[],
        },
        adminUid,
        newId
      );

      let savedDevotional: GroupDevotional;
      if (user) {
        savedDevotional = await saveGroupDevotional(
          user,
          draftPlan,
          input.publishImmediately
        );
      } else {
        const nowIso = new Date().toISOString();
        savedDevotional = {
          ...buildGroupDevotionalPayload(
            draftPlan,
            adminUid,
            authorName,
            input.publishImmediately
          ),
          createdAtIso: nowIso,
          updatedAtIso: nowIso,
        };
        savePersistedGroupDevotionals([savedDevotional]);
      }

      setGroupDevotionals((prev) => {
        const next = [savedDevotional, ...prev.filter((p) => p.id !== savedDevotional.id)];
        savePersistedGroupDevotionals(next);
        return next;
      });
      setActivePlanId(savedDevotional.id);
      setSelectedDayNumber(1);
      setActiveTab('reader');
      showToast(
        input.publishImmediately
          ? 'Devocional creado y disponible para los encargados.'
          : 'Borrador guardado; solo tú puedes verlo.'
      );
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'No pudimos generar el devocional en este momento. Intenta nuevamente.';
      setGenerateError(msg);
    } finally {
      setIsGenerating(false);
      setGenerationStage(null);
    }
  };

  const pastorFallbackBlankDraft = useMemo(() => {
    if (!viewIsPastor || viewIsAdmin) return null;
    const ownerUid = isPreviewMode ? 'preview_pastor_uid' : user?.uid || 'pastor_demo';
    const authorName = isPreviewMode
      ? 'Pastor (Prueba)'
      : accountDisplayName || user?.displayName || user?.email?.split('@')[0] || 'Pastor';
    return createBlankPastorTemplatePlan(ownerUid, authorName);
  }, [viewIsPastor, viewIsAdmin, isPreviewMode, user?.uid, user?.displayName, user?.email, accountDisplayName]);

  const openBlankPastorTemplate = useCallback(() => {
    if (!viewIsPastor || viewIsAdmin) return;
    const ownerUid = isPreviewMode ? 'preview_pastor_uid' : user?.uid || 'pastor_demo';
    const authorName = isPreviewMode
      ? 'Pastor (Prueba)'
      : accountDisplayName || user?.displayName || user?.email?.split('@')[0] || 'Pastor';
    const blankDraft = createBlankPastorTemplatePlan(ownerUid, authorName);
    setEditingDraftPlan(blankDraft);
    setEditorInitialDay(0);
  }, [viewIsPastor, viewIsAdmin, isPreviewMode, user?.uid, user?.displayName, user?.email, accountDisplayName]);

  const canManageGroupPlan = useCallback(
    (plan: Pick<DevotionalPlan, 'ownerId'> | null | undefined) => {
      if (viewIsAdmin) return true;
      if (!viewIsPastor || !plan) return false;
      const ownerScope = isPreviewMode
        ? 'preview_pastor_uid'
        : user?.uid || (demoRole === 'pastor' ? 'pastor_demo' : '');
      return Boolean(ownerScope) && plan.ownerId === ownerScope;
    },
    [viewIsAdmin, viewIsPastor, isPreviewMode, user?.uid, demoRole]
  );

  const handleTogglePublished = async (plan: DevotionalPlan) => {
    if (!canManageGroupPlan(plan)) return;
    const nextPublished = !plan.published;
    if (isPreviewMode) {
      const matched = effectiveGroupDevotionals.find((d) => d.id === plan.id);
      if (matched) {
        const updated = { ...matched, published: nextPublished };
        if (previewExtraDevotionals.some((d) => d.id === plan.id)) {
          setPreviewExtraDevotionals((curr) => curr.map((d) => (d.id === plan.id ? updated : d)));
        } else {
          setPreviewUpdatedDevotionals((curr) => ({ ...curr, [plan.id]: updated }));
        }
      }
      showToast('Modo prueba: visibilidad actualizada solo en esta simulación.');
      return;
    }
    setIsTogglingPublish(true);
    try {
      const updatedPlan = { ...plan, published: nextPublished };
      if (user) {
        const saved = await saveGroupDevotional(user, updatedPlan, nextPublished);
        setGroupDevotionals((prev) =>
          prev.map((d) => (d.id === saved.id ? saved : d))
        );
      } else {
        setGroupDevotionals((prev) =>
          prev.map((d) =>
            d.id === plan.id ? { ...d, published: nextPublished } : d
          )
        );
      }
      if (!nextPublished) {
        setChurchAreas((areas) =>
          areas.map((area) => {
            const clearCurrent = area.assignedDevotionalId === plan.id;
            const clearNext = area.nextDevotionalId === plan.id;
            if (!clearCurrent && !clearNext) return area;
            return {
              ...area,
              assignedDevotionalId: clearCurrent ? '' : area.assignedDevotionalId,
              assignedWeekStart: clearCurrent ? '' : area.assignedWeekStart,
              nextDevotionalId: clearNext ? '' : area.nextDevotionalId,
              nextWeekStart: clearNext ? '' : area.nextWeekStart,
            };
          })
        );
      }
      showToast(
        nextPublished
          ? 'Devocional disponible para los encargados; los miembros lo verán al ser asignado.'
          : 'Pasó a borrador y se retiró de todos los grupos.'
      );
    } catch (err) {
      console.error('Error toggling publish status:', err);
      showToast('No se pudo actualizar el estado de publicación.');
    } finally {
      setIsTogglingPublish(false);
    }
  };

  const handleSaveEditedPlan = async (updatedPlan: DevotionalPlan) => {
    const isExisting = effectiveGroupDevotionals.some((d) => d.id === updatedPlan.id);
    if (!viewIsAdmin && !(viewIsPastor && (!isExisting || canManageGroupPlan(updatedPlan)))) return;
    if (contentSaveTimerRef.current) {
      window.clearTimeout(contentSaveTimerRef.current);
      contentSaveTimerRef.current = null;
    }

    if (isPreviewMode) {
      const existingItem = effectiveGroupDevotionals.find((d) => d.id === updatedPlan.id);
      const nowIso = new Date().toISOString();
      const nextPublished = Boolean(updatedPlan.published);
      const savedSim: GroupDevotional = {
        ...buildGroupDevotionalPayload(
          updatedPlan,
          updatedPlan.ownerId || 'preview_pastor_uid',
          'Pastor (Prueba)',
          nextPublished
        ),
        createdAtIso: existingItem?.createdAtIso || nowIso,
        updatedAtIso: nowIso,
      };
      if (previewExtraDevotionals.some((d) => d.id === savedSim.id) || !groupDevotionals.some((d) => d.id === savedSim.id)) {
        setPreviewExtraDevotionals((curr) => [
          savedSim,
          ...curr.filter((d) => d.id !== savedSim.id),
        ]);
      } else {
        setPreviewUpdatedDevotionals((curr) => ({ ...curr, [savedSim.id]: savedSim }));
      }
      setEditingDraftPlan(null);
      setActivePlanId(savedSim.id);
      if (activeTab === 'create') {
        setSelectedDayNumber(1);
        setActiveTab('reader');
      }
      showToast('Modo prueba: plantilla guardada solo en simulación (no modifica Firebase).');
      return;
    }

    setIsSavingEditor(true);
    try {
      const existingItem = effectiveGroupDevotionals.find((d) => d.id === updatedPlan.id);
      const nowIso = new Date().toISOString();
      const nextPublished = Boolean(updatedPlan.published);
      const fallbackAuthorName = isPastor
        ? accountDisplayName || user?.displayName || 'Pastor'
        : 'Administrador';
      const saved: GroupDevotional = user
        ? await saveGroupDevotional(user, updatedPlan, nextPublished)
        : {
            ...buildGroupDevotionalPayload(
              updatedPlan,
              updatedPlan.ownerId || (isPastor ? 'pastor_demo' : 'admin_demo'),
              fallbackAuthorName,
              nextPublished
            ),
            createdAtIso: existingItem?.createdAtIso || nowIso,
            updatedAtIso: nowIso,
          };

      setGroupDevotionals((prev) => {
        const exists = prev.some((d) => d.id === saved.id);
        const next = exists
          ? prev.map((d) => (d.id === saved.id ? saved : d))
          : [saved, ...prev];
        savePersistedGroupDevotionals(next);
        return next;
      });
      setEditingDraftPlan(null);
      setActivePlanId(saved.id);
      if (activeTab === 'create') {
        setSelectedDayNumber(1);
        setActiveTab('reader');
      }
      if (!saved.published) {
        setChurchAreas((areas) =>
          areas.map((area) => {
            const clearCurrent = area.assignedDevotionalId === saved.id;
            const clearNext = area.nextDevotionalId === saved.id;
            if (!clearCurrent && !clearNext) return area;
            return {
              ...area,
              assignedDevotionalId: clearCurrent ? '' : area.assignedDevotionalId,
              assignedWeekStart: clearCurrent ? '' : area.assignedWeekStart,
              nextDevotionalId: clearNext ? '' : area.nextDevotionalId,
              nextWeekStart: clearNext ? '' : area.nextWeekStart,
            };
          })
        );
      }
      showToast('Cambios del devocional guardados.');
    } catch (err) {
      console.error('Error saving full devotional edits:', err);
      showToast('No se pudieron guardar los cambios en Firebase. Revisa tu conexión e inténtalo de nuevo.');
      throw err;
    } finally {
      setIsSavingEditor(false);
    }
  };

  const handleUpdateDayContent = (
    dayNumber: number,
    patch: Partial<DevotionalDay>
  ) => {
    if (!activePlan || !canManageGroupPlan(activePlan)) return;
    const planId = activePlan.id;

    if (isPreviewMode) {
      const target = effectiveGroupDevotionals.find((g) => g.id === planId);
      if (!target) return;
      const updatedDays = target.days.map((d, idx) =>
        d.dayNumber === dayNumber ? normalizeDayContent({ ...d, ...patch }, idx) : d
      );
      const updatedDevotional: GroupDevotional = { ...target, days: updatedDays };
      if (previewExtraDevotionals.some((d) => d.id === planId)) {
        setPreviewExtraDevotionals((curr) => curr.map((d) => (d.id === planId ? updatedDevotional : d)));
      } else {
        setPreviewUpdatedDevotionals((curr) => ({ ...curr, [planId]: updatedDevotional }));
      }
      return;
    }

    setGroupDevotionals((prev) => {
      const target = prev.find((g) => g.id === planId);
      if (!target) return prev;
      const updatedDays = target.days.map((d, idx) =>
        d.dayNumber === dayNumber ? normalizeDayContent({ ...d, ...patch }, idx) : d
      );
      const updatedDevotional: GroupDevotional = {
        ...target,
        days: updatedDays,
      };

      if (user) {
        if (contentSaveTimerRef.current) {
          window.clearTimeout(contentSaveTimerRef.current);
        }
        const mergedSnapshot = mergeGroupDevotionalWithProgress(
          updatedDevotional,
          memberProgressMap[planId]
        );
        contentSaveTimerRef.current = window.setTimeout(() => {
          void saveGroupDevotional(user, mergedSnapshot, updatedDevotional.published).catch(
            (err) => {
              console.error('Error saving devotional content:', err);
              showToast('No se pudo sincronizar el cambio con Firebase. El miembro seguirá viendo la última versión guardada en la nube.');
            }
          );
        }, 1100);
      }

      return prev.map((d) => (d.id === planId ? updatedDevotional : d));
    });
  };

  const handleRefineDayWithAI = async (day: DevotionalDay, instruction: string) => {
    if (!isAdmin || isPastor || !activePlan) return;
    setIsRefiningDay(true);
    try {
      const data = await postJsonSafe<{ day?: Partial<DevotionalDay> }>(
        '/api/plans/refine-day',
        {
          planTitle: activePlan.title,
          theme: activePlan.theme,
          bibleVersion: activePlan.bibleVersion,
          day,
          instruction,
        }
      );
      if (!data.day) {
        showToast('No pudimos adaptar este día.');
        return;
      }

      const target = groupDevotionals.find((g) => g.id === activePlan.id);
      if (!target) return;

      const updatedDays = target.days.map((d, idx) =>
        d.dayNumber === day.dayNumber
          ? normalizeDayContent(
              {
                ...d,
                title: data.day?.title ?? d.title,
                passageRef: data.day?.passageRef ?? d.passageRef,
                keyVerseRef: data.day?.keyVerseRef ?? d.keyVerseRef,
                keyVerseText: data.day?.keyVerseText ?? d.keyVerseText,
                passageContext: data.day?.passageContext ?? d.passageContext,
                crossReferences: data.day?.crossReferences ?? d.crossReferences,
                reflection: data.day?.reflection ?? d.reflection,
                questions: data.day?.questions ?? d.questions,
                comprehensionQuiz: data.day?.comprehensionQuiz ?? d.comprehensionQuiz,
                prayer: data.day?.prayer ?? d.prayer,
                actionStep: data.day?.actionStep ?? d.actionStep,
              },
              idx
            )
          : d
      );

      const updatedDevotional: GroupDevotional = { ...target, days: updatedDays };
      setGroupDevotionals((prev) =>
        prev.map((d) => (d.id === updatedDevotional.id ? updatedDevotional : d))
      );

      if (user) {
        const mergedForSave = mergeGroupDevotionalWithProgress(
          updatedDevotional,
          memberProgressMap[updatedDevotional.id]
        );
        await saveGroupDevotional(user, mergedForSave, updatedDevotional.published);
      }
      clearQuizAnswers(`${userScopeId}_${activePlan.id}_day_${day.dayNumber}`);
      showToast(`Día ${day.dayNumber} adaptado para el grupo.`);
    } catch (err) {
      const msg =
        err instanceof Error && err.message ? err.message : 'No pudimos adaptar este día.';
      showToast(msg);
    } finally {
      setIsRefiningDay(false);
    }
  };

  const handleRepairPlanQuizzes = async (planId: string) => {
    if (!isAdmin || isPastor || repairingPlanId === planId) return;
    const target = groupDevotionals.find((g) => g.id === planId);
    if (!target) return;

    setRepairingPlanId(planId);
    try {
      const data = await postJsonSafe<{ days?: Array<Partial<DevotionalDay>> }>(
        '/api/plans/repair-quizzes',
        {
          planTitle: target.title,
          theme: target.theme,
          bibleVersion: target.bibleVersion,
          days: target.days,
        }
      );

      if (!Array.isArray(data.days) || data.days.length === 0) {
        showToast('No se pudieron completar las preguntas de comprensión.');
        return;
      }

      const repairedByDay = new Map<number, Partial<DevotionalDay>>();
      for (const item of data.days) {
        const num = Number(item.dayNumber);
        if (Number.isFinite(num) && num > 0) {
          repairedByDay.set(num, item);
        }
      }

      const updatedDays = target.days.map((d, idx) => {
        const match = repairedByDay.get(d.dayNumber) ?? data.days?.[idx];
        const nextQuiz =
          match?.comprehensionQuiz && match.comprehensionQuiz.length > d.comprehensionQuiz.length
            ? match.comprehensionQuiz
            : d.comprehensionQuiz;
        return normalizeDayContent(
          {
            ...d,
            comprehensionQuiz: nextQuiz,
          },
          idx
        );
      });

      const updatedDevotional: GroupDevotional = { ...target, days: updatedDays };
      setGroupDevotionals((prev) =>
        prev.map((d) => (d.id === updatedDevotional.id ? updatedDevotional : d))
      );

      if (user) {
        const mergedForSave = mergeGroupDevotionalWithProgress(
          updatedDevotional,
          memberProgressMap[updatedDevotional.id]
        );
        await saveGroupDevotional(user, mergedForSave, updatedDevotional.published);
      }
      showToast('Se completaron las 5 preguntas de comprensión en cada día.');
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'No pudimos completar las preguntas faltantes.';
      showToast(msg);
    } finally {
      setRepairingPlanId((curr) => (curr === planId ? null : curr));
    }
  };

  const handleDeleteGroupDevotional = async (planId: string) => {
    const targetPlan = effectiveGroupDevotionals.find((p) => p.id === planId);
    if (!canManageGroupPlan(targetPlan)) {
      showToast('Solo el administrador o el pastor autor pueden eliminar este devocional.');
      return;
    }
    if (isPreviewMode) {
      setPreviewDeletedIds((curr) => (curr.includes(planId) ? curr : [...curr, planId]));
      if (activePlanId === planId) {
        const next = effectiveGroupDevotionals.find((p) => p.id !== planId);
        setActivePlanId(next?.id ?? null);
      }
      showToast('Modo prueba: devocional eliminado solo en esta simulación.');
      return;
    }
    let clearedAreaIds: string[] = [];
    if (user) {
      try {
        clearedAreaIds = await deleteGroupDevotional(planId);
      } catch (err) {
        console.error('Error deleting group devotional in cloud:', err);
        showToast('No se pudo borrar en Firebase. El devocional sigue disponible para todos; inténtalo de nuevo.');
        return;
      }
    } else {
      recordPlanIdAsDeleted(planId);
    }
    if (clearedAreaIds.length > 0) {
      const clearedIds = new Set(clearedAreaIds);
      setChurchAreas((areas) =>
        areas.map((area) =>
          clearedIds.has(area.id)
            ? {
                ...area,
                assignedDevotionalId: area.assignedDevotionalId === planId ? '' : area.assignedDevotionalId,
                assignedWeekStart: area.assignedDevotionalId === planId ? '' : area.assignedWeekStart,
                nextDevotionalId: area.nextDevotionalId === planId ? '' : area.nextDevotionalId,
                nextWeekStart: area.nextDevotionalId === planId ? '' : area.nextWeekStart,
              }
            : area
        )
      );
    }
    setGroupDevotionals((prev) => {
      const remaining = prev.filter((p) => p.id !== planId);
      replacePersistedGroupDevotionals(remaining);
      return remaining;
    });
    if (activePlanId === planId) {
      const next = groupDevotionals.find((p) => p.id !== planId);
      setActivePlanId(next?.id ?? null);
    }
    showToast('Devocional eliminado de Firebase y de todos los equipos.');
  };

  const handleToggleMemberAccess = async (uid: string, nextActive: boolean) => {
    if (!isAdmin) return;
    setMemberSummaries((prev) =>
      prev.map((s) =>
        s.member.uid === uid
          ? { ...s, member: { ...s.member, active: nextActive } }
          : s
      )
    );
    setGroupMembers((members) => members.map((member) =>
      member.uid === uid ? { ...member, active: nextActive } : member
    ));
    if (user) {
      try {
        await toggleMemberActive(uid, nextActive);
        showToast(nextActive ? 'Acceso reactivado.' : 'Acceso del miembro pausado.');
      } catch (err) {
        console.error('Error toggling member active status:', err);
        showToast('No se pudo actualizar el acceso del miembro.');
        void refreshMembersOverview();
      }
    }
  };

  const handleDeleteMember = async (uid: string) => {
    if (!isAdmin || !user) return;
    try {
      const unassignedAreaIds = await deleteGroupMember(uid);
      setGroupMembers((members) => members.filter((member) => member.uid !== uid));
      setMemberSummaries((summaries) => summaries.filter((summary) => summary.member.uid !== uid));
      if (unassignedAreaIds.length > 0) {
        const ids = new Set(unassignedAreaIds);
        setChurchAreas((areas) => areas.map((area) => ids.has(area.id) ? { ...area, leaderUid: '' } : area));
      }
      showToast('Miembro eliminado de la lista y acceso bloqueado.');
    } catch (error) {
      console.error('Error deleting group member:', error);
      showToast('No se pudo eliminar al miembro. Intenta nuevamente.');
      throw error;
    }
  };

  // --- Member & Personal Isolated Progress Actions ---
  const persistOwnProgress = useCallback(
    (
      planTemplate: DevotionalPlan,
      updater: (currentPlan: DevotionalPlan) => DevotionalPlan,
      debounceMs: number
    ) => {
      const ownerId = isPreviewMode ? viewUserScopeId : user?.uid || userScopeId;
      const groupDev = effectiveGroupDevotionals.find((g) => g.id === planTemplate.id);
      const setTargetProgressMap = isPreviewMode ? setPreviewProgressMap : setMemberProgressMap;
      const setTargetReflectionsMap = isPreviewMode
        ? setPreviewPrivateReflectionsMap
        : setMemberPrivateReflectionsMap;

      setTargetProgressMap((prevProg) => {
        const currentMerged = groupDev
          ? mergeGroupDevotionalWithProgress(
              groupDev,
              prevProg[planTemplate.id],
              effectivePrivateReflectionsMap[planTemplate.id]
            )
          : planTemplate;
        const nextPlan = updater(currentMerged);
        const progressPayload = extractMemberProgressPayload(nextPlan, ownerId);
        const reflectionsPayload = extractPrivateReflectionsPayload(nextPlan, ownerId);

        setTargetReflectionsMap((prevRefl) => ({
          ...prevRefl,
          [planTemplate.id]: {
            ...reflectionsPayload,
            updatedAtIso: new Date().toISOString(),
          },
        }));

        if (user && !isPreviewMode) {
          if (progressSaveTimerRef.current) {
            window.clearTimeout(progressSaveTimerRef.current);
          }
          if (debounceMs <= 0) {
            void Promise.all([
              saveMemberProgress(user.uid, nextPlan),
              saveMemberPrivateReflections(user.uid, nextPlan),
            ]).catch((err) =>
              console.error('Error saving personal progress & reflections:', err)
            );
          } else {
            progressSaveTimerRef.current = window.setTimeout(() => {
              void Promise.all([
                saveMemberProgress(user.uid, nextPlan),
                saveMemberPrivateReflections(user.uid, nextPlan),
              ]).catch((err) =>
                console.error('Error saving personal progress & reflections:', err)
              );
            }, debounceMs);
          }
        }

        return {
          ...prevProg,
          [planTemplate.id]: {
            ...progressPayload,
            updatedAtIso: new Date().toISOString(),
          },
        };
      });
    },
    [effectiveGroupDevotionals, effectivePrivateReflectionsMap, isPreviewMode, user, userScopeId, viewUserScopeId]
  );

  const handleUpdateDayProgress = (
    dayNumber: number,
    patch: Partial<DevotionalDay>
  ) => {
    if (!activePlan) return;
    const lockOptions = getPlanLockOptions(activePlan.id);
    const targetDay = activePlan.days.find((d) => d.dayNumber === dayNumber);
    if (targetDay && isDevotionalDayLocked(targetDay, lockOptions)) {
      const weekStatus = !(viewIsAdmin || viewIsPastor)
        ? getGroupDevotionalWeekStatus(lockOptions.assignedWeekStart)
        : 'active';
      showToast(
        weekStatus === 'expired'
          ? 'El devocional semanal de tu grupo se bloqueó al término del Día 6.'
          : weekStatus === 'upcoming'
            ? 'Este devocional estará disponible a partir del lunes (Día 1).'
            : 'Este día quedó bloqueado automáticamente porque no se completó en su fecha.'
      );
      return;
    }
    const isTypingOnly =
      ('personalNote' in patch || 'reflectionAnswers' in patch) && !('completed' in patch) && !('highlighted' in patch);
    persistOwnProgress(
      activePlan,
      (currentPlan) => {
        const changedAt = new Date().toISOString();
        const updatedDays = currentPlan.days.map((d) => {
          if (d.dayNumber !== dayNumber) return d;
          const nextDay = { ...d, ...patch };

          if ('completed' in patch) {
            nextDay.completedAt = patch.completed
              ? (d.completed ? d.completedAt || '' : changedAt)
              : '';
          }

          if ('reflectionAnswers' in patch) {
            const allReflectionAnswersProvided =
              nextDay.questions.length > 0 &&
              nextDay.questions.every((_, questionIndex) => Boolean(nextDay.reflectionAnswers?.[questionIndex]?.trim()));
            nextDay.reflectionCompletedAt = allReflectionAnswersProvided
              ? (d.reflectionCompleted ? d.reflectionCompletedAt || '' : changedAt)
              : '';
          }

          if ('quizAnswers' in patch) {
            const oldAnswers = d.quizAnswers || [];
            const oldAnswerDates = d.quizAnsweredAt || [];
            const newAnswers = nextDay.quizAnswers || [];
            nextDay.quizAnsweredAt = Array.from({ length: Math.min(5, Math.max(newAnswers.length, nextDay.comprehensionQuiz.length)) }, (_, index) => {
              const answer = newAnswers[index] ?? -1;
              if (answer < 0) return '';
              if (answer === oldAnswers[index] && oldAnswerDates[index]) return oldAnswerDates[index];
              return changedAt;
            });
          }

          return nextDay;
        });
        return sanitizePlan(
          { ...currentPlan, days: updatedDays },
          currentPlan.ownerId,
          currentPlan.id
        );
      },
      isTypingOnly ? ('reflectionAnswers' in patch ? 700 : 1100) : 0
    );
  };

  const handleUpdatePlanReminder = (planId: string, reminder: ReminderConfig) => {
    const target = mergedPlans.find((p) => p.id === planId);
    if (!target) return;
    persistOwnProgress(
      target,
      (currentPlan) =>
        sanitizePlan({ ...currentPlan, reminder }, currentPlan.ownerId, currentPlan.id),
      600
    );
  };

  const handleAddCustomVerse = async (input: {
    verseRef: string;
    verseText: string;
    tone: HighlightTone;
    note: string;
  }) => {
    const id = generateSafeId('verse');
    let item: HighlightedVerseItem = {
      id,
      ownerId: viewUserScopeId,
      planId: '',
      planTitle: 'Versículo personal',
      dayNumber: 0,
      verseRef: input.verseRef,
      verseText: input.verseText,
      tone: input.tone,
      note: input.note,
    };

    if (isPreviewMode) {
      setPreviewCustomVerses((prev) => [item, ...prev]);
      showToast('Versículo destacado guardado en simulación.');
      return;
    }

    if (user) {
      try {
        item = await saveCustomVerseToFirestore(user.uid, item);
      } catch (err) {
        console.error('Error saving custom verse to cloud:', err);
      }
    }
    setCustomVerses((prev) => [item, ...prev]);
    showToast('Versículo destacado guardado.');
  };

  const handleRemoveHighlightedVerse = async (item: HighlightedVerseItem) => {
    if (item.dayNumber > 0 && item.planId) {
      const targetPlan = mergedPlans.find((p) => p.id === item.planId);
      if (targetPlan) {
        persistOwnProgress(
          targetPlan,
          (currentPlan) => ({
            ...currentPlan,
            days: currentPlan.days.map((d) =>
              d.dayNumber === item.dayNumber ? { ...d, highlighted: false } : d
            ),
          }),
          0
        );
      }
    } else if (isPreviewMode) {
      setPreviewCustomVerses((prev) => prev.filter((v) => v.id !== item.id));
    } else {
      setCustomVerses((prev) => prev.filter((v) => v.id !== item.id));
      if (user) {
        try {
          await deleteCustomVerseFromFirestore(user.uid, item.id);
        } catch (err) {
          console.error('Error deleting custom verse from cloud:', err);
        }
      }
    }
    showToast('Versículo quitado de destacados.');
  };

  const handleRequestPushPermission = async () => {
    const next = await requestPushPermission();
    if (next !== 'granted') {
      setPermissionState(next);
      if (next === 'denied') {
        showToast('El navegador bloqueó el permiso de notificaciones.');
      }
      return;
    }
    if (!user?.uid) {
      setPermissionState('setup-required');
      showToast('Inicia sesión para activar las notificaciones de este teléfono.');
      return;
    }
    try {
      await registerDevicePushToken(user.uid);
      setPermissionState('granted');
      showToast('Notificaciones activadas. Llegarán aunque la página esté cerrada.');
    } catch (error) {
      console.error('Could not register this device for remote push notifications:', error);
      setPermissionState('setup-required');
      showToast('No se pudo conectar el envío remoto. Falta terminar la configuración de Firebase.');
    }
  };

  const handleTestPushNotification = async (plan: DevotionalPlan | null) => {
    const target = plan || activePlan;
    const nextDay = target ? getNextPendingDay(target) : null;
    const title = target ? `Fuego Nuevo · ${target.title}` : 'Fuego Nuevo · Recordatorio diario';
    const body =
      target && nextDay
        ? `${target.reminder.customMessage} — "${nextDay.keyVerseText}" (${nextDay.keyVerseRef})`
        : 'Es buen momento para tu lectura bíblica de hoy.';

    setLastNotificationPreview({ title, body });
    const result = await dispatchDevotionalPushNotification({
      title,
      body,
      planId: target?.id || 'default',
    });

    if (result.deliveredViaBrowser) {
      showToast('Notificación push enviada al sistema.');
    } else {
      showToast('Vista previa del recordatorio mostrada.');
    }
  };

  const handleRoleNotificationAction = useCallback(
    (notif: RoleWeeklyNotification) => {
      if (previewTestNotification?.id === notif.id) {
        setPreviewTestNotification(null);
      }
      if (notif.targetTab === 'create' && viewIsPastor && !viewIsAdmin) {
        openBlankPastorTemplate();
      }
      if (notif.targetPlanId) {
        setActivePlanId(notif.targetPlanId);
      }
      if (typeof notif.targetDayNumber === 'number') {
        setSelectedDayNumber(notif.targetDayNumber);
      }
      setActiveTab(notif.targetTab);
    },
    [previewTestNotification, viewIsPastor, viewIsAdmin, openBlankPastorTemplate]
  );

  const handleTestRoleNotification = async (audience: RoleNotificationAudience) => {
    const simulated = buildPreviewRoleNotification(audience, {
      now: currentClockDate,
      area: viewLeaderArea || viewMemberArea || effectiveChurchAreas[0] || null,
      activePlan,
    });
    setPreviewTestNotification(simulated);
    setLastNotificationPreview({ title: simulated.title, body: simulated.body });
    const result = await dispatchDevotionalPushNotification({
      title: simulated.title,
      body: simulated.body,
      planId: simulated.targetPlanId || 'default',
      tag: simulated.id,
      targetTab: simulated.targetTab,
      dayNumber: simulated.targetDayNumber,
    });
    showToast(
      result.deliveredViaBrowser
        ? `Notificación de prueba enviada (${simulated.scheduledLabel}).`
        : `${simulated.title}: ${simulated.body}`
    );
  };

  const userDisplayLabel = user
    ? accountDisplayName || user.displayName || user.email?.split('@')[0] || 'Mi cuenta'
    : demoRole === 'admin'
      ? 'Administrador'
      : demoRole === 'pastor'
        ? 'Pastor'
        : demoRole === 'member'
          ? 'Miembro del grupo'
          : null;

  const pastorUidSet = useMemo(() => new Set(pastors.map((p) => p.uid)), [pastors]);

  const memberSummariesForView = useMemo(() => {
    const filteredSummaries = memberSummaries.filter((s) => !pastorUidSet.has(s.member.uid));
    if (isPreviewMode) {
      const sanitizedSummaries = filteredSummaries.map((summary) => ({
        member: summary.member,
        progressByPlanId: summary.progressByPlanId,
      }));
      if (previewRole === 'leader' && viewLeaderArea) {
        const areaScoped = sanitizedSummaries.filter(
          (s) => s.member.areaId === viewLeaderArea.id || s.member.uid === viewLeaderArea.leaderUid
        );
        const leaderAlreadyListed =
          Boolean(viewLeaderArea.leaderUid) &&
          areaScoped.some((s) => s.member.uid === viewLeaderArea.leaderUid);
        if (leaderAlreadyListed) return areaScoped;
        const simulatedLeader: MemberComplianceSummary = {
          member: {
            uid: viewLeaderArea.leaderUid || 'preview_leader_uid',
            displayName: 'Encargado (Prueba)',
            active: true,
            role: 'member',
            areaId: viewLeaderArea.id,
          },
          progressByPlanId: previewProgressMap,
        };
        return [...areaScoped, simulatedLeader];
      }
      return sanitizedSummaries;
    }

    if (!leaderArea || !user) return filteredSummaries;
    const leaderSummary: MemberComplianceSummary = {
      member: {
        uid: user.uid,
        displayName: accountDisplayName || user.displayName || user.email?.split('@')[0] || 'Encargado',
        active: !memberPaused,
        role: 'member',
        areaId: leaderArea.id,
      },
      progressByPlanId: memberProgressMap,
    };
    return [
      ...filteredSummaries.filter((summary) => summary.member.uid !== user.uid),
      leaderSummary,
    ];
  }, [
    memberSummaries,
    pastorUidSet,
    isPreviewMode,
    previewRole,
    viewLeaderArea,
    previewProgressMap,
    leaderArea,
    user,
    accountDisplayName,
    memberPaused,
    memberProgressMap,
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1C1917]">
      <TopNav
        activeTab={safeTab}
        onSelectTab={(tab) => {
          if (tab === 'create' && viewIsPastor && !viewIsAdmin) {
            openBlankPastorTemplate();
          }
          setActiveTab(tab);
          if ((tab === 'members' || tab === 'areas') && (isAdmin || isPastor)) {
            void refreshMembersOverview();
          }
          if (tab === 'settings' && viewIsAdmin) {
            void fetchChurchAreas().then(setChurchAreas).catch((error) => {
              console.error('Could not refresh church areas:', error);
              showToast('No se pudieron cargar las áreas. Revisa las reglas de Firebase.');
            });
            void Promise.all([
              fetchGroupMembers().catch(() => [] as GroupMemberRecord[]),
              fetchPastors().catch(() => [] as PastorRecord[]),
            ]).then(([members, loadedPastors]) => {
              setPastors(loadedPastors);
              const uidSet = new Set(loadedPastors.map((p) => p.uid));
              setGroupMembers(members.filter((m) => !uidSet.has(m.uid)));
            });
          }
        }}
        isAuthenticated={isAuthenticated && !memberPaused}
        isAdmin={viewIsAdmin}
        isPastor={viewIsPastor}
        isAreaLeader={Boolean(viewLeaderArea)}
        canPreviewRoles={isAdmin && !memberPaused}
        previewRole={isAdmin ? previewRole : null}
        onSelectPreviewRole={isAdmin ? handleSelectPreviewRole : undefined}
        unreadNotificationsCount={visibleRoleNotifications.length}
        roleNotifications={visibleRoleNotifications}
        onSelectNotification={handleRoleNotificationAction}
        userDisplayLabel={userDisplayLabel}
        authReady={authReady}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {isAdmin && !memberPaused && previewRole !== null && (
        <AdminPreviewBar
          previewRole={previewRole}
          areas={effectiveChurchAreas}
          selectedAreaId={previewAreaId || (selectedPreviewArea?.id ?? 'preview_area_demo')}
          onChangeAreaId={handleChangePreviewAreaId}
          onSelectPreviewRole={handleSelectPreviewRole}
        />
      )}

      {memberNameRequired && user && (
        <MemberNameModal
          isSaving={isSavingMemberName}
          onSubmit={handleSaveMemberName}
        />
      )}

      <AnimatePresence>
        {bannerToast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-20 md:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-40 sm:max-w-sm bg-[#1C1917] text-[#FAF8F4] px-4 py-3 rounded-xl shadow-lg flex items-start justify-between gap-3 text-xs sm:text-sm"
          >
            <Bell className="w-4 h-4 text-[#E9D18B] mt-0.5 shrink-0" aria-hidden="true" />
            <span className="leading-snug">{bannerToast}</span>
            <button
              type="button"
              onClick={() => setBannerToast(null)}
              aria-label="Cerrar aviso"
              className="text-[#A8A29E] hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="flex-1 w-full">
        {!authReady || isLoadingData ? (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-20 text-center text-sm text-[#6B655E]">
            Cargando los devocionales del grupo...
          </div>
        ) : !isAuthenticated ? (
          <AuthGate authReady={authReady} onSignIn={handleSignIn} />
        ) : memberPaused ? (
          <AuthGate
            authReady={authReady}
            isPausedMember
            userEmail={user?.email}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
          />
        ) : (
          <>
            {safeTab !== 'editor' && !(viewIsPastor && !viewIsAdmin && safeTab === 'create') && (
              <RoleNotificationBanner
                notifications={visibleRoleNotifications}
                onAction={handleRoleNotificationAction}
                onDismiss={(id) => {
                  if (previewTestNotification?.id === id) {
                    setPreviewTestNotification(null);
                  } else {
                    setDismissedRoleNotifIds((curr) => (curr.includes(id) ? curr : [...curr, id]));
                  }
                }}
              />
            )}
            <AnimatePresence mode="wait">
              <motion.div
                key={safeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="w-full"
              >
              {viewIsAdmin && safeTab === 'create' && (
                <PlanCreator
                  onGenerate={handleGeneratePlan}
                  isGenerating={isGenerating}
                  generationStage={generationStage}
                  errorMessage={generateError}
                  activePlan={activePlan}
                  onOpenActivePlan={() => {
                    setSelectedDayNumber(1);
                    setActiveTab('reader');
                  }}
                />
              )}

              {viewIsPastor && !viewIsAdmin && safeTab === 'create' && (
                <DevotionalEditor
                  plan={editingDraftPlan || pastorFallbackBlankDraft}
                  isPastor
                  initialDayNumber={editingDraftPlan ? editorInitialDay : 0}
                  isSaving={isSavingEditor}
                  onSavePlan={handleSaveEditedPlan}
                  onClose={() => {
                    setEditingDraftPlan(null);
                    setActiveTab('library');
                  }}
                />
              )}

              {safeTab === 'library' && (
                <PlanLibrary
                  plans={libraryPlans}
                  activePlanId={activePlan?.id ?? null}
                  isAdmin={viewIsAdmin}
                  isPastor={viewIsPastor && !viewIsAdmin}
                  currentUserId={
                    isPreviewMode
                      ? 'preview_pastor_uid'
                      : user?.uid || (demoRole === 'pastor' ? 'pastor_demo' : '')
                  }
                  isAreaLeader={Boolean(viewLeaderArea)}
                  assignedPlanId={activeGroupArea?.assignedDevotionalId || ''}
                  assignedWeekStart={!(viewIsAdmin || viewIsPastor) ? getEffectiveAreaAssignedWeekStart(activeGroupArea) : undefined}
                  nextAssignedPlanId={activeGroupArea?.nextDevotionalId || ''}
                  nextWeekStart={activeGroupArea?.nextWeekStart || ''}
                  onOpenAreaSelection={viewLeaderArea ? () => setActiveTab('area-selection') : undefined}
                  onSelectPlan={(planId, dayNumber) => {
                    const targetPlan = libraryPlans.find((p) => p.id === planId);
                    const lockOptions = getPlanLockOptions(planId);
                    const targetDay =
                      dayNumber ??
                      (targetPlan
                        ? (viewIsAdmin || viewIsPastor)
                          ? 1
                          : getFirstAccessibleDay(targetPlan, lockOptions).dayNumber
                        : 1);
                    setActivePlanId(planId);
                    setSelectedDayNumber(targetDay);
                    setActiveTab('reader');
                  }}
                  onEditPlan={
                    viewIsAdmin || viewIsPastor
                      ? (planId) => {
                          setEditingDraftPlan(null);
                          setActivePlanId(planId);
                          setEditorInitialDay(1);
                          setSelectedDayNumber(1);
                          setActiveTab('editor');
                        }
                      : undefined
                  }
                  onTogglePublished={viewIsAdmin || viewIsPastor ? handleTogglePublished : undefined}
                  onDeletePlan={viewIsAdmin || viewIsPastor ? handleDeleteGroupDevotional : undefined}
                  onCreateNew={
                    viewIsAdmin || viewIsPastor
                      ? () => {
                          if (viewIsPastor && !viewIsAdmin) {
                            openBlankPastorTemplate();
                          }
                          setActiveTab('create');
                        }
                      : undefined
                  }
                />
              )}

              {safeTab === 'area-selection' && viewLeaderArea && (
                <PlanLibrary
                  plans={availablePlans}
                  activePlanId={viewLeaderArea.assignedDevotionalId || null}
                  isAdmin={false}
                  isAreaLeader
                  isAreaSelectionPage
                  assignedPlanId={viewLeaderArea.assignedDevotionalId || ''}
                  assignedWeekStart={getEffectiveAreaAssignedWeekStart(viewLeaderArea)}
                  nextAssignedPlanId={viewLeaderArea.nextDevotionalId || ''}
                  nextWeekStart={viewLeaderArea.nextWeekStart || ''}
                  assignForNextWeek={shouldAssignForNextWeek(viewLeaderArea, currentClockDate)}
                  onSelectPlan={(planId, dayNumber) => {
                    const targetPlan = availablePlans.find((p) => p.id === planId);
                    const lockOptions = getPlanLockOptions(planId);
                    const targetDay =
                      dayNumber ??
                      (targetPlan
                        ? getFirstAccessibleDay(targetPlan, lockOptions).dayNumber
                        : 1);
                    setActivePlanId(planId);
                    setSelectedDayNumber(targetDay);
                    setActiveTab('reader');
                  }}
                  onRemoveNextFromArea={async () => {
                    const area = viewLeaderArea;
                    if (!area) return;
                    if (isPreviewMode) {
                      setPreviewAreaOverrides((curr) => ({
                        ...curr,
                        [area.id]: {
                          assignedDevotionalId: area.assignedDevotionalId || '',
                          assignedWeekStart: area.assignedWeekStart || '',
                          nextDevotionalId: '',
                          nextWeekStart: '',
                        },
                      }));
                      showToast('Modo prueba: programación para el lunes retirada en simulación.');
                      return;
                    }
                    try {
                      await saveChurchAreaDevotional(area.id, '', { target: 'clear-next' });
                      setLeaderArea((current) =>
                        current?.id === area.id ? { ...current, nextDevotionalId: '', nextWeekStart: '' } : current
                      );
                      setMemberArea((current) =>
                        current?.id === area.id ? { ...current, nextDevotionalId: '', nextWeekStart: '' } : current
                      );
                      showToast('Programación de la siguiente semana quitada.');
                    } catch (error) {
                      console.error('Could not clear next devotional from area:', error);
                      showToast('No se pudo quitar la programación. Intenta nuevamente.');
                      throw error;
                    }
                  }}
                  onRemoveFromArea={async () => {
                    const area = viewLeaderArea;
                    if (!area) return;
                    if (isPreviewMode) {
                      setPreviewAreaOverrides((curr) => ({
                        ...curr,
                        [area.id]: {
                          assignedDevotionalId: '',
                          assignedWeekStart: '',
                          nextDevotionalId: '',
                          nextWeekStart: '',
                        },
                      }));
                      setActivePlanId((current) => (current === area.assignedDevotionalId ? null : current));
                      showToast('Modo prueba: devocional quitado en simulación (no modifica el área real).');
                      return;
                    }
                    try {
                      await saveChurchAreaDevotional(area.id, '');
                      setLeaderArea((current) =>
                        current?.id === area.id
                          ? {
                              ...current,
                              assignedDevotionalId: '',
                              assignedWeekStart: '',
                              nextDevotionalId: '',
                              nextWeekStart: '',
                            }
                          : current
                      );
                      setMemberArea((current) =>
                        current?.id === area.id
                          ? {
                              ...current,
                              assignedDevotionalId: '',
                              assignedWeekStart: '',
                              nextDevotionalId: '',
                              nextWeekStart: '',
                            }
                          : current
                      );
                      setActivePlanId((current) => current === area.assignedDevotionalId ? null : current);
                      showToast('Devocional quitado del equipo. Elige otro cuando quieras.');
                    } catch (error) {
                      console.error('Could not remove devotional from area:', error);
                      showToast('No se pudo quitar el devocional. Revisa la conexión y vuelve a intentar.');
                      throw error;
                    }
                  }}
                  onAssignToArea={async (devotionalId) => {
                    const selectedPlan = effectiveGroupDevotionals.find((plan) => plan.id === devotionalId);
                    if (!selectedPlan || !selectedPlan.published) {
                      showToast('Ese devocional ya no está disponible para los encargados. Actualiza la lista.');
                      throw new Error('Devotional is no longer available.');
                    }
                    const assignNext = shouldAssignForNextWeek(viewLeaderArea, currentClockDate);

                    if (isPreviewMode) {
                      if (assignNext) {
                        const nextWeekStart = getNextMondayDateKey(currentClockDate);
                        setPreviewAreaOverrides((curr) => ({
                          ...curr,
                          [viewLeaderArea.id]: {
                            assignedDevotionalId: viewLeaderArea.assignedDevotionalId || '',
                            assignedWeekStart: getEffectiveAreaAssignedWeekStart(viewLeaderArea),
                            nextDevotionalId: devotionalId,
                            nextWeekStart,
                          },
                        }));
                        showToast('Modo prueba: programado para el lunes sin interrumpir esta semana.');
                        return;
                      }
                      const simWeekStart = getEffectiveAreaAssignedWeekStart({
                        ...viewLeaderArea,
                        assignedDevotionalId: devotionalId,
                        assignedWeekStart: '',
                      });
                      setPreviewAreaOverrides((curr) => ({
                        ...curr,
                        [viewLeaderArea.id]: {
                          assignedDevotionalId: devotionalId,
                          assignedWeekStart: simWeekStart || '',
                          nextDevotionalId: '',
                          nextWeekStart: '',
                        },
                      }));
                      setActivePlanId(devotionalId);
                      const matchedPlan = availablePlans.find((p) => p.id === devotionalId);
                      setSelectedDayNumber(
                        matchedPlan
                          ? getFirstAccessibleDay(matchedPlan, {
                              isAdmin: false,
                              assignedWeekStart: simWeekStart,
                            }).dayNumber
                          : 1
                      );
                      showToast('Modo prueba: devocional asignado en simulación (no modifica el área real).');
                      return;
                    }
                    try {
                      if (assignNext) {
                        const savedNext = await saveChurchAreaDevotional(viewLeaderArea.id, devotionalId, {
                          target: 'next',
                        });
                        const nextPatch = {
                          nextDevotionalId: savedNext.nextDevotionalId || devotionalId,
                          nextWeekStart: savedNext.nextWeekStart || getNextMondayDateKey(currentClockDate),
                        };
                        setLeaderArea({ ...viewLeaderArea, ...nextPatch });
                        setMemberArea((current) =>
                          current?.id === viewLeaderArea.id ? { ...current, ...nextPatch } : current
                        );
                        showToast('Devocional programado para iniciar el lunes con tu equipo.');
                        return;
                      }

                      const savedAssignment = await saveChurchAreaDevotional(viewLeaderArea.id, devotionalId, {
                        target: 'current',
                      });
                      const nextAreaPatch = {
                        assignedDevotionalId: savedAssignment.assignedDevotionalId || devotionalId,
                        assignedWeekStart: savedAssignment.assignedWeekStart || '',
                        nextDevotionalId: '',
                        nextWeekStart: '',
                      };
                      setLeaderArea({ ...viewLeaderArea, ...nextAreaPatch });
                      setMemberArea((current) =>
                        current?.id === viewLeaderArea.id ? { ...current, ...nextAreaPatch } : current
                      );
                      setActivePlanId(devotionalId);
                      const matchedPlan = availablePlans.find((p) => p.id === devotionalId);
                      setSelectedDayNumber(
                        matchedPlan
                          ? getFirstAccessibleDay(matchedPlan, {
                              isAdmin: false,
                              assignedWeekStart: savedAssignment.assignedWeekStart,
                            }).dayNumber
                          : 1
                      );
                      showToast('Devocional elegido para tu equipo. También aparece en Mi lectura.');
                    } catch (error) {
                      console.error('Could not assign devotional to area:', error);
                      showToast('No se pudo asignar el devocional. Revisa tu conexión y vuelve a intentar.');
                      throw error;
                    }
                  }}
                />
              )}

              {safeTab === 'reader' && (
                <PlanReader
                  plan={activePlan}
                  selectedDayNumber={selectedDayNumber}
                  userScopeId={viewUserScopeId}
                  isAdmin={viewIsAdmin}
                  isPastor={viewIsPastor && !viewIsAdmin}
                  canManageActivePlan={canManageGroupPlan(activePlan)}
                  isAreaLeader={Boolean(viewLeaderArea)}
                  assignedWeekStart={
                    !(viewIsAdmin || viewIsPastor) && activePlan && activeGroupArea?.assignedDevotionalId === activePlan.id
                      ? getEffectiveAreaAssignedWeekStart(activeGroupArea)
                      : undefined
                  }
                  onOpenAreaSelection={viewLeaderArea ? () => setActiveTab('area-selection') : undefined}
                  onSelectDay={setSelectedDayNumber}
                  onUpdateDayProgress={handleUpdateDayProgress}
                  onUpdateDayContent={canManageGroupPlan(activePlan) ? handleUpdateDayContent : undefined}
                  onOpenEditor={
                    canManageGroupPlan(activePlan)
                      ? (dayNumber) => {
                          setEditingDraftPlan(null);
                          setEditorInitialDay(dayNumber);
                          setActiveTab('editor');
                        }
                      : undefined
                  }
                  onTogglePublished={canManageGroupPlan(activePlan) ? handleTogglePublished : undefined}
                  onOpenReminders={() => setActiveTab('reminders')}
                  onRefineDayWithAI={viewIsAdmin && !viewIsPastor ? handleRefineDayWithAI : undefined}
                  onRepairPlanQuizzes={viewIsAdmin && !viewIsPastor ? handleRepairPlanQuizzes : undefined}
                  isTogglingPublish={isTogglingPublish}
                  isRefiningDay={isRefiningDay}
                  isRepairingQuizzes={Boolean(activePlan && repairingPlanId === activePlan.id)}
                  onFallbackAction={() => {
                    if (viewIsPastor && !viewIsAdmin) {
                      openBlankPastorTemplate();
                    }
                    setActiveTab(viewIsAdmin || viewIsPastor ? 'create' : 'library');
                  }}
                />
              )}

              {(viewIsAdmin || viewIsPastor) && safeTab === 'editor' && (
                <DevotionalEditor
                  plan={editingDraftPlan || activePlan}
                  isPastor={viewIsPastor && !viewIsAdmin}
                  initialDayNumber={editorInitialDay}
                  isSaving={isSavingEditor}
                  onSavePlan={handleSaveEditedPlan}
                  onClose={() => {
                    setEditingDraftPlan(null);
                    setActiveTab(activePlan ? 'reader' : 'library');
                  }}
                />
              )}

              {(viewIsAdmin || viewIsPastor || viewLeaderArea) && safeTab === 'members' && (
                <GroupMembersView
                  summaries={memberSummariesForView}
                  devotionals={
                    viewIsAdmin || viewIsPastor
                      ? effectiveGroupDevotionals
                      : effectiveGroupDevotionals
                          .filter((item) => item.id === viewLeaderArea?.assignedDevotionalId)
                          .map((item) => ({ ...item, published: true }))
                  }
                  reportDevotionals={effectiveGroupDevotionals.filter((item) => item.published)}
                  areas={viewIsAdmin || viewIsPastor ? effectiveChurchAreas : viewLeaderArea ? [viewLeaderArea] : []}
                  isAdmin={viewIsAdmin}
                  isPastor={viewIsPastor && !viewIsAdmin}
                  isLoading={isLoadingMembers}
                  onRefresh={refreshMembersOverview}
                  onToggleMemberActive={viewIsAdmin ? handleToggleMemberAccess : undefined}
                  onDeleteMember={viewIsAdmin ? handleDeleteMember : undefined}
                  onRepairPlanQuizzes={viewIsAdmin && !viewIsPastor ? handleRepairPlanQuizzes : undefined}
                  repairingPlanId={repairingPlanId}
                  title={
                    viewIsPastor && !viewIsAdmin
                      ? 'Seguimiento de miembros'
                      : viewLeaderArea
                        ? `Seguimiento de ${viewLeaderArea.name}`
                        : undefined
                  }
                  description={
                    viewIsPastor && !viewIsAdmin
                      ? 'Revisa el avance, respuestas de comprensión y descarga los reportes semanales de todas las áreas.'
                      : viewLeaderArea
                        ? `Miembros asignados a ${viewLeaderArea.name} y su avance en el devocional de esta semana.`
                        : undefined
                  }
                />
              )}

              {viewIsPastor && !viewIsAdmin && safeTab === 'areas' && (
                <PastorAreasView
                  areas={effectiveChurchAreas}
                  members={groupMembers.filter((m) => !pastorUidSet.has(m.uid))}
                  devotionals={effectiveGroupDevotionals.filter((d) => d.published)}
                  isLoading={isLoadingMembers}
                  onRefresh={refreshMembersOverview}
                />
              )}

              {!viewIsAdmin && !viewIsPastor && safeTab === 'verses' && (
                <HighlightedVersesView
                  verses={allHighlightedVerses}
                  onAddCustomVerse={handleAddCustomVerse}
                  onRemoveVerse={handleRemoveHighlightedVerse}
                  onJumpToPlanDay={(planId, dayNumber) => {
                    const targetPlan = libraryPlans.find((p) => p.id === planId);
                    const targetDay = targetPlan?.days.find((d) => d.dayNumber === dayNumber);
                    const lockOptions = getPlanLockOptions(planId);
                    if (targetPlan && targetDay && isDevotionalDayLocked(targetDay, lockOptions)) {
                      const weekStatus = getGroupDevotionalWeekStatus(lockOptions.assignedWeekStart);
                      showToast(
                        weekStatus === 'expired'
                          ? 'El devocional de esta semana se bloqueó al término del Día 6.'
                          : 'Ese día quedó bloqueado porque no se completó en su fecha.'
                      );
                      setActivePlanId(planId);
                      setSelectedDayNumber(getFirstAccessibleDay(targetPlan, lockOptions).dayNumber);
                      setActiveTab('reader');
                      return;
                    }
                    setActivePlanId(planId);
                    setSelectedDayNumber(dayNumber);
                    setActiveTab('reader');
                  }}
                />
              )}

              {safeTab === 'settings' && (
                <SettingsView
                  isAdmin={viewIsAdmin}
                  isPastor={viewIsPastor && !viewIsAdmin}
                  currentName={accountDisplayName || userDisplayLabel || ''}
                  isSavingName={isSavingAccountName}
                  onSaveName={handleSaveAccountName}
                  areas={effectiveChurchAreas}
                  members={groupMembers}
                  pastors={pastors}
                  devotionals={effectiveGroupDevotionals}
                  onCreateArea={handleCreateChurchArea}
                  onAssignAreaLeader={handleAssignAreaLeader}
                  onAssignMemberArea={handleAssignMemberArea}
                  onClearAreaDevotional={handleClearAreaDevotional}
                  onAddPastor={viewIsAdmin ? handleAddPastor : undefined}
                  onRemovePastor={viewIsAdmin ? handleRemovePastor : undefined}
                  onSelectPreviewRole={isAdmin ? handleSelectPreviewRole : undefined}
                />
              )}

              {safeTab === 'reminders' && (
                <RemindersCenter
                  role={currentRoleAudience}
                  plans={mergedPlans}
                  permissionState={permissionState}
                  onRequestPermission={handleRequestPushPermission}
                  onTestPushNotification={handleTestPushNotification}
                  onUpdatePlanReminder={handleUpdatePlanReminder}
                  lastNotificationPreview={lastNotificationPreview}
                  roleNotifications={roleWeeklyNotifications}
                  onNavigateNotification={handleRoleNotificationAction}
                  onTestRoleNotification={handleTestRoleNotification}
                />
              )}
            </motion.div>
          </AnimatePresence>
          </>
        )}
      </main>

      <footer className={`border-t border-[#E6E0D6] py-6 px-4 sm:px-6 text-xs text-[#6B655E] ${safeTab !== 'editor' && !(viewIsPastor && safeTab === 'create') && isAuthenticated && !memberPaused ? 'pb-24 md:pb-6' : ''}`}>
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <span>Fuego Nuevo · Devocionales semanales para tu grupo</span>
          <span>Lectura serena, versículos destacados y seguimiento personal</span>
        </div>
      </footer>
    </div>
  );
}
