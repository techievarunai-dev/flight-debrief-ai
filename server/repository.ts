import fs from 'node:fs';
import path from 'node:path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { createSeedSnapshot } from '../src/data/seedData';
import {
  AIRecommendationResult,
  AppDatabaseSnapshot,
  DebriefStatus,
  FlightDebrief,
  InstructorProfile,
  StudentProfile,
  StudentStudyProgress,
} from '../src/types';
import { getServerConfig } from './env';

export interface ServerDatabaseState {
  mode: 'supabase' | 'local-file';
  students: StudentProfile[];
  instructors: InstructorProfile[];
  debriefs: FlightDebrief[];
  studyProgress: Record<string, StudentStudyProgress>;
  aiRecommendations: Record<string, AIRecommendationResult>;
}

export class DatabaseUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseUnavailableError';
  }
}

const VALID_STATUSES: DebriefStatus[] = [
  'DRAFT',
  'PENDING_REVIEW',
  'RETURNED_FOR_CHANGES',
  'APPROVED',
];

function sortDebriefsDesc(list: FlightDebrief[]): FlightDebrief[] {
  return [...list].sort((a, b) => {
    const d = b.flightDate.localeCompare(a.flightDate);
    if (d !== 0) return d;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

function getLocalFilePath(): string {
  const custom = process.env.LOCAL_SHARED_DB_PATH?.trim();
  if (custom) return path.resolve(custom);
  return path.resolve(process.cwd(), '.data', 'shared-demo-db.json');
}

interface LocalDbFileSchema {
  students: StudentProfile[];
  instructors: InstructorProfile[];
  debriefs: FlightDebrief[];
  studyProgress: Record<string, StudentStudyProgress>;
  aiRecommendations: Record<string, AIRecommendationResult>;
}

function readOrSeedLocalFile(): LocalDbFileSchema {
  const filePath = getLocalFilePath();
  if (fs.existsSync(filePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<LocalDbFileSchema>;
      if (Array.isArray(raw.students) && Array.isArray(raw.instructors) && Array.isArray(raw.debriefs)) {
        return {
          students: raw.students,
          instructors: raw.instructors,
          debriefs: sortDebriefsDesc(raw.debriefs),
          studyProgress: raw.studyProgress ?? {},
          aiRecommendations: raw.aiRecommendations ?? {},
        };
      }
    } catch {
      // Corrupt file -> reseed cleanly below
    }
  }
  const seed = createSeedSnapshot();
  const initial: LocalDbFileSchema = {
    students: seed.students,
    instructors: seed.instructors,
    debriefs: sortDebriefsDesc(seed.debriefs),
    studyProgress: seed.studyProgress,
    aiRecommendations: {},
  };
  writeLocalFile(initial);
  return initial;
}

function writeLocalFile(data: LocalDbFileSchema): void {
  const filePath = getLocalFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function getSupabaseAdminClient(): SupabaseClient | null {
  const cfg = getServerConfig();
  if (!cfg.supabaseUrl || !cfg.supabaseServiceRoleKey) return null;
  return createClient(cfg.supabaseUrl, cfg.supabaseServiceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          return await globalThis.fetch(input, {
            ...init,
            signal: init?.signal ?? controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }
      },
    },
  });
}

// Coalesce concurrent initial seed checks so parallel requests never double-seed
let activeSeedPromise: Promise<void> | null = null;

async function ensureSupabaseSeeded(client: SupabaseClient): Promise<void> {
  if (activeSeedPromise) {
    return activeSeedPromise;
  }
  activeSeedPromise = (async () => {
    const { count, error } = await client
      .from('students')
      .select('id', { count: 'exact', head: true });

    if (error) {
      throw new DatabaseUnavailableError(
        `Supabase connection error: ${error.message}`
      );
    }

    if ((count ?? 0) > 0) return;

    const seed = createSeedSnapshot();

    const { error: schoolErr } = await client
      .from('schools')
      .upsert(
        { id: 'school-demo-1', name: 'Skyward Sample Flying Academy (Demo)', is_demo: true },
        { onConflict: 'id', ignoreDuplicates: true }
      );
    if (schoolErr) throw new DatabaseUnavailableError(schoolErr.message);

    const { error: instErr } = await client.from('instructors').upsert(
      seed.instructors.map((i) => ({
        id: i.id,
        school_id: 'school-demo-1',
        name: i.name,
        designation: i.designation,
        specialty: i.specialty,
        avatar_initials: i.avatarInitials,
        base_aerodrome: i.baseAerodrome,
        is_demo: true,
      })),
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (instErr) throw new DatabaseUnavailableError(instErr.message);

    const { error: stuErr } = await client.from('students').upsert(
      seed.students.map((s) => ({
        id: s.id,
        school_id: 'school-demo-1',
        name: s.name,
        callsign_id: s.callsignId,
        school_name: s.schoolName,
        training_stage: s.trainingStage,
        preferred_language: s.preferredLanguage,
        assigned_instructor_id: s.assignedInstructorId,
        total_logged_sorties: s.totalLoggedSorties,
        avatar_initials: s.avatarInitials,
        bio: s.bio,
        is_demo: true,
      })),
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (stuErr) throw new DatabaseUnavailableError(stuErr.message);

    const { error: debErr } = await client.from('debriefs').upsert(
      seed.debriefs.map(mapDebriefToRow),
      { onConflict: 'id', ignoreDuplicates: true }
    );
    if (debErr) throw new DatabaseUnavailableError(debErr.message);

    const { error: progErr } = await client.from('study_progress').upsert(
      Object.values(seed.studyProgress).map((p) => ({
        student_id: p.studentId,
        reviewed_topic_ids: p.reviewedTopicIds,
        saved_topic_ids: p.savedTopicIds,
        checklist: p.checklist,
      })),
      { onConflict: 'student_id', ignoreDuplicates: true }
    );
    if (progErr) throw new DatabaseUnavailableError(progErr.message);
  })();

  try {
    await activeSeedPromise;
  } finally {
    activeSeedPromise = null;
  }
}

function mapDebriefToRow(d: FlightDebrief) {
  return {
    id: d.id,
    student_id: d.studentId,
    instructor_id: d.instructorId,
    flight_date: d.flightDate,
    aircraft_type: d.aircraftType,
    exercise: d.exercise,
    language: d.language,
    status: d.status,
    main_category: d.mainCategory,
    categories_mentioned: d.categoriesMentioned,
    transcript: d.transcript,
    report: d.report,
    instructor_review: d.instructorReview ?? null,
    review_history: d.reviewHistory,
    created_at: d.createdAt,
    updated_at: d.updatedAt,
    submitted_at: d.submittedAt ?? null,
    is_demo: true,
  };
}

function mapRowToDebrief(row: Record<string, unknown>): FlightDebrief {
  return {
    id: String(row.id),
    studentId: String(row.student_id),
    instructorId: String(row.instructor_id),
    flightDate: String(row.flight_date),
    aircraftType: String(row.aircraft_type ?? ''),
    exercise: String(row.exercise),
    language: (row.language as FlightDebrief['language']) ?? 'en-IN',
    status: row.status as DebriefStatus,
    mainCategory: row.main_category as FlightDebrief['mainCategory'],
    categoriesMentioned: (row.categories_mentioned as FlightDebrief['categoriesMentioned']) ?? [],
    transcript: (row.transcript as FlightDebrief['transcript']) ?? [],
    report: row.report as FlightDebrief['report'],
    instructorReview: (row.instructor_review as FlightDebrief['instructorReview']) ?? undefined,
    reviewHistory: (row.review_history as FlightDebrief['reviewHistory']) ?? [],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    submittedAt: row.submitted_at ? String(row.submitted_at) : undefined,
  };
}

export async function getBackendHealth(): Promise<{
  mode: 'supabase' | 'local-file';
  connected: boolean;
  error?: string;
}> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return { mode: 'local-file', connected: true };
  }
  try {
    const { error } = await client.from('students').select('id').limit(1);
    if (error) {
      return { mode: 'supabase', connected: false, error: error.message };
    }
    return { mode: 'supabase', connected: true };
  } catch (err) {
    return {
      mode: 'supabase',
      connected: false,
      error: err instanceof Error ? err.message : 'Unable to reach Supabase.',
    };
  }
}

export async function loadSharedState(): Promise<ServerDatabaseState> {
  const client = getSupabaseAdminClient();
  if (!client) {
    const local = readOrSeedLocalFile();
    return { mode: 'local-file', ...local };
  }

  await ensureSupabaseSeeded(client);

  const [stuRes, instRes, debRes, progRes, aiRes] = await Promise.all([
    client.from('students').select('*').order('id'),
    client.from('instructors').select('*').order('id'),
    client.from('debriefs').select('*'),
    client.from('study_progress').select('*'),
    client.from('ai_recommendations').select('*'),
  ]);

  if (stuRes.error) throw new DatabaseUnavailableError(stuRes.error.message);
  if (instRes.error) throw new DatabaseUnavailableError(instRes.error.message);
  if (debRes.error) throw new DatabaseUnavailableError(debRes.error.message);
  if (progRes.error) throw new DatabaseUnavailableError(progRes.error.message);
  if (aiRes.error) throw new DatabaseUnavailableError(aiRes.error.message);

  const students: StudentProfile[] = (stuRes.data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    callsignId: String(r.callsign_id),
    schoolName: String(r.school_name),
    trainingStage: String(r.training_stage),
    preferredLanguage: r.preferred_language as StudentProfile['preferredLanguage'],
    assignedInstructorId: String(r.assigned_instructor_id),
    totalLoggedSorties: Number(r.total_logged_sorties ?? 0),
    avatarInitials: String(r.avatar_initials),
    bio: String(r.bio ?? ''),
  }));

  const instructors: InstructorProfile[] = (instRes.data ?? []).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    designation: String(r.designation),
    specialty: String(r.specialty),
    avatarInitials: String(r.avatar_initials),
    baseAerodrome: String(r.base_aerodrome),
  }));

  const debriefs = sortDebriefsDesc((debRes.data ?? []).map(mapRowToDebrief));

  const studyProgress: Record<string, StudentStudyProgress> = {};
  for (const row of progRes.data ?? []) {
    const sid = String(row.student_id);
    studyProgress[sid] = {
      studentId: sid,
      reviewedTopicIds: (row.reviewed_topic_ids as string[]) ?? [],
      savedTopicIds: (row.saved_topic_ids as string[]) ?? [],
      checklist: (row.checklist as StudentStudyProgress['checklist']) ?? [],
    };
  }

  const aiRecommendations: Record<string, AIRecommendationResult> = {};
  for (const row of aiRes.data ?? []) {
    aiRecommendations[String(row.student_id)] = row.payload as AIRecommendationResult;
  }

  return {
    mode: 'supabase',
    students,
    instructors,
    debriefs,
    studyProgress,
    aiRecommendations,
  };
}

export async function upsertDebriefInDB(debrief: FlightDebrief): Promise<FlightDebrief> {
  if (!debrief?.id || !debrief.studentId || !debrief.instructorId || !debrief.exercise?.trim()) {
    throw new Error('Debrief record is missing required fields (id, studentId, instructorId, exercise).');
  }
  if (!VALID_STATUSES.includes(debrief.status)) {
    throw new Error('Invalid debrief status.');
  }

  const client = getSupabaseAdminClient();
  if (!client) {
    const local = readOrSeedLocalFile();
    const studentExists = local.students.some((s) => s.id === debrief.studentId);
    const instExists = local.instructors.some((i) => i.id === debrief.instructorId);
    if (!studentExists || !instExists) {
      throw new Error('Debrief references an unknown demo student or instructor.');
    }
    const idx = local.debriefs.findIndex((d) => d.id === debrief.id);
    if (idx >= 0) local.debriefs[idx] = debrief;
    else local.debriefs.unshift(debrief);
    local.debriefs = sortDebriefsDesc(local.debriefs);
    writeLocalFile(local);
    return debrief;
  }

  await ensureSupabaseSeeded(client);
  const { error } = await client
    .from('debriefs')
    .upsert(mapDebriefToRow(debrief), { onConflict: 'id' });
  if (error) throw new DatabaseUnavailableError(error.message);
  return debrief;
}

export async function deleteDraftDebriefInDB(debriefId: string): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) {
    const local = readOrSeedLocalFile();
    const target = local.debriefs.find((d) => d.id === debriefId);
    if (!target) return;
    if (target.status !== 'DRAFT') {
      throw new Error('Only draft debriefs can be deleted in the demo workspace.');
    }
    local.debriefs = local.debriefs.filter((d) => d.id !== debriefId);
    writeLocalFile(local);
    return;
  }

  await ensureSupabaseSeeded(client);
  const { data: existing, error: fetchErr } = await client
    .from('debriefs')
    .select('status')
    .eq('id', debriefId)
    .maybeSingle();
  if (fetchErr) throw new DatabaseUnavailableError(fetchErr.message);
  if (!existing) return;
  if (existing.status !== 'DRAFT') {
    throw new Error('Only draft debriefs can be deleted in the demo workspace.');
  }
  const { error } = await client.from('debriefs').delete().eq('id', debriefId);
  if (error) throw new DatabaseUnavailableError(error.message);
}

export async function reassignStudentInstructorInDB(
  studentId: string,
  instructorId: string
): Promise<StudentProfile> {
  const client = getSupabaseAdminClient();
  if (!client) {
    const local = readOrSeedLocalFile();
    const student = local.students.find((s) => s.id === studentId);
    const instructor = local.instructors.find((i) => i.id === instructorId);
    if (!student || !instructor) {
      throw new Error('Invalid demo student or instructor ID.');
    }
    student.assignedInstructorId = instructorId;
    writeLocalFile(local);
    return student;
  }

  await ensureSupabaseSeeded(client);
  const { data: inst } = await client
    .from('instructors')
    .select('id')
    .eq('id', instructorId)
    .maybeSingle();
  if (!inst) throw new Error('Invalid demo instructor ID.');

  const { data: updated, error } = await client
    .from('students')
    .update({ assigned_instructor_id: instructorId })
    .eq('id', studentId)
    .select('*')
    .single();
  if (error || !updated) {
    throw new DatabaseUnavailableError(error?.message ?? 'Student not found');
  }
  return {
    id: String(updated.id),
    name: String(updated.name),
    callsignId: String(updated.callsign_id),
    schoolName: String(updated.school_name),
    trainingStage: String(updated.training_stage),
    preferredLanguage: updated.preferred_language as StudentProfile['preferredLanguage'],
    assignedInstructorId: String(updated.assigned_instructor_id),
    totalLoggedSorties: Number(updated.total_logged_sorties ?? 0),
    avatarInitials: String(updated.avatar_initials),
    bio: String(updated.bio ?? ''),
  };
}

export async function saveStudyProgressInDB(
  progress: StudentStudyProgress
): Promise<StudentStudyProgress> {
  const client = getSupabaseAdminClient();
  if (!client) {
    const local = readOrSeedLocalFile();
    if (!local.students.some((s) => s.id === progress.studentId)) {
      throw new Error('Unknown demo student ID.');
    }
    local.studyProgress[progress.studentId] = progress;
    writeLocalFile(local);
    return progress;
  }

  await ensureSupabaseSeeded(client);
  const { error } = await client.from('study_progress').upsert(
    {
      student_id: progress.studentId,
      reviewed_topic_ids: progress.reviewedTopicIds,
      saved_topic_ids: progress.savedTopicIds,
      checklist: progress.checklist,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'student_id' }
  );
  if (error) throw new DatabaseUnavailableError(error.message);
  return progress;
}

export async function getCachedRecommendationInDB(
  studentId: string
): Promise<AIRecommendationResult | null> {
  const client = getSupabaseAdminClient();
  if (!client) {
    const local = readOrSeedLocalFile();
    return local.aiRecommendations[studentId] ?? null;
  }

  await ensureSupabaseSeeded(client);
  const { data, error } = await client
    .from('ai_recommendations')
    .select('payload')
    .eq('student_id', studentId)
    .maybeSingle();
  if (error) throw new DatabaseUnavailableError(error.message);
  return (data?.payload as AIRecommendationResult) ?? null;
}

export async function saveCachedRecommendationInDB(
  result: AIRecommendationResult
): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) {
    const local = readOrSeedLocalFile();
    local.aiRecommendations[result.student_id] = result;
    writeLocalFile(local);
    return;
  }

  await ensureSupabaseSeeded(client);
  const { error } = await client.from('ai_recommendations').upsert(
    {
      student_id: result.student_id,
      fingerprint: result.fingerprint,
      payload: result,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'student_id' }
  );
  if (error) throw new DatabaseUnavailableError(error.message);
}

export async function resetDemoDataInServerDB(): Promise<ServerDatabaseState> {
  const seed = createSeedSnapshot();
  const client = getSupabaseAdminClient();
  if (!client) {
    const fresh: LocalDbFileSchema = {
      students: seed.students,
      instructors: seed.instructors,
      debriefs: sortDebriefsDesc(seed.debriefs),
      studyProgress: seed.studyProgress,
      aiRecommendations: {},
    };
    writeLocalFile(fresh);
    return { mode: 'local-file', ...fresh };
  }

  await client.from('ai_recommendations').delete().neq('student_id', '__never__');
  await client.from('debriefs').delete().neq('id', '__never__');
  await client.from('study_progress').delete().neq('student_id', '__never__');

  await client.from('schools').upsert(
    { id: 'school-demo-1', name: 'Skyward Sample Flying Academy (Demo)', is_demo: true },
    { onConflict: 'id' }
  );
  await client.from('instructors').upsert(
    seed.instructors.map((i) => ({
      id: i.id,
      school_id: 'school-demo-1',
      name: i.name,
      designation: i.designation,
      specialty: i.specialty,
      avatar_initials: i.avatarInitials,
      base_aerodrome: i.baseAerodrome,
      is_demo: true,
    })),
    { onConflict: 'id' }
  );
  await client.from('students').upsert(
    seed.students.map((s) => ({
      id: s.id,
      school_id: 'school-demo-1',
      name: s.name,
      callsign_id: s.callsignId,
      school_name: s.schoolName,
      training_stage: s.trainingStage,
      preferred_language: s.preferredLanguage,
      assigned_instructor_id: s.assignedInstructorId,
      total_logged_sorties: s.totalLoggedSorties,
      avatar_initials: s.avatarInitials,
      bio: s.bio,
      is_demo: true,
    })),
    { onConflict: 'id' }
  );
  await client.from('debriefs').upsert(seed.debriefs.map(mapDebriefToRow), { onConflict: 'id' });
  await client.from('study_progress').upsert(
    Object.values(seed.studyProgress).map((p) => ({
      student_id: p.studentId,
      reviewed_topic_ids: p.reviewedTopicIds,
      saved_topic_ids: p.savedTopicIds,
      checklist: p.checklist,
    })),
    { onConflict: 'student_id' }
  );

  return loadSharedState();
}

export async function clearAllDebriefsInServerDB(): Promise<ServerDatabaseState> {
  const client = getSupabaseAdminClient();
  if (!client) {
    const local = readOrSeedLocalFile();
    local.debriefs = [];
    local.aiRecommendations = {};
    writeLocalFile(local);
    return { mode: 'local-file', ...local };
  }

  await ensureSupabaseSeeded(client);
  await client.from('ai_recommendations').delete().neq('student_id', '__never__');
  const { error } = await client.from('debriefs').delete().neq('id', '__never__');
  if (error) throw new DatabaseUnavailableError(error.message);
  return loadSharedState();
}

export async function importSnapshotInServerDB(
  snapshot: AppDatabaseSnapshot
): Promise<ServerDatabaseState> {
  const client = getSupabaseAdminClient();
  if (!client) {
    const imported: LocalDbFileSchema = {
      students: snapshot.students,
      instructors: snapshot.instructors,
      debriefs: sortDebriefsDesc(snapshot.debriefs),
      studyProgress: snapshot.studyProgress ?? {},
      aiRecommendations: {},
    };
    writeLocalFile(imported);
    return { mode: 'local-file', ...imported };
  }

  await client.from('ai_recommendations').delete().neq('student_id', '__never__');
  await client.from('debriefs').delete().neq('id', '__never__');
  await client.from('study_progress').delete().neq('student_id', '__never__');

  await client.from('instructors').upsert(
    snapshot.instructors.map((i) => ({
      id: i.id,
      school_id: 'school-demo-1',
      name: i.name,
      designation: i.designation,
      specialty: i.specialty,
      avatar_initials: i.avatarInitials,
      base_aerodrome: i.baseAerodrome,
      is_demo: true,
    })),
    { onConflict: 'id' }
  );
  await client.from('students').upsert(
    snapshot.students.map((s) => ({
      id: s.id,
      school_id: 'school-demo-1',
      name: s.name,
      callsign_id: s.callsignId,
      school_name: s.schoolName,
      training_stage: s.trainingStage,
      preferred_language: s.preferredLanguage,
      assigned_instructor_id: s.assignedInstructorId,
      total_logged_sorties: s.totalLoggedSorties,
      avatar_initials: s.avatarInitials,
      bio: s.bio,
      is_demo: true,
    })),
    { onConflict: 'id' }
  );
  if (snapshot.debriefs.length > 0) {
    await client.from('debriefs').upsert(snapshot.debriefs.map(mapDebriefToRow), { onConflict: 'id' });
  }
  const progressValues = Object.values(snapshot.studyProgress ?? {});
  if (progressValues.length > 0) {
    await client.from('study_progress').upsert(
      progressValues.map((p) => ({
        student_id: p.studentId,
        reviewed_topic_ids: p.reviewedTopicIds,
        saved_topic_ids: p.savedTopicIds,
        checklist: p.checklist,
      })),
      { onConflict: 'student_id' }
    );
  }
  return loadSharedState();
}
