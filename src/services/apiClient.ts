import {
  AIRecommendationResult,
  AITestConnectionResult,
  AppDatabaseSnapshot,
  BackendHealthInfo,
  ConversationTurn,
  DebriefAIAnalysisMeta,
  FlightDebrief,
  InstructorProfile,
  StudentProfile,
  StudentStudyProgress,
  SupportedLanguage,
} from '../types';
import { setConfiguredTtsMode } from './speechService';

export interface SharedStateResponse {
  mode: 'supabase' | 'local-file';
  students: StudentProfile[];
  instructors: InstructorProfile[];
  debriefs: FlightDebrief[];
  studyProgress: Record<string, StudentStudyProgress>;
  aiRecommendations: Record<string, AIRecommendationResult>;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 7000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(path, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers ?? {}),
      },
    });
    const text = await res.text();
    const parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    if (!res.ok) {
      const msg =
        typeof parsed.error === 'string'
          ? parsed.error
          : `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return parsed as T;
  } finally {
    clearTimeout(timer);
  }
}

export const apiClient = {
  async fetchHealth(): Promise<BackendHealthInfo> {
    const info = await requestJson<BackendHealthInfo>('/api/health', { method: 'GET' }, 5000);
    if (info.tts?.mode) {
      setConfiguredTtsMode(info.tts.mode);
    }
    return info;
  },

  fetchSharedState(): Promise<SharedStateResponse> {
    return requestJson<SharedStateResponse>('/api/state', { method: 'GET' }, 7000);
  },

  resetDemoData(): Promise<SharedStateResponse> {
    return requestJson<SharedStateResponse>('/api/state', {
      method: 'POST',
      body: JSON.stringify({ action: 'reset-demo' }),
    });
  },

  clearAllDebriefs(): Promise<SharedStateResponse> {
    return requestJson<SharedStateResponse>('/api/state', {
      method: 'POST',
      body: JSON.stringify({ action: 'clear-debriefs' }),
    });
  },

  importSnapshot(snapshot: AppDatabaseSnapshot): Promise<SharedStateResponse> {
    return requestJson<SharedStateResponse>('/api/state', {
      method: 'POST',
      body: JSON.stringify({ action: 'import', snapshot }),
    });
  },

  saveDebrief(debrief: FlightDebrief): Promise<{ debrief: FlightDebrief }> {
    return requestJson<{ debrief: FlightDebrief }>('/api/debriefs', {
      method: 'POST',
      body: JSON.stringify({ debrief }),
    });
  },

  deleteDraftDebrief(id: string): Promise<{ deletedId: string }> {
    return requestJson<{ deletedId: string }>(
      `/api/debriefs?id=${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  reassignInstructor(
    studentId: string,
    instructorId: string
  ): Promise<{ student: StudentProfile }> {
    return requestJson<{ student: StudentProfile }>('/api/students', {
      method: 'PATCH',
      body: JSON.stringify({ studentId, instructorId }),
    });
  },

  saveStudyProgress(
    progress: StudentStudyProgress
  ): Promise<{ progress: StudentStudyProgress }> {
    return requestJson<{ progress: StudentStudyProgress }>('/api/study-progress', {
      method: 'PUT',
      body: JSON.stringify({ progress }),
    });
  },

  getCachedRecommendation(
    studentId: string
  ): Promise<{ recommendation: AIRecommendationResult }> {
    return requestJson<{ recommendation: AIRecommendationResult }>(
      `/api/ai-recommendations?studentId=${encodeURIComponent(studentId)}`,
      { method: 'GET' },
      10000
    );
  },

  generateRecommendation(params: {
    studentId: string;
    force?: boolean;
    focusQuestion?: string;
  }): Promise<{ recommendation: AIRecommendationResult }> {
    return requestJson<{ recommendation: AIRecommendationResult }>(
      '/api/ai-recommendations',
      {
        method: 'POST',
        body: JSON.stringify(params),
      },
      40000
    );
  },

  analyzeDebriefReflection(params: {
    studentId: string;
    flightDate?: string;
    aircraftType?: string;
    exercise?: string;
    language?: SupportedLanguage;
    transcript: ConversationTurn[];
    existingLearningGaps?: string[];
    forceRetry?: boolean;
  }): Promise<{ analysis: DebriefAIAnalysisMeta }> {
    return requestJson<{ analysis: DebriefAIAnalysisMeta }>(
      '/api/debrief-analyze',
      {
        method: 'POST',
        body: JSON.stringify(params),
      },
      38000
    );
  },

  testAiConnection(): Promise<AITestConnectionResult> {
    return requestJson<AITestConnectionResult>(
      '/api/ai-test',
      { method: 'POST' },
      18000
    );
  },
};
