import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  type DocumentData,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  query,
  onSnapshot,
  type QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { SEED_PLANS } from '../data/seedPlans';
import type {
  ChurchArea,
  DevotionalPlan,
  GroupDevotional,
  GroupMemberRecord,
  HighlightedVerseItem,
  HighlightTone,
  MemberComplianceSummary,
  MemberDayReflections,
  MemberDayState,
  MemberPlanProgress,
  MemberPrivateReflections,
  PastorRecord,
  PlanFocus,
  SharedPlan,
} from '../types/devotional';
import {
  BLUEPRINT_LIMITS,
  buildGroupDevotionalPayload,
  clampText,
  extractMemberProgressPayload,
  extractPrivateReflectionsPayload,
  generateSafeId,
  getAssignableWeekMondayKey,
  getEffectiveAreaAssignedWeekStart,
  getNextMondayDateKey,
  normalizeDayContent,
  normalizeQuizAnswers,
  normalizeReflectionAnswers,
  normalizeReminder,
  resolveEffectiveChurchArea,
  sanitizeId,
  sanitizePlan,
} from '../utils/planLogic';

export const LOCAL_PERSISTED_GROUP_KEY = 'senda_persisted_group_devotionals_v3';
export const LOCAL_DELETED_PLAN_IDS_KEY = 'senda_deleted_group_devotional_ids_v1';
const LOCAL_DEMO_GROUP_KEY = 'senda_demo_group_v2';
const LOCAL_DEMO_PROGRESS_KEY = 'senda_demo_progress_v2';
const LOCAL_DEMO_REFLECTIONS_KEY = 'senda_demo_reflections_v1';
const LOCAL_CUSTOM_VERSES_KEY = 'senda_custom_verses_v1';

function toMillis(val: unknown): number {
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function getDeletedPlanIds(): Set<string> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return new Set();
  }
  try {
    const raw = localStorage.getItem(LOCAL_DELETED_PLAN_IDS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function recordPlanIdAsDeleted(planId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const safeId = sanitizeId(planId, 'plan');
  try {
    const current = getDeletedPlanIds();
    current.add(safeId);
    localStorage.setItem(LOCAL_DELETED_PLAN_IDS_KEY, JSON.stringify(Array.from(current)));

    // Clean up from persisted local store immediately
    const raw = localStorage.getItem(LOCAL_PERSISTED_GROUP_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const filtered = parsed.filter(
          (p: { id?: string }) => p && sanitizeId(String(p.id || ''), 'plan') !== safeId
        );
        localStorage.setItem(LOCAL_PERSISTED_GROUP_KEY, JSON.stringify(filtered));
      }
    }
  } catch {
    // ignore quota/parsing errors
  }
}

export function loadPersistedGroupDevotionals(): GroupDevotional[] {
  const deletedIds = getDeletedPlanIds();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = localStorage.getItem(LOCAL_PERSISTED_GROUP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed
            .map((p) => hydrateGroupDevotional(String(p.id || ''), p as Record<string, unknown>))
            .filter((p) => p && p.id && !deletedIds.has(p.id));
          if (valid.length > 0) {
            return valid;
          }
        }
      }
    } catch {
      // fallback to seed
    }
  }

  // Fallback to seed plans, excluding any explicitly deleted by the admin
  const seeded = SEED_PLANS.filter((p) => !deletedIds.has(p.id)).map((p) =>
    buildGroupDevotionalPayload(p, 'admin_initial', 'Pastor del grupo', true)
  );
  savePersistedGroupDevotionals(seeded);
  return seeded;
}

export function savePersistedGroupDevotionals(items: GroupDevotional[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const deletedIds = getDeletedPlanIds();
  try {
    const existingMap = new Map<string, GroupDevotional>();
    const raw = localStorage.getItem(LOCAL_PERSISTED_GROUP_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && item.id && !deletedIds.has(item.id)) {
              existingMap.set(
                item.id,
                hydrateGroupDevotional(item.id, item as Record<string, unknown>)
              );
            }
          }
        }
      } catch {
        // ignore JSON errors
      }
    }

    for (const item of items) {
      if (item && item.id && !deletedIds.has(item.id)) {
        existingMap.set(item.id, item);
      }
    }

    const merged = Array.from(existingMap.values());
    localStorage.setItem(LOCAL_PERSISTED_GROUP_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage quota errors
  }
}

export function replacePersistedGroupDevotionals(items: GroupDevotional[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const deletedIds = getDeletedPlanIds();
    for (const item of items) {
      if (item?.id) deletedIds.delete(item.id);
    }
    localStorage.setItem(LOCAL_DELETED_PLAN_IDS_KEY, JSON.stringify(Array.from(deletedIds)));
    localStorage.setItem(LOCAL_PERSISTED_GROUP_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLocalDemoGroupDevotionals(): GroupDevotional[] {
  return loadPersistedGroupDevotionals();
}

export function saveLocalDemoGroupDevotionals(items: GroupDevotional[]): void {
  savePersistedGroupDevotionals(items);
}

export function loadLocalDemoProgress(scopeKey: string): Record<string, MemberPlanProgress> {
  try {
    const raw = localStorage.getItem(`${LOCAL_DEMO_PROGRESS_KEY}_${scopeKey}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, MemberPlanProgress>) : {};
  } catch {
    return {};
  }
}

export function saveLocalDemoProgress(
  scopeKey: string,
  progressMap: Record<string, MemberPlanProgress>
): void {
  try {
    localStorage.setItem(`${LOCAL_DEMO_PROGRESS_KEY}_${scopeKey}`, JSON.stringify(progressMap));
  } catch {
    // ignore quota errors
  }
}

export function loadLocalCustomVerses(scopeKey = 'local'): HighlightedVerseItem[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_CUSTOM_VERSES_KEY}_${scopeKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalCustomVerses(verses: HighlightedVerseItem[], scopeKey = 'local'): void {
  try {
    localStorage.setItem(`${LOCAL_CUSTOM_VERSES_KEY}_${scopeKey}`, JSON.stringify(verses));
  } catch {
    // ignore storage quota errors
  }
}

export async function checkUserAdminDoc(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', sanitizeId(uid, 'user')));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function checkUserPastorDoc(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'pastors', sanitizeId(uid, 'user')));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchPastors(): Promise<PastorRecord[]> {
  const path = 'pastors';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((pastorDoc) => {
        const data = pastorDoc.data() as Record<string, unknown>;
        const createdMs = toMillis(data.createdAt);
        const updatedMs = toMillis(data.updatedAt);
        return {
          uid: sanitizeId(String(data.uid || pastorDoc.id), 'pastor'),
          displayName: clampText(data.displayName, 80, 'Pastor') || 'Pastor',
          createdAtIso: createdMs ? new Date(createdMs).toISOString() : undefined,
          updatedAtIso: updatedMs ? new Date(updatedMs).toISOString() : undefined,
        };
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'es'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addPastorRecord(uid: string, displayName: string): Promise<PastorRecord> {
  const safeUid = sanitizeId(uid, 'pastor');
  const safeDisplayName = clampText(displayName, 80, 'Pastor') || 'Pastor';
  const path = `pastors/${safeUid}`;
  try {
    const [areas, memberSnap] = await Promise.all([
      fetchChurchAreas().catch(() => [] as ChurchArea[]),
      getDoc(doc(db, 'members', safeUid)),
    ]);
    const leaderAreas = areas.filter((area) => area.leaderUid === safeUid);
    const batch = writeBatch(db);
    batch.set(doc(db, 'pastors', safeUid), {
      uid: safeUid,
      displayName: safeDisplayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const area of leaderAreas) {
      batch.update(doc(db, 'churchAreas', area.id), {
        leaderUid: '',
        updatedAt: serverTimestamp(),
      });
    }
    if (memberSnap.exists()) {
      batch.delete(doc(db, 'members', safeUid));
    }
    await batch.commit();
    const nowIso = new Date().toISOString();
    return {
      uid: safeUid,
      displayName: safeDisplayName,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removePastorRecord(uid: string, displayName?: string): Promise<GroupMemberRecord | null> {
  const safeUid = sanitizeId(uid, 'pastor');
  const safeDisplayName = clampText(displayName, 80, 'Miembro') || 'Miembro';
  const path = `pastors/${safeUid}`;
  try {
    const [removedSnap, memberSnap] = await Promise.all([
      getDoc(doc(db, 'removedMembers', safeUid)),
      getDoc(doc(db, 'members', safeUid)),
    ]);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'pastors', safeUid));
    let restoredMember: GroupMemberRecord | null = null;
    if (!removedSnap.exists() && !memberSnap.exists()) {
      batch.set(doc(db, 'members', safeUid), {
        uid: safeUid,
        displayName: safeDisplayName,
        active: true,
        role: 'member',
        areaId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      restoredMember = {
        uid: safeUid,
        displayName: safeDisplayName,
        active: true,
        role: 'member',
        areaId: '',
        joinedAtIso: new Date().toISOString(),
        updatedAtIso: new Date().toISOString(),
      };
    }
    await batch.commit();
    return restoredMember;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAccountDisplayName(
  uid: string,
  displayName: string,
  isAdmin: boolean,
  isPastor = false
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const safeDisplayName = clampText(displayName, 80, 'Miembro');
  const batch = writeBatch(db);
  const patch = { displayName: safeDisplayName, updatedAt: serverTimestamp() };
  batch.update(doc(db, 'users', safeUid), patch);
  if (isPastor) {
    batch.update(doc(db, 'pastors', safeUid), patch);
  } else if (!isAdmin) {
    batch.update(doc(db, 'members', safeUid), patch);
  }
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}`);
  }
}

function hydrateChurchArea(areaId: string, data: Record<string, unknown>, fallbackLeaderUid = ''): ChurchArea {
  const createdMs = toMillis(data.createdAt);
  const updatedMs = toMillis(data.updatedAt);
  const assignedDevotionalId = clampText(data.assignedDevotionalId, 128, '');
  const rawWeekStart = clampText(data.assignedWeekStart, 10, '');
  const nextDevotionalId = clampText(data.nextDevotionalId, 128, '');
  const nextWeekStart = clampText(data.nextWeekStart, 10, '');
  const createdAtIso = createdMs ? new Date(createdMs).toISOString() : undefined;
  const updatedAtIso = updatedMs ? new Date(updatedMs).toISOString() : undefined;
  const assignedWeekStart = assignedDevotionalId
    ? getEffectiveAreaAssignedWeekStart({
        assignedDevotionalId,
        assignedWeekStart: rawWeekStart,
        createdAtIso,
        updatedAtIso,
      })
    : '';

  return resolveEffectiveChurchArea({
    id: areaId,
    name: clampText(data.name, 80, 'Área'),
    leaderUid: clampText(data.leaderUid, 128, fallbackLeaderUid),
    assignedDevotionalId,
    assignedWeekStart,
    nextDevotionalId: nextDevotionalId && nextWeekStart ? nextDevotionalId : '',
    nextWeekStart: nextDevotionalId && nextWeekStart ? nextWeekStart : '',
    createdAtIso,
    updatedAtIso,
  });
}

export async function fetchChurchAreas(): Promise<ChurchArea[]> {
  const path = 'churchAreas';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs
      .map((areaDoc) => hydrateChurchArea(areaDoc.id, areaDoc.data() as Record<string, unknown>))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveChurchArea(area: Pick<ChurchArea, 'id' | 'name' | 'leaderUid'>): Promise<ChurchArea> {
  const safeId = sanitizeId(area.id, 'area');
  const name = clampText(area.name, 80, '');
  const leaderUid = clampText(area.leaderUid, 128, '');
  const path = `churchAreas/${safeId}`;
  const ref = doc(db, 'churchAreas', safeId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const existingHydrated = hydrateChurchArea(safeId, existing.data() as Record<string, unknown>);
      const updates: Record<string, unknown> = {
        name,
        leaderUid,
        updatedAt: serverTimestamp(),
      };
      if (existingHydrated.assignedDevotionalId && existingHydrated.assignedWeekStart) {
        updates.assignedWeekStart = existingHydrated.assignedWeekStart;
      }
      await updateDoc(ref, updates);
      return {
        ...existingHydrated,
        name,
        leaderUid,
        updatedAtIso: new Date().toISOString(),
      };
    } else {
      await setDoc(ref, {
        id: safeId,
        name,
        leaderUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const nowIso = new Date().toISOString();
      return {
        id: safeId,
        name,
        leaderUid,
        assignedDevotionalId: '',
        assignedWeekStart: '',
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchChurchAreaForLeader(uid: string): Promise<ChurchArea | null> {
  const safeUid = sanitizeId(uid, 'user');
  try {
    const snap = await getDocs(query(collection(db, 'churchAreas'), where('leaderUid', '==', safeUid), limit(1)));
    const areaDoc = snap.docs[0];
    if (!areaDoc) return null;
    return hydrateChurchArea(areaDoc.id, areaDoc.data() as Record<string, unknown>, safeUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'churchAreas');
  }
}

export function subscribeChurchArea(
  areaId: string,
  onUpdate: (area: ChurchArea) => void,
  onError: (error: Error) => void
): () => void {
  const safeAreaId = sanitizeId(areaId, 'area');
  return onSnapshot(
    doc(db, 'churchAreas', safeAreaId),
    (areaDoc) => {
      if (!areaDoc.exists()) return;
      onUpdate(hydrateChurchArea(areaDoc.id, areaDoc.data() as Record<string, unknown>));
    },
    onError
  );
}

export async function saveChurchAreaDevotional(
  areaId: string,
  devotionalId: string,
  options: { target?: 'current' | 'next' | 'clear-next' | 'clear-all' } = {}
): Promise<{
  assignedDevotionalId?: string;
  assignedWeekStart?: string;
  nextDevotionalId?: string;
  nextWeekStart?: string;
}> {
  const safeAreaId = sanitizeId(areaId, 'area');
  const safeDevotionalId = devotionalId ? sanitizeId(devotionalId, 'plan') : '';
  const target = options.target ?? (safeDevotionalId ? 'current' : 'clear-all');

  try {
    if (target === 'next' && safeDevotionalId) {
      const nextWeekStart = getNextMondayDateKey(new Date());
      await updateDoc(doc(db, 'churchAreas', safeAreaId), {
        nextDevotionalId: safeDevotionalId,
        nextWeekStart,
        updatedAt: serverTimestamp(),
      });
      return {
        nextDevotionalId: safeDevotionalId,
        nextWeekStart,
      };
    }

    if (target === 'clear-next') {
      await updateDoc(doc(db, 'churchAreas', safeAreaId), {
        nextDevotionalId: '',
        nextWeekStart: '',
        updatedAt: serverTimestamp(),
      });
      return {
        nextDevotionalId: '',
        nextWeekStart: '',
      };
    }

    const assignedWeekStart = safeDevotionalId ? getAssignableWeekMondayKey(new Date()) : '';
    await updateDoc(doc(db, 'churchAreas', safeAreaId), {
      assignedDevotionalId: safeDevotionalId,
      assignedWeekStart,
      nextDevotionalId: '',
      nextWeekStart: '',
      updatedAt: serverTimestamp(),
    });
    return {
      assignedDevotionalId: safeDevotionalId,
      assignedWeekStart,
      nextDevotionalId: '',
      nextWeekStart: '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `churchAreas/${safeAreaId}`);
  }
}

export async function fetchChurchAreaById(areaId: string): Promise<ChurchArea | null> {
  const safeAreaId = sanitizeId(areaId, 'area');
  try {
    const areaDoc = await getDoc(doc(db, 'churchAreas', safeAreaId));
    if (!areaDoc.exists()) return null;
    return hydrateChurchArea(areaDoc.id, areaDoc.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `churchAreas/${safeAreaId}`);
  }
}

export async function saveMemberArea(uid: string, areaId: string): Promise<void> {
  const safeUid = sanitizeId(uid, 'member');
  const safeAreaId = areaId ? sanitizeId(areaId, 'area') : '';
  try {
    await updateDoc(doc(db, 'members', safeUid), {
      areaId: safeAreaId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `members/${safeUid}`);
  }
}

export async function saveMemberDisplayName(uid: string, displayName: string): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const safeDisplayName = clampText(displayName, 80, 'Miembro');

  try {
    const batch = writeBatch(db);
    const patch = { displayName: safeDisplayName, updatedAt: serverTimestamp() };
    batch.update(doc(db, 'members', safeUid), patch);
    batch.update(doc(db, 'users', safeUid), patch);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `members/${safeUid}`);
  }
}

export async function ensureUserProfileAndMembership(
  user: User,
  isAdmin: boolean,
  isPastor = false
 ): Promise<{ active: boolean; needsName: boolean; displayName: string; areaId: string }> {
  const userPath = `users/${user.uid}`;
  const displayName = clampText(user.displayName || user.email?.split('@')[0], 80, 'Miembro');
  const email = clampText(user.email, 120, 'miembro@senda.app');

  if (!isAdmin) {
    try {
      const removed = await getDoc(doc(db, 'removedMembers', user.uid));
      if (removed.exists()) return { active: false, needsName: false, displayName, areaId: '' };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `removedMembers/${user.uid}`);
    }
  }

  let currentDisplayName = displayName;
  try {
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      currentDisplayName = clampText(userSnap.data().displayName, 80, displayName) || displayName;
      await updateDoc(userRef, {
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  if (isAdmin) {
    return { active: true, needsName: false, displayName: currentDisplayName, areaId: '' };
  }

  if (isPastor) {
    try {
      const pastorSnap = await getDoc(doc(db, 'pastors', user.uid));
      if (pastorSnap.exists()) {
        const pastorName = clampText(pastorSnap.data().displayName, 80, currentDisplayName);
        if (pastorName) currentDisplayName = pastorName;
      }
    } catch {
      // Fallback to profile displayName
    }
    return { active: true, needsName: false, displayName: currentDisplayName, areaId: '' };
  }

  const memberPath = `members/${user.uid}`;
  try {
    const memberRef = doc(db, 'members', user.uid);
    const memberSnap = await getDoc(memberRef);
    if (!memberSnap.exists()) {
      await setDoc(memberRef, {
        uid: user.uid,
        displayName,
        active: true,
        role: 'member',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { active: true, needsName: true, displayName: currentDisplayName, areaId: '' };
    }
    const existing = memberSnap.data();
    return {
      active: Boolean(existing.active),
      needsName: false,
      displayName: clampText(existing.displayName, 80, currentDisplayName) || currentDisplayName,
      areaId: clampText(existing.areaId, 128, ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, memberPath);
  }
}

function hydrateGroupDevotional(id: string, data: Record<string, unknown>): GroupDevotional {
  const createdMs = toMillis(data.createdAt);
  const updatedMs = toMillis(data.updatedAt);
  const focus: PlanFocus =
    data.focus === 'estudio' || data.focus === 'grupo' || data.focus === 'devocional'
      ? data.focus
      : 'devocional';
  const rawMinutes = Number(data.estimatedMinutes);
  const estimatedMinutes = Number.isFinite(rawMinutes)
    ? Math.min(60, Math.max(5, Math.round(rawMinutes)))
    : 10;
  const rawDays = Array.isArray(data.days) ? data.days.slice(0, 6) : [];

  return {
    id: sanitizeId(id, 'plan'),
    ownerId: sanitizeId(String(data.ownerId || 'admin'), 'admin'),
    authorName: clampText(data.authorName, 80, 'Administrador'),
    title: clampText(data.title, BLUEPRINT_LIMITS.titleMax, 'Devocional semanal'),
    subtitle: clampText(data.subtitle, BLUEPRINT_LIMITS.subtitleMax, ''),
    theme: clampText(data.theme, BLUEPRINT_LIMITS.themeMax, 'Fe y palabra'),
    focus,
    estimatedMinutes,
    bibleVersion: clampText(data.bibleVersion, BLUEPRINT_LIMITS.bibleVersionMax, 'Reina-Valera 1960'),
    weeklySummary: clampText(data.weeklySummary, BLUEPRINT_LIMITS.weeklySummaryMax, ''),
    published: Boolean(data.published),
    days: rawDays.map((d, idx) => normalizeDayContent((d || {}) as Record<string, unknown>, idx)),
    createdAtIso: createdMs ? new Date(createdMs).toISOString() : undefined,
    updatedAtIso: updatedMs ? new Date(updatedMs).toISOString() : undefined,
  };
}

export async function fetchGroupDevotionals(
  isAdmin: boolean,
  _isAreaLeader = false,
  _assignedPlanId = ''
): Promise<GroupDevotional[]> {
  const path = 'groupDevotionals';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(200))
      : query(collection(db, path), where('published', '==', true), limit(200));
    const snap = await getDocsFromServer(q);
    const rows = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          updatedMs: toMillis(data.updatedAt) || toMillis(data.createdAt),
          item: hydrateGroupDevotional(d.id, data),
        };
      });
    rows.sort((a, b) => b.updatedMs - a.updatedMs);
    const firestorePlans = rows.map((r) => r.item);
    replacePersistedGroupDevotionals(firestorePlans);
    return firestorePlans;
  } catch (error) {
    console.error('Firestore fetchGroupDevotionals failed:', error);
    throw error;
  }
}

export function subscribeGroupDevotionals(
  isAdmin: boolean,
  _isAreaLeader: boolean,
  _assignedPlanId: string,
  onUpdate: (items: GroupDevotional[]) => void,
  onError: (error: Error) => void
): () => void {
  const path = 'groupDevotionals';
  const q = isAdmin
    ? query(collection(db, path), limit(200))
    : query(collection(db, path), where('published', '==', true), limit(200));

  return onSnapshot(
    q,
    (snap) => {
      if (snap.metadata.fromCache) return;
      const items = snap.docs
        .map((d) => hydrateGroupDevotional(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => Date.parse(b.updatedAtIso || b.createdAtIso || '') - Date.parse(a.updatedAtIso || a.createdAtIso || ''));
      replacePersistedGroupDevotionals(items);
      onUpdate(items);
    },
    (error) => {
      console.error('Live Firestore group devotional subscription failed:', error);
      onError(error);
    }
  );
}

export async function saveGroupDevotional(
  authorUser: User,
  plan: DevotionalPlan,
  published: boolean
): Promise<GroupDevotional> {
  const authorName = clampText(
    authorUser.displayName || authorUser.email?.split('@')[0],
    80,
    'Administrador'
  );
  const payload = buildGroupDevotionalPayload(plan, authorUser.uid, authorName, published);

  const path = `groupDevotionals/${payload.id}`;
  const docRef = doc(db, 'groupDevotionals', payload.id);

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      savePersistedGroupDevotionals([payload]);
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const nowIso = new Date().toISOString();
      return {
        ...payload,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };
    }

    const existingData = existing.data() as Record<string, unknown>;
    const existingOwnerId = sanitizeId(String(existingData.ownerId || payload.ownerId), 'admin');
    const existingAuthorName = clampText(existingData.authorName, 80, payload.authorName) || payload.authorName;
    const effectiveAuthorName = existingOwnerId === authorUser.uid ? payload.authorName : existingAuthorName;
    const existingCreatedMs = toMillis(existingData.createdAt);
    const updates = {
      title: payload.title,
      subtitle: payload.subtitle,
      theme: payload.theme,
      focus: payload.focus,
      estimatedMinutes: payload.estimatedMinutes,
      bibleVersion: payload.bibleVersion,
      weeklySummary: payload.weeklySummary,
      published: payload.published,
      days: payload.days,
      authorName: effectiveAuthorName,
      updatedAt: serverTimestamp(),
    };
    const finalLocal: GroupDevotional = {
      ...payload,
      ownerId: existingOwnerId,
      authorName: effectiveAuthorName,
      createdAtIso: existingCreatedMs ? new Date(existingCreatedMs).toISOString() : undefined,
      updatedAtIso: new Date().toISOString(),
    };
    savePersistedGroupDevotionals([finalLocal]);

    if (!published) {
      const assignedAreas = (await fetchChurchAreas()).filter(
        (area) => area.assignedDevotionalId === payload.id || area.nextDevotionalId === payload.id
      );
      if (assignedAreas.length >= 500) throw new Error('No se puede retirar el devocional de más de 499 grupos en una sola operación.');
      const batch = writeBatch(db);
      batch.update(docRef, updates);
      for (const area of assignedAreas) {
        const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (area.assignedDevotionalId === payload.id) {
          patch.assignedDevotionalId = '';
          patch.assignedWeekStart = '';
        }
        if (area.nextDevotionalId === payload.id) {
          patch.nextDevotionalId = '';
          patch.nextWeekStart = '';
        }
        batch.update(doc(db, 'churchAreas', area.id), patch);
      }
      await batch.commit();
    } else {
      await updateDoc(docRef, updates);
    }
    return finalLocal;
  } catch (error) {
    console.error('Firestore saveGroupDevotional failed; the local copy is preserved but cloud sync did not complete:', error);
    throw error;
  }
}

export async function deleteGroupDevotional(planId: string): Promise<string[]> {
  const safeId = sanitizeId(planId, 'plan');
  const path = `groupDevotionals/${safeId}`;
  try {
    const assignedAreas = (await fetchChurchAreas()).filter(
      (area) => area.assignedDevotionalId === safeId || area.nextDevotionalId === safeId
    );
    if (assignedAreas.length >= 500) throw new Error('No se puede quitar el devocional de más de 499 grupos en una sola operación.');
    const batch = writeBatch(db);
    batch.delete(doc(db, 'groupDevotionals', safeId));
    for (const area of assignedAreas) {
      const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (area.assignedDevotionalId === safeId) {
        patch.assignedDevotionalId = '';
        patch.assignedWeekStart = '';
      }
      if (area.nextDevotionalId === safeId) {
        patch.nextDevotionalId = '';
        patch.nextWeekStart = '';
      }
      batch.update(doc(db, 'churchAreas', area.id), patch);
    }
    await batch.commit();
    recordPlanIdAsDeleted(safeId);
    return assignedAreas.map((area) => area.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function hydrateMemberProgress(
  planId: string,
  userId: string,
  data: Record<string, unknown>
): MemberPlanProgress {
  const createdMs = toMillis(data.createdAt);
  const updatedMs = toMillis(data.updatedAt);
  const rawDays = Array.isArray(data.days) ? data.days.slice(0, 6) : [];
  const days = rawDays.map((item, idx) => {
    const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const tone: HighlightTone =
      rec.highlightTone === 'amber' || rec.highlightTone === 'sage' || rec.highlightTone === 'stone'
        ? rec.highlightTone
        : 'amber';
    return {
      dayNumber: Math.min(6, Math.max(1, Number(rec.dayNumber) || idx + 1)),
      completed: Boolean(rec.completed),
      completedAt: typeof rec.completedAt === 'string' ? rec.completedAt : '',
      highlighted: Boolean(rec.highlighted),
      highlightTone: tone,
      personalNote: clampText(rec.personalNote, BLUEPRINT_LIMITS.personalNoteMax, ''),
      quizAnswers: normalizeQuizAnswers(rec.quizAnswers),
      quizAnsweredAt: Array.isArray(rec.quizAnsweredAt) ? rec.quizAnsweredAt.slice(0, 5).map((value) => typeof value === 'string' ? value : '') : [],
      reflectionCompleted: Boolean(rec.reflectionCompleted),
      reflectionCompletedAt: typeof rec.reflectionCompletedAt === 'string' ? rec.reflectionCompletedAt : '',
    };
  });

  return {
    planId: sanitizeId(String(data.planId || planId), 'plan'),
    ownerId: sanitizeId(String(data.ownerId || userId), 'user'),
    completedCount: Math.min(6, Math.max(0, Number(data.completedCount) || 0)),
    days,
    reminder: normalizeReminder(
      data.reminder && typeof data.reminder === 'object'
        ? (data.reminder as Partial<MemberPlanProgress['reminder']>)
        : undefined
    ),
    createdAtIso: createdMs ? new Date(createdMs).toISOString() : undefined,
    updatedAtIso: updatedMs ? new Date(updatedMs).toISOString() : undefined,
  };
}

function hydrateMemberPrivateReflections(
  planId: string,
  userId: string,
  data: Record<string, unknown>
): MemberPrivateReflections {
  const createdMs = toMillis(data.createdAt);
  const updatedMs = toMillis(data.updatedAt);
  const rawDays = Array.isArray(data.days) ? data.days.slice(0, 6) : [];
  const days: MemberDayReflections[] = rawDays.map((item, idx) => {
    const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      dayNumber: Math.min(6, Math.max(1, Number(rec.dayNumber) || idx + 1)),
      answers: normalizeReflectionAnswers(rec.answers),
    };
  });

  return {
    planId: sanitizeId(String(data.planId || planId), 'plan'),
    ownerId: sanitizeId(String(data.ownerId || userId), 'user'),
    days,
    createdAtIso: createdMs ? new Date(createdMs).toISOString() : undefined,
    updatedAtIso: updatedMs ? new Date(updatedMs).toISOString() : undefined,
  };
}

async function fetchAllOwnedProgressDocuments(
  path: string,
  userId: string
): Promise<Array<QueryDocumentSnapshot<DocumentData>>> {
  const docs: Array<QueryDocumentSnapshot<DocumentData>> = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | undefined;
  do {
    const ref = collection(db, path);
    const page = cursor
      ? query(ref, where('ownerId', '==', userId), startAfter(cursor), limit(100))
      : query(ref, where('ownerId', '==', userId), limit(100));
    const snap = await getDocs(page);
    docs.push(...snap.docs);
    cursor = snap.docs.length === 100 ? snap.docs[snap.docs.length - 1] : undefined;
  } while (cursor);
  return docs;
}

export async function fetchMemberPrivateReflectionsMap(
  userId: string
): Promise<Record<string, MemberPrivateReflections>> {
  const path = `users/${userId}/privateReflections`;
  try {
    const docs = await fetchAllOwnedProgressDocuments(path, userId);
    const map: Record<string, MemberPrivateReflections> = {};
    for (const d of docs) {
      const refItem = hydrateMemberPrivateReflections(d.id, userId, d.data() as Record<string, unknown>);
      map[refItem.planId] = refItem;
    }
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMemberPrivateReflections(
  userId: string,
  plan: DevotionalPlan
): Promise<MemberPrivateReflections> {
  const safePlan = sanitizePlan(plan, plan.ownerId, plan.id);
  const payload = extractPrivateReflectionsPayload(safePlan, userId);
  const path = `users/${userId}/privateReflections/${payload.planId}`;
  const docRef = doc(db, 'users', userId, 'privateReflections', payload.planId);

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        days: payload.days,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...payload,
      updatedAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchMemberProgressMap(
  userId: string
): Promise<Record<string, MemberPlanProgress>> {
  const path = `users/${userId}/progress`;
  try {
    const docs = await fetchAllOwnedProgressDocuments(path, userId);
    const map: Record<string, MemberPlanProgress> = {};
    for (const d of docs) {
      const progress = hydrateMemberProgress(d.id, userId, d.data() as Record<string, unknown>);
      map[progress.planId] = progress;
    }
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMemberProgress(
  userId: string,
  plan: DevotionalPlan
): Promise<MemberPlanProgress> {
  const safePlan = sanitizePlan(plan, plan.ownerId, plan.id);
  const payload = extractMemberProgressPayload(safePlan, userId);
  const path = `users/${userId}/progress/${payload.planId}`;
  const docRef = doc(db, 'users', userId, 'progress', payload.planId);

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        completedCount: payload.completedCount,
        days: payload.days,
        reminder: payload.reminder,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      ...payload,
      updatedAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchGroupMembers(areaId = ''): Promise<GroupMemberRecord[]> {
  const path = 'members';
  try {
    const rows: Array<{ createdMs: number; member: GroupMemberRecord }> = [];
    let cursor: QueryDocumentSnapshot<DocumentData> | undefined;

    do {
      const membersRef = collection(db, path);
      const pageQuery = areaId
        ? cursor
          ? query(membersRef, where('areaId', '==', areaId), startAfter(cursor), limit(100))
          : query(membersRef, where('areaId', '==', areaId), limit(100))
        : cursor
          ? query(membersRef, startAfter(cursor), limit(100))
          : query(membersRef, limit(100));
      const snap = await getDocs(pageQuery);
      for (const d of snap.docs) {
        const data = d.data();
        const createdMs = toMillis(data.createdAt);
        const updatedMs = toMillis(data.updatedAt);
        rows.push({
          createdMs,
          member: {
            uid: sanitizeId(String(data.uid || d.id), 'member'),
            displayName: clampText(data.displayName, 80, 'Miembro'),
            active: Boolean(data.active),
            role: 'member' as const,
            areaId: clampText(data.areaId, 128, ''),
            joinedAtIso: createdMs ? new Date(createdMs).toISOString() : undefined,
            updatedAtIso: updatedMs ? new Date(updatedMs).toISOString() : undefined,
          },
        });
      }
      cursor = snap.docs.length === 100 ? snap.docs[snap.docs.length - 1] : undefined;
    } while (cursor);

    rows.sort((a, b) => b.createdMs - a.createdMs);
    return rows.map((row) => row.member);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeMemberActive(
  memberUid: string,
  onUpdate: (active: boolean) => void,
  onError: (error: Error) => void
): () => void {
  const safeUid = sanitizeId(memberUid, 'member');
  return onSnapshot(
    doc(db, 'members', safeUid),
    (snap) => onUpdate(snap.exists() && snap.data().active === true),
    onError
  );
}

export async function deleteGroupMember(memberUid: string): Promise<string[]> {
  const safeUid = sanitizeId(memberUid, 'member');
  const path = `members/${safeUid}`;
  try {
    const leaderAreas = (await fetchChurchAreas()).filter((area) => area.leaderUid === safeUid);
    if (leaderAreas.length > 497) throw new Error('Este miembro está asignado a demasiadas áreas para eliminarlo en una sola operación.');
    const batch = writeBatch(db);
    batch.set(doc(db, 'removedMembers', safeUid), {
      uid: safeUid,
      removedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'members', safeUid));
    for (const area of leaderAreas) {
      batch.update(doc(db, 'churchAreas', area.id), {
        leaderUid: '',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return leaderAreas.map((area) => area.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function toggleMemberActive(memberUid: string, active: boolean): Promise<void> {
  const safeUid = sanitizeId(memberUid, 'member');
  const path = `members/${safeUid}`;
  try {
    await updateDoc(doc(db, 'members', safeUid), {
      active: Boolean(active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchMembersComplianceForAdmin(
  members: GroupMemberRecord[],
  includePrivateReflections = false
): Promise<MemberComplianceSummary[]> {
  const summaries: MemberComplianceSummary[] = [];
  const batchSize = 8;
  for (let offset = 0; offset < members.length; offset += batchSize) {
    const batch = await Promise.all(
      members.slice(offset, offset + batchSize).map(async (member) => {
        try {
          const [progressByPlanId, privateReflectionsByPlanId] = await Promise.all([
            fetchMemberProgressMap(member.uid),
            includePrivateReflections
              ? fetchMemberPrivateReflectionsMap(member.uid).catch(() => ({}))
              : Promise.resolve(undefined),
          ]);
          return {
            member,
            progressByPlanId,
            ...(includePrivateReflections ? { privateReflectionsByPlanId } : {}),
          };
        } catch {
          return {
            member,
            progressByPlanId: {},
            ...(includePrivateReflections ? { privateReflectionsByPlanId: {} } : {}),
          };
        }
      })
    );
    summaries.push(...batch);
  }
  return summaries;
}

export async function fetchUserCustomVerses(userId: string): Promise<HighlightedVerseItem[]> {
  const path = `users/${userId}/verses`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', userId), limit(50));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      const updatedMs = toMillis(data.updatedAt);
      return {
        updatedMs,
        verse: {
          id: d.id,
          ownerId: String(data.ownerId || userId),
          planId: String(data.planId || ''),
          planTitle: String(data.planTitle || 'Versículo personal'),
          dayNumber: Number(data.dayNumber || 0),
          verseRef: String(data.verseRef || ''),
          verseText: String(data.verseText || ''),
          tone: (data.tone as HighlightTone) || 'amber',
          note: String(data.note || ''),
          createdAtIso: updatedMs ? new Date(updatedMs).toISOString() : undefined,
        },
      };
    });
    rows.sort((a, b) => b.updatedMs - a.updatedMs);
    return rows.map((r) => r.verse);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCustomVerseToFirestore(
  userId: string,
  verse: Omit<HighlightedVerseItem, 'ownerId'>
): Promise<HighlightedVerseItem> {
  const id = sanitizeId(verse.id || generateSafeId('verse'), 'verse');
  const path = `users/${userId}/verses/${id}`;
  const docRef = doc(db, 'users', userId, 'verses', id);

  const payload = {
    id,
    ownerId: userId,
    planId: clampText(verse.planId, BLUEPRINT_LIMITS.idMax, ''),
    planTitle: clampText(verse.planTitle, BLUEPRINT_LIMITS.titleMax, 'Versículo personal'),
    dayNumber: Math.min(7, Math.max(0, Number(verse.dayNumber) || 0)),
    verseRef: clampText(verse.verseRef, BLUEPRINT_LIMITS.verseRefMax, 'Salmos 119:105'),
    verseText: clampText(verse.verseText, BLUEPRINT_LIMITS.verseTextMax, ''),
    tone: verse.tone,
    note: clampText(verse.note, BLUEPRINT_LIMITS.verseNoteMax, ''),
  };

  try {
    await setDoc(docRef, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCustomVerseFromFirestore(
  userId: string,
  verseId: string
): Promise<void> {
  const safeId = sanitizeId(verseId);
  const path = `users/${userId}/verses/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'verses', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSharedPlanById(shareId: string): Promise<SharedPlan | null> {
  const safeId = sanitizeId(shareId, 'share');
  const path = `sharedPlans/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'sharedPlans', safeId));
    if (!snap.exists()) return null;
    return snap.data() as SharedPlan;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}
