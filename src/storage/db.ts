import { createSeedSnapshot } from '../data/seedData';
import {
  AppDatabaseSnapshot,
  AppSettings,
  DebriefStatus,
  FlightDebrief,
  InstructorProfile,
  StudentProfile,
  StudentStudyProgress,
} from '../types';

const DB_NAME = 'flight_debrief_ai_db';
const DB_VERSION = 1;
const FALLBACK_STORAGE_KEY = 'flight_debrief_ai_fallback_v1';

const STORES = {
  STUDENTS: 'students',
  INSTRUCTORS: 'instructors',
  DEBRIEFS: 'debriefs',
  STUDY_PROGRESS: 'studyProgress',
  META: 'meta',
} as const;

let useFallbackOnly = false;

function isIndexedDBAvailable(): boolean {
  return typeof window !== 'undefined' && 'indexedDB' in window && !useFallbackOnly;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDBAvailable()) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.STUDENTS)) {
        db.createObjectStore(STORES.STUDENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.INSTRUCTORS)) {
        db.createObjectStore(STORES.INSTRUCTORS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.DEBRIEFS)) {
        db.createObjectStore(STORES.DEBRIEFS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.STUDY_PROGRESS)) {
        db.createObjectStore(STORES.STUDY_PROGRESS, { keyPath: 'studentId' });
      }
      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

function readFallback(): AppDatabaseSnapshot | null {
  try {
    const raw = window.localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AppDatabaseSnapshot;
  } catch {
    return null;
  }
}

function writeFallback(snapshot: AppDatabaseSnapshot): void {
  try {
    window.localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors in fallback mode
  }
}

function getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

function getFromStore<T>(db: IDBDatabase, storeName: string, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

function putInStore<T>(db: IDBDatabase, storeName: string, value: T): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deleteFromStore(db: IDBDatabase, storeName: string, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function clearStore(db: IDBDatabase, storeName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function writeSnapshotToIDB(db: IDBDatabase, snapshot: AppDatabaseSnapshot): Promise<void> {
  const storeNames = [
    STORES.STUDENTS,
    STORES.INSTRUCTORS,
    STORES.DEBRIEFS,
    STORES.STUDY_PROGRESS,
    STORES.META,
  ];
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeNames, 'readwrite');
    for (const name of storeNames) {
      tx.objectStore(name).clear();
    }
    const studentStore = tx.objectStore(STORES.STUDENTS);
    for (const s of snapshot.students) studentStore.put(s);

    const instStore = tx.objectStore(STORES.INSTRUCTORS);
    for (const i of snapshot.instructors) instStore.put(i);

    const debStore = tx.objectStore(STORES.DEBRIEFS);
    for (const d of snapshot.debriefs) debStore.put(d);

    const progStore = tx.objectStore(STORES.STUDY_PROGRESS);
    for (const p of Object.values(snapshot.studyProgress)) progStore.put(p);

    const metaStore = tx.objectStore(STORES.META);
    metaStore.put({ key: 'settings', value: snapshot.settings });
    metaStore.put({ key: 'initialized', value: true });

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function sortDebriefs(debriefs: FlightDebrief[]): FlightDebrief[] {
  return [...debriefs].sort((a, b) => {
    const dateDiff = b.flightDate.localeCompare(a.flightDate);
    if (dateDiff !== 0) return dateDiff;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export async function initializeAndLoadDatabase(): Promise<AppDatabaseSnapshot> {
  try {
    const db = await openDatabase();
    const initialized = await getFromStore<{ key: string; value: boolean }>(
      db,
      STORES.META,
      'initialized'
    );

    if (!initialized?.value) {
      const seed = createSeedSnapshot();
      await writeSnapshotToIDB(db, seed);
      writeFallback(seed);
      db.close();
      return { ...seed, debriefs: sortDebriefs(seed.debriefs) };
    }

    const [students, instructors, debriefs, progressList, settingsRecord] = await Promise.all([
      getAllFromStore<StudentProfile>(db, STORES.STUDENTS),
      getAllFromStore<InstructorProfile>(db, STORES.INSTRUCTORS),
      getAllFromStore<FlightDebrief>(db, STORES.DEBRIEFS),
      getAllFromStore<StudentStudyProgress>(db, STORES.STUDY_PROGRESS),
      getFromStore<{ key: string; value: AppSettings }>(db, STORES.META, 'settings'),
    ]);
    db.close();

    const seed = createSeedSnapshot();
    const studyProgress: Record<string, StudentStudyProgress> = {};
    for (const p of progressList) {
      studyProgress[p.studentId] = p;
    }

    const snapshot: AppDatabaseSnapshot = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      students: students.length ? students : seed.students,
      instructors: instructors.length ? instructors : seed.instructors,
      debriefs: sortDebriefs(debriefs),
      studyProgress,
      settings: settingsRecord?.value ?? seed.settings,
    };

    writeFallback(snapshot);
    return snapshot;
  } catch {
    useFallbackOnly = true;
    const existing = readFallback();
    if (existing) {
      return { ...existing, debriefs: sortDebriefs(existing.debriefs) };
    }
    const seed = createSeedSnapshot();
    writeFallback(seed);
    return { ...seed, debriefs: sortDebriefs(seed.debriefs) };
  }
}

export async function persistDebrief(debrief: FlightDebrief): Promise<void> {
  if (!useFallbackOnly) {
    try {
      const db = await openDatabase();
      await putInStore(db, STORES.DEBRIEFS, debrief);
      db.close();
    } catch {
      useFallbackOnly = true;
    }
  }
  const snap = readFallback() ?? createSeedSnapshot();
  const idx = snap.debriefs.findIndex((d) => d.id === debrief.id);
  if (idx >= 0) {
    snap.debriefs[idx] = debrief;
  } else {
    snap.debriefs.unshift(debrief);
  }
  writeFallback(snap);
}

export async function removeDebrief(debriefId: string): Promise<void> {
  if (!useFallbackOnly) {
    try {
      const db = await openDatabase();
      await deleteFromStore(db, STORES.DEBRIEFS, debriefId);
      db.close();
    } catch {
      useFallbackOnly = true;
    }
  }
  const snap = readFallback();
  if (snap) {
    snap.debriefs = snap.debriefs.filter((d) => d.id !== debriefId);
    writeFallback(snap);
  }
}

export async function persistStudent(student: StudentProfile): Promise<void> {
  if (!useFallbackOnly) {
    try {
      const db = await openDatabase();
      await putInStore(db, STORES.STUDENTS, student);
      db.close();
    } catch {
      useFallbackOnly = true;
    }
  }
  const snap = readFallback();
  if (snap) {
    const idx = snap.students.findIndex((s) => s.id === student.id);
    if (idx >= 0) snap.students[idx] = student;
    else snap.students.push(student);
    writeFallback(snap);
  }
}

export async function persistStudyProgress(progress: StudentStudyProgress): Promise<void> {
  if (!useFallbackOnly) {
    try {
      const db = await openDatabase();
      await putInStore(db, STORES.STUDY_PROGRESS, progress);
      db.close();
    } catch {
      useFallbackOnly = true;
    }
  }
  const snap = readFallback();
  if (snap) {
    snap.studyProgress[progress.studentId] = progress;
    writeFallback(snap);
  }
}

export async function persistSettings(settings: AppSettings): Promise<void> {
  if (!useFallbackOnly) {
    try {
      const db = await openDatabase();
      await putInStore(db, STORES.META, { key: 'settings', value: settings });
      db.close();
    } catch {
      useFallbackOnly = true;
    }
  }
  const snap = readFallback();
  if (snap) {
    snap.settings = settings;
    writeFallback(snap);
  }
}

export async function clearAllDebriefsInDB(): Promise<void> {
  if (!useFallbackOnly) {
    try {
      const db = await openDatabase();
      await clearStore(db, STORES.DEBRIEFS);
      db.close();
    } catch {
      useFallbackOnly = true;
    }
  }
  const snap = readFallback();
  if (snap) {
    snap.debriefs = [];
    writeFallback(snap);
  }
}

export async function resetDemoDataInDB(): Promise<AppDatabaseSnapshot> {
  const seed = createSeedSnapshot();
  if (!useFallbackOnly) {
    try {
      const db = await openDatabase();
      await writeSnapshotToIDB(db, seed);
      db.close();
    } catch {
      useFallbackOnly = true;
    }
  }
  writeFallback(seed);
  return { ...seed, debriefs: sortDebriefs(seed.debriefs) };
}

const VALID_STATUSES: DebriefStatus[] = [
  'DRAFT',
  'PENDING_REVIEW',
  'RETURNED_FOR_CHANGES',
  'APPROVED',
];

export function validateImportedSnapshot(raw: unknown): {
  ok: true;
  snapshot: AppDatabaseSnapshot;
} | {
  ok: false;
  error: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'JSON root must be an object.' };
  }

  const obj = raw as Partial<AppDatabaseSnapshot>;

  if (!Array.isArray(obj.students) || obj.students.length === 0) {
    return { ok: false, error: 'Import file must include a non-empty "students" array.' };
  }
  if (!Array.isArray(obj.instructors) || obj.instructors.length === 0) {
    return { ok: false, error: 'Import file must include a non-empty "instructors" array.' };
  }
  if (!Array.isArray(obj.debriefs)) {
    return { ok: false, error: 'Import file must include a "debriefs" array.' };
  }
  if (!obj.settings || typeof obj.settings !== 'object') {
    return { ok: false, error: 'Import file is missing "settings" metadata.' };
  }

  for (const s of obj.students) {
    if (!s.id || !s.name) {
      return { ok: false, error: 'Each student entry must contain valid "id" and "name" fields.' };
    }
  }
  for (const inst of obj.instructors) {
    if (!inst.id || !inst.name) {
      return { ok: false, error: 'Each instructor entry must contain valid "id" and "name" fields.' };
    }
  }
  for (const deb of obj.debriefs) {
    if (!deb.id || !deb.studentId || !deb.exercise || !VALID_STATUSES.includes(deb.status)) {
      return {
        ok: false,
        error: `Invalid debrief record (${deb?.id ?? 'unknown id'}). Verify status and required fields.`,
      };
    }
  }

  const snapshot: AppDatabaseSnapshot = {
    schemaVersion: typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    students: obj.students,
    instructors: obj.instructors,
    debriefs: sortDebriefs(obj.debriefs),
    studyProgress:
      obj.studyProgress && typeof obj.studyProgress === 'object' ? obj.studyProgress : {},
    settings: obj.settings,
  };

  return { ok: true, snapshot };
}

export async function importSnapshotToDB(snapshot: AppDatabaseSnapshot): Promise<AppDatabaseSnapshot> {
  if (!useFallbackOnly) {
    try {
      const db = await openDatabase();
      await writeSnapshotToIDB(db, snapshot);
      db.close();
    } catch {
      useFallbackOnly = true;
    }
  }
  writeFallback(snapshot);
  return { ...snapshot, debriefs: sortDebriefs(snapshot.debriefs) };
}
