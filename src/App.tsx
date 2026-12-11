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
  ReminderConfig,
  UserRole,
} from './types/devotional';
import {
  checkUserAdminDoc,
  deleteCustomVerseFromFirestore,
  deleteGroupDevotional,
  deleteGroupMember,
  ensureUserProfileAndMembership,
  fetchGroupDevotionals,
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
  extractMemberProgressPayload,
  extractPlanHighlightedVerses,
  extractPrivateReflectionsPayload,
  generateSafeId,
  getFirstAccessibleDay,
  getNextPendingDay,
  getReminderMinuteKey,
  isAdminEmail,
  isDevotionalDayLocked,
  mergeGroupDevotionalWithProgress,
  normalizeDayContent,
  sanitizePlan,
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
import { AuthGate } from './components/AuthGate';
import { MemberNameModal } from './components/MemberNameModal';
import { PlanCreator } from './components/PlanCreator';
import { DevotionalEditor } from './components/DevotionalEditor';
import { PlanReader } from './components/PlanReader';
import { PlanLibrary } from './components/PlanLibrary';
import { GroupMembersView } from './components/GroupMembersView';
import { HighlightedVersesView } from './components/HighlightedVersesView';
import { RemindersCenter } from './components/RemindersCenter';
import { SettingsView } from './components/SettingsView';
import { clearQuizAnswers } from './components/ComprehensionQuiz';

function detectLocalhostDemoRole(): UserRole | null {
  if (typeof window === 'undefined') return null;
  const host = window.location.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') return null;
  const demo = new URLSearchParams(window.location.search).get('demo');
  if (demo === 'admin' || demo === 'member') return demo;
  return null;
}

export default function App() {
  const demoRole = useMemo(() => detectLocalhostDemoRole(), []);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(() => Boolean(demoRole));
  const [isAdmin, setIsAdmin] = useState<boolean>(() => demoRole === 'admin');
  const [memberPaused, setMemberPaused] = useState(false);
  const [accountDisplayName, setAccountDisplayName] = useState('');
  const [isSavingAccountName, setIsSavingAccountName] = useState(false);
  const [groupMembers, setGroupMembers] = useState<GroupMemberRecord[]>([]);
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
    if (params.get('view') === 'reader') return 'reader';
    if (demoRole === 'admin') return 'create';
    return 'library';
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStage, setGenerationStage] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [isTogglingPublish, setIsTogglingPublish] = useState(false);
  const [isSavingEditor, setIsSavingEditor] = useState(false);
  const [editorInitialDay, setEditorInitialDay] = useState<number>(1);
  const [isRefiningDay, setIsRefiningDay] = useState(false);
  const [repairingPlanId, setRepairingPlanId] = useState<string | null>(null);

  const [permissionState, setPermissionState] = useState<PushPermissionState>(() =>
    getNotificationPermission()
  );
  const [lastNotificationPreview, setLastNotificationPreview] = useState<{
    title: string;
    body: string;
  } | null>(null);
  const [bannerToast, setBannerToast] = useState<string | null>(null);

  const firedReminderKeysRef = useRef<Set<string>>(new Set());
  const progressSaveTimerRef = useRef<number | null>(null);
  const contentSaveTimerRef = useRef<number | null>(null);

  const isAuthenticated = Boolean(user) || Boolean(demoRole);
  const userScopeId = user?.uid || (demoRole ? `demo_${demoRole}` : 'anon');

  const showToast = useCallback((msg: string) => {
    setBannerToast(msg);
    setTimeout(() => {
      setBannerToast((curr) => (curr === msg ? null : curr));
    }, 4500);
  }, []);

  // Service worker registration for daily push reminders
  useEffect(() => {
    registerReminderServiceWorker();
    if ('serviceWorker' in navigator) {
      const handler = (event: MessageEvent) => {
        if (event.data?.type === 'NOTIFICATION_CLICKED' && event.data.planId) {
          setActivePlanId(event.data.planId);
          setActiveTab('reader');
        }
      };
      navigator.serviceWorker.addEventListener('message', handler);
      return () => navigator.serviceWorker.removeEventListener('message', handler);
    }
  }, []);

  const refreshMembersOverview = useCallback(async () => {
    if (!user || (!isAdmin && !leaderArea)) return;
    setIsLoadingMembers(true);
    try {
      const [members, areas] = await Promise.all([
        fetchGroupMembers(isAdmin ? '' : leaderArea?.id || ''),
        isAdmin ? fetchChurchAreas().catch(() => null) : Promise.resolve(null),
      ]);
      const summaries = await fetchMembersComplianceForAdmin(members, isAdmin);
      setGroupMembers(members);
      setMemberSummaries(summaries);
      if (isAdmin && Array.isArray(areas)) {
        setChurchAreas(areas);
      }
    } catch (err) {
      console.error('Error loading members overview:', err);
    } finally {
      setIsLoadingMembers(false);
    }
  }, [user, isAdmin, leaderArea]);

  // Firebase Auth subscription & isolated role-based cloud load
  useEffect(() => {
    if (demoRole) return;

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setMemberNameRequired(false);
      if (!nextUser) {
        setIsAdmin(false);
        setMemberPaused(false);
        setAccountDisplayName('');
        setGroupMembers([]);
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
        setIsAdmin(adminFlag);

        const membership = await ensureUserProfileAndMembership(nextUser, adminFlag);
        setAccountDisplayName(membership.displayName);
        let currentLeaderArea: ChurchArea | null = null;
        let currentMemberArea: ChurchArea | null = null;
        if (!adminFlag && membership.areaId) {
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
        if (!adminFlag) {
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
        setMemberNameRequired(!adminFlag && membership.active && membership.needsName);
        if (!adminFlag && !membership.active) {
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
          fetchGroupDevotionals(adminFlag, Boolean(currentLeaderArea), (currentMemberArea || currentLeaderArea)?.assignedDevotionalId || ''),
          fetchMemberProgressMap(nextUser.uid),
          adminFlag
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
          const visible = adminFlag ? cached : areaScopedMember ? [] : cached.filter((p) => p.published);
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
            return curr === 'verses' ? 'library' : curr;
          }
          if (curr === 'create' || curr === 'editor' || curr === 'members') {
            return 'library';
          }
          return curr;
        });

        if (adminFlag || currentLeaderArea) {
          const members = await fetchGroupMembers(adminFlag ? '' : currentLeaderArea?.id || '');
          const summaries = await fetchMembersComplianceForAdmin(members, adminFlag);
          setGroupMembers(members);
          setMemberSummaries(summaries);
          if (adminFlag) try {
            setChurchAreas(await fetchChurchAreas());
          } catch (areaError) {
            console.error('Could not load church areas:', areaError);
            setChurchAreas([]);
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

  // Keep group devotional content current across the admin and member accounts.
  useEffect(() => {
    if (!authReady || !user || memberPaused || demoRole) return;
    const assignedDevotionalId = (memberArea || leaderArea)?.assignedDevotionalId || '';
    return subscribeGroupDevotionals(
      isAdmin,
      Boolean(leaderArea),
      assignedDevotionalId,
      (items) => {
        setGroupDevotionals(items);
        replacePersistedGroupDevotionals(items);
        setActivePlanId((current) => current || items[0]?.id || null);
      },
      () => showToast('No se pudo mantener la sincronización en vivo con Firebase. Se conserva la última copia disponible.')
    );
  }, [authReady, demoRole, isAdmin, Boolean(leaderArea), memberPaused, showToast, user, memberArea?.assignedDevotionalId, leaderArea?.assignedDevotionalId]);

  useEffect(() => {
    if (!authReady || !user || isAdmin || demoRole) return;
    return subscribeMemberActive(
      user.uid,
      (active) => setMemberPaused(!active),
      (error) => console.error('Could not watch member access status:', error)
    );
  }, [authReady, user, isAdmin, demoRole]);

  useEffect(() => {
    if (!authReady || !user || isAdmin) return;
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
  }, [authReady, user, isAdmin, memberArea?.id, leaderArea?.id, showToast]);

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

  // Enforce strict client route isolation
  const safeTab: AppTab = useMemo(() => {
    if (
      !isAdmin &&
      (activeTab === 'create' ||
        activeTab === 'editor' ||
        ((activeTab === 'area-selection' || activeTab === 'members') && !leaderArea))
    ) {
      return 'library';
    }
    if (isAdmin && (activeTab === 'verses' || activeTab === 'area-selection')) {
      return 'library';
    }
    return activeTab;
  }, [isAdmin, activeTab, leaderArea]);

  // Merge group devotionals with ONLY this authenticated user's isolated progress
  const mergedPlans = useMemo(() => {
    const visible = groupDevotionals.filter((gd) => {
      if (isAdmin) return true;
      if (leaderArea) return gd.published && Boolean(leaderArea.assignedDevotionalId) && gd.id === leaderArea.assignedDevotionalId;
      if (memberArea?.leaderUid) return gd.published && Boolean(memberArea.assignedDevotionalId) && gd.id === memberArea.assignedDevotionalId;
      if (memberArea?.assignedDevotionalId) return gd.published && gd.id === memberArea.assignedDevotionalId;
      return false;
    });
    return visible.map((gd) =>
      mergeGroupDevotionalWithProgress(
        gd,
        memberProgressMap[gd.id],
        memberPrivateReflectionsMap[gd.id]
      )
    );
  }, [groupDevotionals, memberProgressMap, memberPrivateReflectionsMap, isAdmin, memberArea, leaderArea]);

  // The area reading page stays scoped to its current assignment. Leaders get a separate picker.
  const availablePlans = useMemo(
    () => groupDevotionals
      .filter((gd) => isAdmin || gd.published)
      .map((gd) => mergeGroupDevotionalWithProgress(
        gd,
        memberProgressMap[gd.id],
        memberPrivateReflectionsMap[gd.id]
      )),
    [groupDevotionals, memberProgressMap, memberPrivateReflectionsMap, isAdmin]
  );

  const libraryPlans = useMemo(
    () => (isAdmin ? availablePlans : mergedPlans),
    [isAdmin, availablePlans, mergedPlans]
  );

  const activePlan = useMemo(() => {
    const canBrowseUnassigned = Boolean(leaderArea) && (activeTab === 'area-selection' || activeTab === 'reader');
    const plans = canBrowseUnassigned ? availablePlans : libraryPlans;
    return plans.find((p) => p.id === activePlanId) || mergedPlans[0] || libraryPlans[0] || null;
  }, [activePlanId, activeTab, availablePlans, libraryPlans, mergedPlans, leaderArea]);

  const allHighlightedVerses = useMemo(() => {
    const fromPlans = extractPlanHighlightedVerses(mergedPlans);
    return [...customVerses, ...fromPlans];
  }, [customVerses, mergedPlans]);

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

  const handleSaveAccountName = async (nextName: string) => {
    if (!user || !nextName.trim()) return;
    const cleaned = nextName.trim().replace(/\s+/g, ' ');
    if (cleaned.length > 80) {
      showToast('El nombre no puede superar 80 caracteres.');
      return;
    }
    setIsSavingAccountName(true);
    try {
      await saveAccountDisplayName(user.uid, cleaned, isAdmin);
      setAccountDisplayName(cleaned);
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
      setChurchAreas((areas) => areas.map((area) => area.id === areaId ? { ...area, assignedDevotionalId: '' } : area));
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

  const handleSignOut = async () => {
    if (demoRole) {
      window.location.href = import.meta.env.BASE_URL;
      return;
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

  // --- Admin-only actions ---
  const handleGeneratePlan = async (
    input: GeneratePlanInput & { publishImmediately: boolean }
  ) => {
    if (!isAdmin) return;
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
        savedDevotional = buildGroupDevotionalPayload(
          draftPlan,
          adminUid,
          authorName,
          input.publishImmediately
        );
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

  const handleTogglePublished = async (plan: DevotionalPlan) => {
    if (!isAdmin) return;
    const nextPublished = !plan.published;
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
        setChurchAreas((areas) => areas.map((area) =>
          area.assignedDevotionalId === plan.id ? { ...area, assignedDevotionalId: '' } : area
        ));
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
    if (!isAdmin) return;
    if (contentSaveTimerRef.current) {
      window.clearTimeout(contentSaveTimerRef.current);
      contentSaveTimerRef.current = null;
    }

    setIsSavingEditor(true);
    try {
      const nextPublished = Boolean(updatedPlan.published);
      const saved: GroupDevotional = user
        ? await saveGroupDevotional(user, updatedPlan, nextPublished)
        : buildGroupDevotionalPayload(
            updatedPlan,
            updatedPlan.ownerId || 'admin_demo',
            'Administrador',
            nextPublished
          );

      setGroupDevotionals((prev) => {
        const next = prev.map((d) => (d.id === saved.id ? saved : d));
        savePersistedGroupDevotionals(next);
        return next;
      });
      if (!saved.published) {
        setChurchAreas((areas) =>
          areas.map((area) =>
            area.assignedDevotionalId === saved.id ? { ...area, assignedDevotionalId: '' } : area
          )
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
    if (!isAdmin || !activePlan) return;
    const planId = activePlan.id;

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
    if (!isAdmin || !activePlan) return;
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
    if (!isAdmin || repairingPlanId === planId) return;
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
    if (!isAdmin) {
      showToast('Solo el administrador puede eliminar devocionales.');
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
      setChurchAreas((areas) => areas.map((area) => clearedIds.has(area.id) ? { ...area, assignedDevotionalId: '' } : area));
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
      const ownerId = user?.uid || userScopeId;
      const groupDev = groupDevotionals.find((g) => g.id === planTemplate.id);

      setMemberProgressMap((prevProg) => {
        const currentMerged = groupDev
          ? mergeGroupDevotionalWithProgress(
              groupDev,
              prevProg[planTemplate.id],
              memberPrivateReflectionsMap[planTemplate.id]
            )
          : planTemplate;
        const nextPlan = updater(currentMerged);
        const progressPayload = extractMemberProgressPayload(nextPlan, ownerId);
        const reflectionsPayload = extractPrivateReflectionsPayload(nextPlan, ownerId);

        setMemberPrivateReflectionsMap((prevRefl) => ({
          ...prevRefl,
          [planTemplate.id]: {
            ...reflectionsPayload,
            updatedAtIso: new Date().toISOString(),
          },
        }));

        if (user) {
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
    [groupDevotionals, memberPrivateReflectionsMap, user, userScopeId]
  );

  const handleUpdateDayProgress = (
    dayNumber: number,
    patch: Partial<DevotionalDay>
  ) => {
    if (!activePlan) return;
    const targetDay = activePlan.days.find((d) => d.dayNumber === dayNumber);
    if (targetDay && isDevotionalDayLocked(targetDay, { isAdmin })) {
      showToast('Este día quedó bloqueado automáticamente porque no se completó en su fecha.');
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
      ownerId: userScopeId,
      planId: '',
      planTitle: 'Versículo personal',
      dayNumber: 0,
      verseRef: input.verseRef,
      verseText: input.verseText,
      tone: input.tone,
      note: input.note,
    };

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
    setPermissionState(next);
    if (next === 'granted') {
      showToast('Notificaciones push activadas.');
    } else if (next === 'denied') {
      showToast('El navegador bloqueó el permiso de notificaciones.');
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

  const userDisplayLabel = user
    ? accountDisplayName || user.displayName || user.email?.split('@')[0] || 'Mi cuenta'
    : demoRole === 'admin'
      ? 'Administrador'
      : demoRole === 'member'
        ? 'Miembro del grupo'
        : null;

  const memberSummariesForView = useMemo(() => {
    if (!leaderArea || !user) return memberSummaries;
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
      ...memberSummaries.filter((summary) => summary.member.uid !== user.uid),
      leaderSummary,
    ];
  }, [leaderArea, user, memberSummaries, accountDisplayName, memberPaused, memberProgressMap]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1C1917]">
      <TopNav
        activeTab={safeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'members' && isAdmin) {
            void refreshMembersOverview();
          }
          if (tab === 'settings' && isAdmin) {
            void fetchChurchAreas().then(setChurchAreas).catch((error) => {
              console.error('Could not refresh church areas:', error);
              showToast('No se pudieron cargar las áreas. Revisa las reglas de Firebase.');
            });
            void fetchGroupMembers().then(setGroupMembers).catch((error) => {
              console.error('Could not refresh members for church areas:', error);
            });
          }
        }}
        isAuthenticated={isAuthenticated && !memberPaused}
        isAdmin={isAdmin}
        isAreaLeader={Boolean(leaderArea)}
        userDisplayLabel={userDisplayLabel}
        authReady={authReady}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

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
          <AnimatePresence mode="wait">
            <motion.div
              key={safeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="w-full"
            >
              {isAdmin && safeTab === 'create' && (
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

              {safeTab === 'library' && (
                <PlanLibrary
                  plans={libraryPlans}
                  activePlanId={activePlan?.id ?? null}
                  isAdmin={isAdmin}
                  isAreaLeader={Boolean(leaderArea)}
                  onSelectPlan={(planId, dayNumber) => {
                    const targetPlan = libraryPlans.find((p) => p.id === planId);
                    const targetDay =
                      dayNumber ??
                      (targetPlan
                        ? isAdmin
                          ? 1
                          : getFirstAccessibleDay(targetPlan, { isAdmin }).dayNumber
                        : 1);
                    setActivePlanId(planId);
                    setSelectedDayNumber(targetDay);
                    setActiveTab('reader');
                  }}
                  onEditPlan={
                    isAdmin
                      ? (planId) => {
                          setActivePlanId(planId);
                          setEditorInitialDay(1);
                          setSelectedDayNumber(1);
                          setActiveTab('editor');
                        }
                      : undefined
                  }
                  onTogglePublished={isAdmin ? handleTogglePublished : undefined}
                  onDeletePlan={isAdmin ? handleDeleteGroupDevotional : undefined}
                  onCreateNew={isAdmin ? () => setActiveTab('create') : undefined}
                />
              )}

              {safeTab === 'area-selection' && leaderArea && (
                <PlanLibrary
                  plans={availablePlans}
                  activePlanId={leaderArea.assignedDevotionalId || null}
                  isAdmin={false}
                  isAreaLeader
                  isAreaSelectionPage
                  assignedPlanId={leaderArea.assignedDevotionalId || ''}
                  onSelectPlan={(planId, dayNumber) => {
                    const targetPlan = availablePlans.find((p) => p.id === planId);
                    const targetDay =
                      dayNumber ??
                      (targetPlan
                        ? getFirstAccessibleDay(targetPlan, { isAdmin: false }).dayNumber
                        : 1);
                    setActivePlanId(planId);
                    setSelectedDayNumber(targetDay);
                    setActiveTab('reader');
                  }}
                  onRemoveFromArea={async () => {
                    const area = leaderArea;
                    if (!area) return;
                    try {
                      await saveChurchAreaDevotional(area.id, '');
                      setLeaderArea((current) => current?.id === area.id ? { ...current, assignedDevotionalId: '' } : current);
                      setActivePlanId((current) => current === area.assignedDevotionalId ? null : current);
                      showToast('Devocional quitado del equipo. Elige otro cuando quieras.');
                    } catch (error) {
                      console.error('Could not remove devotional from area:', error);
                      showToast('No se pudo quitar el devocional. Revisa la conexión y vuelve a intentar.');
                      throw error;
                    }
                  }}
                  onAssignToArea={async (devotionalId) => {
                    const selectedPlan = groupDevotionals.find((plan) => plan.id === devotionalId);
                    if (!selectedPlan || !selectedPlan.published) {
                      showToast('Ese devocional ya no está disponible para los encargados. Actualiza la lista.');
                      throw new Error('Devotional is no longer available.');
                    }
                    try {
                      await saveChurchAreaDevotional(leaderArea.id, devotionalId);
                      setLeaderArea({ ...leaderArea, assignedDevotionalId: devotionalId });
                      setActivePlanId(devotionalId);
                      const matchedPlan = availablePlans.find((p) => p.id === devotionalId);
                      setSelectedDayNumber(
                        matchedPlan
                          ? getFirstAccessibleDay(matchedPlan, { isAdmin: false }).dayNumber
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
                  userScopeId={userScopeId}
                  isAdmin={isAdmin}
                  onSelectDay={setSelectedDayNumber}
                  onUpdateDayProgress={handleUpdateDayProgress}
                  onUpdateDayContent={isAdmin ? handleUpdateDayContent : undefined}
                  onOpenEditor={
                    isAdmin
                      ? (dayNumber) => {
                          setEditorInitialDay(dayNumber);
                          setActiveTab('editor');
                        }
                      : undefined
                  }
                  onTogglePublished={isAdmin ? handleTogglePublished : undefined}
                  onOpenReminders={() => setActiveTab('reminders')}
                  onRefineDayWithAI={isAdmin ? handleRefineDayWithAI : undefined}
                  onRepairPlanQuizzes={isAdmin ? handleRepairPlanQuizzes : undefined}
                  isTogglingPublish={isTogglingPublish}
                  isRefiningDay={isRefiningDay}
                  isRepairingQuizzes={Boolean(activePlan && repairingPlanId === activePlan.id)}
                  onFallbackAction={() => setActiveTab(isAdmin ? 'create' : 'library')}
                />
              )}

              {isAdmin && safeTab === 'editor' && (
                <DevotionalEditor
                  plan={activePlan}
                  initialDayNumber={editorInitialDay}
                  isSaving={isSavingEditor}
                  onSavePlan={handleSaveEditedPlan}
                  onClose={() => setActiveTab('reader')}
                />
              )}

              {(isAdmin || leaderArea) && safeTab === 'members' && (
                <GroupMembersView
                  summaries={memberSummariesForView}
                  devotionals={isAdmin ? groupDevotionals : groupDevotionals.filter((item) => item.id === leaderArea?.assignedDevotionalId).map((item) => ({ ...item, published: true }))}
                  reportDevotionals={groupDevotionals.filter((item) => item.published)}
                  areas={isAdmin ? churchAreas : leaderArea ? [leaderArea] : []}
                  isAdmin={isAdmin}
                  isLoading={isLoadingMembers}
                  onRefresh={refreshMembersOverview}
                  onToggleMemberActive={isAdmin ? handleToggleMemberAccess : undefined}
                  onDeleteMember={isAdmin ? handleDeleteMember : undefined}
                  onRepairPlanQuizzes={isAdmin ? handleRepairPlanQuizzes : undefined}
                  repairingPlanId={repairingPlanId}
                  title={leaderArea ? `Seguimiento de ${leaderArea.name}` : undefined}
                  description={leaderArea ? `Miembros asignados a ${leaderArea.name} y su avance en el devocional de esta semana.` : undefined}
                />
              )}

              {!isAdmin && safeTab === 'verses' && (
                <HighlightedVersesView
                  verses={allHighlightedVerses}
                  onAddCustomVerse={handleAddCustomVerse}
                  onRemoveVerse={handleRemoveHighlightedVerse}
                  onJumpToPlanDay={(planId, dayNumber) => {
                    const targetPlan = libraryPlans.find((p) => p.id === planId);
                    const targetDay = targetPlan?.days.find((d) => d.dayNumber === dayNumber);
                    if (targetPlan && targetDay && isDevotionalDayLocked(targetDay, { isAdmin })) {
                      showToast('Ese día quedó bloqueado porque no se completó en su fecha.');
                      setActivePlanId(planId);
                      setSelectedDayNumber(getFirstAccessibleDay(targetPlan, { isAdmin }).dayNumber);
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
                  isAdmin={isAdmin}
                  currentName={accountDisplayName || userDisplayLabel || ''}
                  isSavingName={isSavingAccountName}
                  onSaveName={handleSaveAccountName}
                  areas={churchAreas}
                  members={groupMembers}
                  devotionals={groupDevotionals}
                  onCreateArea={handleCreateChurchArea}
                  onAssignAreaLeader={handleAssignAreaLeader}
                  onAssignMemberArea={handleAssignMemberArea}
                  onClearAreaDevotional={handleClearAreaDevotional}
                />
              )}

              {safeTab === 'reminders' && (
                <RemindersCenter
                  plans={mergedPlans}
                  permissionState={permissionState}
                  onRequestPermission={handleRequestPushPermission}
                  onTestPushNotification={handleTestPushNotification}
                  onUpdatePlanReminder={handleUpdatePlanReminder}
                  lastNotificationPreview={lastNotificationPreview}
                />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </main>

      <footer className={`border-t border-[#E6E0D6] py-6 px-4 sm:px-6 text-xs text-[#6B655E] ${safeTab !== 'editor' && isAuthenticated && !memberPaused ? 'pb-24 md:pb-6' : ''}`}>
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <span>Fuego Nuevo · Devocionales semanales para tu grupo</span>
          <span>Lectura serena, versículos destacados y seguimiento personal</span>
        </div>
      </footer>
    </div>
  );
}
