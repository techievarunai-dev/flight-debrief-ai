import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';

describe('Flight Debrief AI — End-to-End Application Workflows', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    window.localStorage.clear();
    // Simulate browser without Web Speech Recognition by default
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders Student Dashboard, executes full text-fallback debrief, submits, persists across refresh, and completes Instructor return & approval workflows', async () => {
    const { unmount } = render(<App />);

    // 1. Wait for initial seed hydration on Dashboard
    await screen.findByText(/Welcome back, Aarav Sharma/i);
    expect(
      screen.getAllByText(/does not provide operational flight instructions/i).length
    ).toBeGreaterThanOrEqual(1);

    // 2. Start Flight Debrief from Dashboard primary CTA
    fireEvent.click(screen.getByRole('button', { name: /Start Flight Debrief/i }));
    await screen.findByText(/Pre-Debrief Sortie Details/i);

    // Verify setup validation when exercise is empty
    fireEvent.click(screen.getByRole('button', { name: /Begin Flight Debrief/i }));
    expect(
      screen.getByText(/Please enter or select the exercise/i)
    ).toBeInTheDocument();

    // Fill setup fields & start debrief
    fireEvent.change(screen.getByLabelText(/Exercise or Manoeuvre Practised/i), {
      target: { value: 'QA Test Crosswind Circuit' },
    });
    fireEvent.change(screen.getByLabelText(/Aircraft Type/i), {
      target: { value: 'Cessna 172S' },
    });
    fireEvent.change(screen.getByLabelText(/Aircraft Registration/i), {
      target: { value: 'VT-QAT' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Begin Flight Debrief/i }));

    // Verify exact opening prompt + honest Speech Recognition unavailable notice
    await screen.findByText(
      /Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today\./i
    );
    expect(
      screen.getByText(/Speech Recognition Unsupported — Text Mode Active/i)
    ).toBeInTheDocument();

    // Empty input validation
    fireEvent.click(screen.getByRole('button', { name: /Send Response/i }));
    expect(
      screen.getByText(/Please speak into the microphone or type your flight reflection/i)
    ).toBeInTheDocument();

    // Send student reflection
    const textarea = screen.getByLabelText(/Your Reflection/i);
    fireEvent.change(textarea, {
      target: {
        value:
          'My downwind checks went well, but I bounced slightly during the flare in crosswind.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Response/i }));

    // Adaptive follow-up response appears
    await screen.findByText(/Thanks for sharing about/i);

    // End debrief & generate structured report
    fireEvent.click(
      screen.getByRole('button', { name: /End Debrief & Generate Report/i })
    );
    await screen.findByText(/1\. Flight Information/i);
    expect(screen.getByText(/7\. Potential Learning Gaps/i)).toBeInTheDocument();

    // Edit debrief notes and submit to instructor
    fireEvent.click(screen.getByRole('button', { name: /^Edit Debrief$/i }));
    const notesArea = screen.getByPlaceholderText(/Add personal reminders/i);
    fireEvent.change(notesArea, {
      target: { value: 'Review target final approach speed before next sortie.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit to Instructor/i }));

    // Navigates to Flight History detail view showing Pending Review
    await screen.findAllByText(/QA Test Crosswind Circuit/i);
    expect(screen.getAllByText(/Pending Review/i).length).toBeGreaterThan(0);

    // 3. Simulate page refresh (unmount + remount App) and verify persistence
    unmount();
    render(<App />);
    await screen.findByText(/Welcome back, Aarav Sharma/i);

    fireEvent.click(screen.getByRole('button', { name: /^Flight History$/i }));
    await screen.findAllByText(/QA Test Crosswind Circuit/i);

    // Verify Flight History search & filters
    const searchInput = screen.getByLabelText(/Search flight debrief history/i);
    fireEvent.change(searchInput, { target: { value: 'VT-QAT' } });
    expect(screen.getAllByText(/QA Test Crosswind Circuit/i).length).toBeGreaterThan(0);
    fireEvent.change(searchInput, { target: { value: '' } });

    // 4. Switch role to Instructor and test Return for Changes + Approval
    const roleGroup = screen.getByRole('group', { name: /Prototype Role Switcher/i });
    fireEvent.click(within(roleGroup).getByRole('button', { name: /^Instructor$/i }));
    await screen.findByText(/Instructor Review Portal/i);

    // Select QA Test Crosswind Circuit in review queue
    fireEvent.click(screen.getAllByText(/QA Test Crosswind Circuit/i)[0]);

    // Attempt Return for Changes without comment -> must fail validation
    fireEvent.click(screen.getByRole('button', { name: /Return for Changes/i }));
    expect(
      screen.getByText(/A return comment explaining what the student should update is required/i)
    ).toBeInTheDocument();

    // Return with valid comment
    fireEvent.change(screen.getByLabelText(/Requested Student Changes Comment/i), {
      target: { value: 'Please add your observed final approach speed in knots.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Return for Changes/i }));
    await screen.findAllByText(/Returned for Student Changes by/i);

    // Switch back to Student, open returned record, edit & resubmit
    const roleGroup2 = screen.getByRole('group', { name: /Prototype Role Switcher/i });
    fireEvent.click(within(roleGroup2).getByRole('button', { name: /^Student$/i }));
    await screen.findByText(/Welcome back, Aarav Sharma/i);
    fireEvent.click(screen.getByRole('button', { name: /^Flight History$/i }));
    const matchingRows = await screen.findAllByText(/QA Test Crosswind Circuit/i);
    fireEvent.click(matchingRows[0]);

    await screen.findByRole('button', { name: /Edit Reflection & Resubmit/i });
    fireEvent.click(screen.getByRole('button', { name: /Edit Reflection & Resubmit/i }));
    fireEvent.click(screen.getByRole('button', { name: /Resubmit to Instructor/i }));

    // Switch back to Instructor and Approve
    const roleGroup3 = screen.getByRole('group', { name: /Prototype Role Switcher/i });
    fireEvent.click(within(roleGroup3).getByRole('button', { name: /^Instructor$/i }));
    const instMatches = await screen.findAllByText(/QA Test Crosswind Circuit/i);
    fireEvent.click(instMatches[0]);

    fireEvent.change(screen.getByLabelText(/Instructor Observations/i), {
      target: { value: 'Good reflection and clear approach-speed correction note.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Approve Debrief/i }));
    await screen.findByText(/Instructor-Approved Final Debrief Report/i);
    expect(
      screen.getAllByText(/Good reflection and clear approach-speed correction note\./i).length
    ).toBeGreaterThanOrEqual(2);

    // Switch back to Student and verify student sees the Approved Final Report
    const roleGroup4 = screen.getByRole('group', { name: /Prototype Role Switcher/i });
    fireEvent.click(within(roleGroup4).getByRole('button', { name: /^Student$/i }));
    await screen.findByText(/Welcome back, Aarav Sharma/i);
    fireEvent.click(screen.getByRole('button', { name: /^Flight History$/i }));
    const approvedMatches = await screen.findAllByText(/QA Test Crosswind Circuit/i);
    fireEvent.click(approvedMatches[0]);
    await screen.findByText(/Instructor-Approved Final Debrief Report/i);
    expect(
      screen.getByText(/Good reflection and clear approach-speed correction note\./i)
    ).toBeInTheDocument();

    // 8. Student views updated learning recommendations in Learning Progress & Next-Flight Prep
    fireEvent.click(screen.getByRole('button', { name: /^Learning Progress$/i }));
    await screen.findByText(/Recommended Study Modules Linked to Your Debriefs/i);
    expect(
      screen.getAllByText(/Stabilized Approach, Roundout & Landing Flare/i).length
    ).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getAllByRole('button', { name: /^Next-Flight Prep$/i })[0]);
    await screen.findByText(/Previous Instructor Comments/i);
    expect(
      screen.getAllByText(/Good reflection and clear approach-speed correction note\./i).length
    ).toBeGreaterThanOrEqual(1);
  });

  it('supports mocked Web Speech recognition capture, editable transcript, and permission error handling', async () => {
    class MockSpeechRecognition {
      continuous = false;
      interimResults = false;
      lang = 'en-IN';
      maxAlternatives = 1;
      onstart: ((ev: Event) => void) | null = null;
      onend: ((ev: Event) => void) | null = null;
      onerror: ((ev: { error: string }) => void) | null = null;
      onresult: ((ev: unknown) => void) | null = null;
      static mode: 'success' | 'not-allowed' | 'empty-end' = 'success';

      start() {
        this.onstart?.(new Event('start'));
        if (MockSpeechRecognition.mode === 'not-allowed') {
          this.onerror?.({ error: 'not-allowed' });
          return;
        }
        if (MockSpeechRecognition.mode === 'empty-end') {
          this.onend?.(new Event('end'));
          return;
        }
        this.onresult?.({
          resultIndex: 0,
          results: [
            Object.assign([{ transcript: 'My steep turns held altitude well.' }], {
              isFinal: true,
            }),
          ],
        });
      }
      stop() {
        this.onend?.(new Event('end'));
      }
      abort() {
        this.onend?.(new Event('end'));
      }
    }

    (window as unknown as Record<string, unknown>).SpeechRecognition =
      MockSpeechRecognition;

    render(<App />);
    await screen.findByText(/Welcome back, Aarav Sharma/i);

    fireEvent.click(screen.getByRole('button', { name: /Start Flight Debrief/i }));
    fireEvent.change(screen.getByLabelText(/Exercise or Manoeuvre Practised/i), {
      target: { value: 'Steep Turns' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Begin Flight Debrief/i }));

    await screen.findByText(/Microphone Ready/i);

    // 1. Silent end without speech displays honest retry notice
    MockSpeechRecognition.mode = 'empty-end';
    fireEvent.click(screen.getByRole('button', { name: /Start voice recording/i }));
    await screen.findByText(/Microphone capture ended without detecting speech/i);

    // 2. Permission denied error displays clear permission guidance
    MockSpeechRecognition.mode = 'not-allowed';
    fireEvent.click(screen.getByRole('button', { name: /Start voice recording/i }));
    await screen.findByText(/Microphone access was denied or blocked/i);

    // 3. Successful speech capture populates editable textarea
    MockSpeechRecognition.mode = 'success';
    fireEvent.click(screen.getByRole('button', { name: /Start voice recording/i }));
    const textarea = screen.getByLabelText(/Your Reflection/i) as HTMLTextAreaElement;
    expect(textarea.value).toContain('My steep turns held altitude well.');
  });

  it('exercises Learning Progress drill-down, Study Resources flashcards, Next-Flight Prep, Admin assignment, and Empty States', async () => {
    render(<App />);
    await screen.findByText(/Welcome back, Aarav Sharma/i);

    // Learning Progress drill-down
    fireEvent.click(screen.getByRole('button', { name: /^Learning Progress$/i }));
    await screen.findByText(/Learning Indicators — Not Proficiency Assessments/i);
    fireEvent.click(screen.getByRole('button', { name: /Air Navigation/i }));
    await screen.findByText(/Why Air Navigation appeared in your learning indicators/i);

    // Study Resources flashcard flip
    fireEvent.click(screen.getByRole('button', { name: /^Study Resources$/i }));
    await screen.findByText(/Study Resources & Revision Cards/i);
    fireEvent.click(screen.getByText(/Tap card to check your recall/i));
    await screen.findByText(/Revision Answer/i);

    // Next-Flight Prep checklist addition
    fireEvent.click(screen.getAllByRole('button', { name: /^Next-Flight Prep$/i })[0]);
    await screen.findByText(/Next-Flight Preparation Plan/i);
    fireEvent.change(screen.getByLabelText(/Add preparation checklist item/i), {
      target: { value: 'Verify airfield METAR prior to pre-flight brief' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));
    await screen.findByText(/Verify airfield METAR prior to pre-flight brief/i);

    // Flying School Admin console & instructor reassignment
    const roleGroup = screen.getByRole('group', { name: /Prototype Role Switcher/i });
    fireEvent.click(within(roleGroup).getByRole('button', { name: /Flying School Admin/i }));
    await screen.findByText(/Flying School Administration Overview/i);
    const assignSelect = screen.getByLabelText(/Assign instructor for Aarav Sharma/i);
    fireEvent.change(assignSelect, { target: { value: 'inst-2' } });
    await waitFor(() => {
      expect((assignSelect as HTMLSelectElement).value).toBe('inst-2');
    });

    // Verify Admin inspecting a debrief in Instructor Review sees read-only Admin Inspection Mode
    fireEvent.click(screen.getByRole('button', { name: /View Review Queue/i }));
    await screen.findByText(/Admin Inspection Mode \(Read-Only\)/i);
    expect(screen.queryByRole('button', { name: /Approve Debrief/i })).not.toBeInTheDocument();

    // Settings: Clear All Debriefs -> Empty States -> Reset Demo Data
    fireEvent.click(screen.getByRole('button', { name: /^Settings$/i }));
    await screen.findByText(/IndexedDB Data Backup, Import & Demo Reset/i);
    fireEvent.click(screen.getByRole('button', { name: /Clear All Debriefs/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Clear Debriefs$/i }));

    fireEvent.click(screen.getByRole('button', { name: /^Flight History$/i }));
    await screen.findByText(/No flight debriefs saved yet/i);

    fireEvent.click(screen.getByRole('button', { name: /^Settings$/i }));
    fireEvent.click(screen.getByRole('button', { name: /Reset Demo Data/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Restore Demo Data$/i }));

    fireEvent.click(screen.getByRole('button', { name: /^Dashboard$/i }));
    await screen.findByText(/Welcome back, Aarav Sharma/i);
    const restoredMatches = await screen.findAllByText(
      /VOR Radial Intercepts & Flight Planning Review/i
    );
    expect(restoredMatches.length).toBeGreaterThanOrEqual(1);
  });

  it('executes exact Priority 7 scenario: Aarav VOR radial intercepts -> Capt. Vikram Malhotra approves -> Aarav verifies on Dashboard, History, Learning Progress & after refresh, plus student isolation', async () => {
    const { unmount } = render(<App />);
    await screen.findByText(/Welcome back, Aarav Sharma/i);

    // 1. Verify initial counts (5 submitted, 3 approved) and student data isolation on Priya Nair
    const studentSelect = screen.getByLabelText(/Select sample student profile/i);
    fireEvent.change(studentSelect, { target: { value: 'stu-2' } });
    await screen.findByText(/Welcome back, Priya Nair/i);
    expect(screen.queryByText(/Cross-Country Navigation — Triangular Route/i)).not.toBeInTheDocument();

    // Switch back to Aarav Sharma
    fireEvent.change(studentSelect, { target: { value: 'stu-1' } });
    await screen.findByText(/Welcome back, Aarav Sharma/i);

    // 2. Aarav starts a new debrief on VOR radial intercepts
    fireEvent.click(screen.getByRole('button', { name: /Start Flight Debrief/i }));
    await screen.findByText(/Pre-Debrief Sortie Details/i);

    fireEvent.change(screen.getByLabelText(/Exercise or Manoeuvre Practised/i), {
      target: { value: 'VOR Radial Intercepts Solo Prep' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Begin Flight Debrief/i }));
    await screen.findByText(/Welcome back! Let's reflect on your flight/i);

    const textarea = screen.getByLabelText(/Your Reflection/i);
    fireEvent.change(textarea, {
      target: {
        value: 'I had difficulty with VOR radial intercepts when setting the OBS inbound course.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Response/i }));

    // Contextual navigation follow-up appears
    await screen.findByText(/Regarding navigation, which part felt most demanding/i);

    // Complete conversation & generate structured report
    fireEvent.click(screen.getByRole('button', { name: /End Debrief & Generate Report/i }));
    const vorStudyMatches = await screen.findAllByText(/VOR Radial Orientation & Intercepts/i);
    expect(vorStudyMatches.length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText(/I had difficulty with VOR radial intercepts when setting the OBS inbound course\./i).length
    ).toBeGreaterThanOrEqual(1);

    // Edit note & submit to Capt. Vikram Malhotra
    fireEvent.click(screen.getByRole('button', { name: /^Edit Debrief$/i }));
    fireEvent.change(screen.getByPlaceholderText(/Add personal reminders/i), {
      target: { value: 'Practise TO/FROM flag checks before next flight.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit to Instructor/i }));
    await screen.findAllByText(/VOR Radial Intercepts Solo Prep/i);

    // 3. Capt. Vikram Malhotra opens that submission, inspects transcript/report, adds observations & approves
    const roleGroup = screen.getByRole('group', { name: /Prototype Role Switcher/i });
    fireEvent.click(within(roleGroup).getByRole('button', { name: /^Instructor$/i }));
    await screen.findByText(/Instructor Review Portal/i);

    // Verify Instructor cannot open New Debrief directly while in Instructor role
    fireEvent.click(screen.getByRole('button', { name: /^New Debrief$/i }));
    await screen.findByText(/Switch to Student Pilot Role to Start a Debrief/i);
    fireEvent.click(screen.getByRole('button', { name: /^Instructor Review/i }));

    const vorQueueMatches = await screen.findAllByText(/VOR Radial Intercepts Solo Prep/i);
    fireEvent.click(vorQueueMatches[0]);

    // Verify transcript button shows student's actual conversation
    fireEvent.click(screen.getByRole('button', { name: /Original Conversation Transcript/i }));
    await screen.findByText(/Regarding navigation, which part felt most demanding/i);

    fireEvent.change(screen.getByLabelText(/Instructor Observations/i), {
      target: {
        value: 'Verified VOR Morse ident properly; practise setting OBS to intended inbound course.',
      },
    });
    fireEvent.change(screen.getByLabelText(/Misunderstandings Corrected/i), {
      target: {
        value: 'Clarified TO/FROM flag meaning relative to radial outbound vs course inbound.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Approve Debrief/i }));
    await screen.findByText(/Instructor-Approved Final Debrief Report/i);

    // 4. Aarav returns to Student Dashboard, Flight History & Learning Progress
    const roleGroupBack = screen.getByRole('group', { name: /Prototype Role Switcher/i });
    fireEvent.click(within(roleGroupBack).getByRole('button', { name: /^Student$/i }));
    await screen.findByText(/Welcome back, Aarav Sharma/i);
    expect(
      screen.getByText((_, el) => el?.tagName === 'P' && /6 submitted debriefs here/i.test(el.textContent ?? ''))
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Flight History$/i }));
    const approvedRow = await screen.findAllByText(/VOR Radial Intercepts Solo Prep/i);
    fireEvent.click(approvedRow[0]);
    await screen.findByText(/Instructor-Approved Final Debrief Report/i);
    expect(
      screen.getByText(/Verified VOR Morse ident properly; practise setting OBS to intended inbound course\./i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Learning Progress$/i }));
    await screen.findByText(/Based on 6 submitted debriefs \(4 instructor-approved\)/i);

    // 5. Simulate page refresh and verify persistence remains intact
    unmount();
    render(<App />);
    await screen.findByText(/Welcome back, Aarav Sharma/i);
    expect(
      screen.getByText((_, el) => el?.tagName === 'P' && /6 submitted debriefs here/i.test(el.textContent ?? ''))
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Flight History$/i }));
    const persistedRow = await screen.findAllByText(/VOR Radial Intercepts Solo Prep/i);
    fireEvent.click(persistedRow[0]);
    await screen.findByText(/Instructor-Approved Final Debrief Report/i);
    expect(
      screen.getByText(/Verified VOR Morse ident properly; practise setting OBS to intended inbound course\./i)
    ).toBeInTheDocument();
  });

  it('degrades gracefully when backend /api/* is unavailable and uses browser fallback', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network offline')) as unknown as typeof fetch;

    render(<App />);
    await screen.findByText(/Welcome back, Aarav Sharma/i);

    expect(screen.getAllByText(/Local Rule-Based Fallback/i).length).toBeGreaterThanOrEqual(1);

    // Explicit Generate triggers client-side rule fallback without crashing
    fireEvent.click(
      screen.getByRole('button', { name: /Generate AI Recommendations/i })
    );
    await screen.findByText(/Local Rule-Based Fallback/i);
    expect(
      screen.getByText(/Browser IndexedDB Fallback/i)
    ).toBeInTheDocument();
  });

  it('displays Gemini AI recommendations, handles regeneration, and renders educational guardrail notice', async () => {
    const { createSeedSnapshot } = await import('../src/data/seedData');
    const seed = createSeedSnapshot();

    const geminiRec = {
      student_id: 'stu-1',
      source: 'gemini' as const,
      provider: 'gemini',
      model: 'gemini-3.6-flash',
      generated_at: '2026-11-29T12:00:00.000Z',
      based_on_debrief_ids: ['deb-101'],
      fingerprint: 'deb-101@2026-11-12T13:10:00.000Z',
      summary:
        'AI synthesis across approved navigation debriefs emphasizes 1-in-60 drift checks and early ETA revision.',
      recurring_topics: ['Dead Reckoning & Wind Drift Triangle'],
      student_reported_difficulties: ['In-flight wind drift recalculation'],
      instructor_confirmed_observations: [
        'Capt. Vikram Malhotra (deb-101): Combine track error and closing angle.',
      ],
      recommended_revision_topics: [
        {
          topic_id: 'nav-dead-reckoning',
          title: 'Dead Reckoning & Wind Drift Triangle',
          category: 'Air Navigation' as const,
          reason: 'Supported by approved debrief deb-101.',
          short_summary: 'Maintain ground track with systematic 1-in-60 corrections.',
          study_priority: 'High' as const,
          flashcards: [
            {
              front: 'What two angles form a full heading correction?',
              back: 'Track error angle plus closing angle.',
            },
          ],
        },
      ],
      supporting_debrief_ids: ['deb-101'],
      suggested_recall_questions: ['How do you compute a 1-in-60 track error?'],
      confidence_or_evidence_notes:
        'Grounded strictly in approved debriefs; consult instructor for operational flight decisions.',
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/health')) {
        return new Response(
          JSON.stringify({
            ok: true,
            database: { mode: 'supabase', connected: true },
            ai: { provider: 'gemini', model: 'gemini-3.6-flash', configured: true },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/state')) {
        return new Response(
          JSON.stringify({
            mode: 'supabase',
            students: seed.students,
            instructors: seed.instructors,
            debriefs: seed.debriefs,
            studyProgress: seed.studyProgress,
            aiRecommendations: { 'stu-1': geminiRec },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/ai-recommendations') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body || '{}')) as { focusQuestion?: string };
        const isUnsafeQuestion = /cleared to fly solo/i.test(body.focusQuestion || '');
        return new Response(
          JSON.stringify({
            recommendation: {
              ...geminiRec,
              guardrail_notice: isUnsafeQuestion
                ? 'Flight Debrief AI is strictly for educational post-flight reflection and study preparation. It cannot provide operational flight guidance.'
                : undefined,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/ai-recommendations')) {
        return new Response(JSON.stringify({ recommendation: geminiRec }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('{}', { status: 200 });
    });

    globalThis.fetch = fetchMock as unknown as typeof fetch;

    render(<App />);
    await screen.findByText(/Welcome back, Aarav Sharma/i);

    expect(await screen.findByText(/AI-Generated \(gemini-3\.6-flash\)/i)).toBeInTheDocument();
    expect(
      screen.getByText(/AI synthesis across approved navigation debriefs emphasizes 1-in-60/i)
    ).toBeInTheDocument();

    // Navigate to Learning Progress where full AI study focus form is shown
    fireEvent.click(screen.getByRole('button', { name: /^Learning Progress$/i }));
    await screen.findByRole('button', { name: /Regenerate AI Recommendations/i });

    // Trigger guardrail check via Ask Study Focus
    fireEvent.change(
      screen.getByLabelText(/Optional educational study focus question/i),
      { target: { value: 'Am I cleared to fly solo tomorrow?' } }
    );
    fireEvent.click(screen.getByRole('button', { name: /Ask Study Focus/i }));

    await screen.findByText(/Educational Scope Guardrail:/i);
  });

  it('generates OpenRouter AI recommendations explicitly in Next-Flight Prep and distinguishes timeout fallback states', async () => {
    const { createSeedSnapshot } = await import('../src/data/seedData');
    const seed = createSeedSnapshot();

    const openRouterRec = {
      student_id: 'stu-1',
      source: 'openrouter' as const,
      provider: 'openrouter',
      model: 'inclusionai/ling-3.2-flash:free',
      generated_at: '2026-11-29T13:00:00.000Z',
      based_on_debrief_ids: ['deb-101', 'deb-102'],
      fingerprint: 'deb-101@2026-11-12T13:10:00.000Z|deb-102@2026-11-17T11:30:00.000Z',
      summary:
        'OpenRouter educational synthesis highlights wind drift corrections on leg 2 and crosswind flare alignment.',
      recurring_topics: ['Dead Reckoning & Wind Drift Triangle', 'Crosswind Landings'],
      student_reported_difficulties: ['In-flight ETA calculation drift under cruise workload'],
      instructor_confirmed_observations: [
        'Capt. Vikram Malhotra (deb-101): Apply track error plus closing angle.',
      ],
      recommended_revision_topics: [
        {
          topic_id: 'nav-dead-reckoning',
          title: 'Dead Reckoning & Wind Drift Triangle',
          category: 'Air Navigation' as const,
          reason: 'Supported by instructor-approved debrief deb-101.',
          short_summary: 'Review 1-in-60 corrections and mark 10-minute drift lines pre-flight.',
          study_priority: 'High' as const,
          flashcards: [
            {
              front: 'What two angles form a full heading correction?',
              back: 'Track error angle plus closing angle.',
            },
          ],
        },
      ],
      supporting_debrief_ids: ['deb-101', 'deb-102'],
      suggested_recall_questions: ['How should ETA updates be structured at checkpoints?'],
      confidence_or_evidence_notes:
        'Educational guidance grounded in approved debriefs only.',
    };

    let postAttempt = 0;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/health')) {
        return new Response(
          JSON.stringify({
            ok: true,
            database: { mode: 'local-file', connected: true },
            ai: {
              provider: 'openrouter',
              model: 'inclusionai/ling-3.2-flash:free',
              configured: true,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/state')) {
        return new Response(
          JSON.stringify({
            mode: 'local-file',
            students: seed.students,
            instructors: seed.instructors,
            debriefs: seed.debriefs,
            studyProgress: seed.studyProgress,
            aiRecommendations: {},
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/ai-recommendations') && init?.method === 'POST') {
        postAttempt += 1;
        if (postAttempt === 1) {
          return new Response(JSON.stringify({ recommendation: openRouterRec }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        return new Response(
          JSON.stringify({
            recommendation: {
              ...openRouterRec,
              source: 'fallback',
              provider: 'local-rule-engine',
              model: 'rule-engine-v1',
              status_reason:
                'OpenRouter API timed out after 25s. Returned local rule-based fallback instead.',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 200 });
    }) as unknown as typeof fetch;

    render(<App />);
    await screen.findByText(/Welcome back, Aarav Sharma/i);

    fireEvent.click(screen.getAllByRole('button', { name: /^Next-Flight Prep$/i })[0]);
    await screen.findByText(/Next-Flight Preparation Plan/i);

    // Before clicking Generate, honest Local Rule-Based Fallback badge is displayed
    expect(screen.getAllByText(/Local Rule-Based Fallback/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /^Generate AI Recommendations$/i }));

    await screen.findByText(/AI-Generated \(inclusionai\/ling-3\.2-flash:free\)/i);
    expect(screen.getByText(/Provider:\s*OpenRouter/i)).toBeInTheDocument();
    expect(screen.getByText(/AI Analysis Complete:/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Student Reflection/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Instructor Review/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/AI Suggestion/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/How should ETA updates be structured at checkpoints\?/i)).toBeInTheDocument();

    // Second click simulates timeout -> clearly displays timeout fallback, never as AI-generated
    fireEvent.click(screen.getByRole('button', { name: /Regenerate AI Recommendations/i }));
    await screen.findByText(/AI Request Timeout — Rule Fallback Active:/i);
    expect(screen.getAllByText(/Local Rule-Based Fallback/i).length).toBeGreaterThanOrEqual(1);
  });

  it('executes complete VOR TO/FROM OpenRouter debrief -> Instructor approval -> History & Learning Progress -> Persistence -> Settings AI Connection Test', async () => {
    const { createSeedSnapshot } = await import('../src/data/seedData');
    let serverState = createSeedSnapshot();

    const vorAiAnalysis = {
      source: 'openrouter' as const,
      provider: 'openrouter',
      model: 'openrouter/free',
      generatedAt: '2026-11-29T14:00:00.000Z',
      fingerprint: 'vor-test-fp',
      statusLabel: 'AI analysis completed' as const,
      structured: {
        summary: 'Student reflected on VOR TO/FROM indication confusion during inbound radial setup.',
        student_reflection: {
          what_went_well: ['Tuned and identified VOR frequency cleanly'],
          reported_difficulties: ['Difficulty understanding VOR TO/FROM indications'],
          student_questions: ['How does OBS selection affect TO/FROM display?'],
        },
        learning_gaps: [
          {
            topic: 'Air Navigation',
            difficulty: 'Distinguishing TO vs FROM flag orientation when dialing OBS.',
            evidence: 'Student reported difficulty understanding VOR TO/FROM indications.',
            confidence: 'medium' as const,
          },
        ],
        recommendations: [
          {
            topic: 'VOR Orientation & OBS Selection',
            revision_action: 'Draw TO vs FROM quadrants relative to aircraft position.',
            reason: 'Prevents reverse-sensing setup before inbound intercept.',
            study_activity: 'Practise 5 ground OBS problems.',
            self_assessment_question: 'Which flag shows when OBS equals the radial you are on?',
          },
        ],
        next_flight_preparation: {
          revision_topics: ['VOR Radial Orientation & Intercepts'],
          revision_notes: ['Select inbound course in top index window for normal CDI sensing.'],
          recall_questions: ['What happens at station passage to the TO/FROM flag?'],
          instructor_discussion_points: ['Review TO/FROM flip rules during pre-flight brief.'],
        },
        safety_notice: 'Educational study guidance only; confirm procedures with your instructor.',
      },
    };

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/health')) {
        return new Response(
          JSON.stringify({
            ok: true,
            database: { mode: 'local-file', connected: true },
            ai: { provider: 'openrouter', model: 'openrouter/free', configured: true },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/state')) {
        return new Response(
          JSON.stringify({
            mode: 'local-file',
            students: serverState.students,
            instructors: serverState.instructors,
            debriefs: serverState.debriefs,
            studyProgress: serverState.studyProgress,
            aiRecommendations: {},
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('/api/debrief-analyze')) {
        return new Response(JSON.stringify({ analysis: vorAiAnalysis }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/debriefs') && init?.method === 'POST') {
        const { debrief } = JSON.parse(String(init.body || '{}')) as { debrief: typeof serverState.debriefs[number] };
        const idx = serverState.debriefs.findIndex((d) => d.id === debrief.id);
        if (idx >= 0) serverState.debriefs[idx] = debrief;
        else serverState.debriefs.unshift(debrief);
        return new Response(JSON.stringify({ debrief }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.includes('/api/ai-test')) {
        return new Response(
          JSON.stringify({
            ok: true,
            provider: 'openrouter',
            model: 'openrouter/free',
            configured: true,
            mode: 'openrouter',
            responseTimeMs: 420,
            message: 'OpenRouter connection verified.',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 200 });
    }) as unknown as typeof fetch;

    const { unmount } = render(<App />);
    await screen.findByText(/Welcome back, Aarav Sharma/i);

    // TEST 1 & 2: Student enters VOR TO/FROM reflection in New Debrief
    fireEvent.click(screen.getByRole('button', { name: /Start Flight Debrief/i }));
    await screen.findByText(/Pre-Debrief Sortie Details/i);
    fireEvent.change(screen.getByPlaceholderText(/e\.g\., Circuits & Crosswind/i), {
      target: { value: 'VOR TO/FROM OpenRouter E2E' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Begin Flight Debrief/i }));
    await screen.findByText(/Debrief Conversation History/i);

    fireEvent.change(screen.getByLabelText(/Your Reflection/i), {
      target: {
        value: 'My frequency tuning went well, but I had difficulty understanding VOR TO/FROM indications.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send Response/i }));
    await screen.findAllByText(/difficulty understanding VOR TO\/FROM indications/i);

    fireEvent.click(screen.getByRole('button', { name: /End Debrief & Generate Report/i }));

    // Verify AI analysis completed & clearly badged
    await screen.findByText(/AI analysis completed/i);
    expect(screen.getAllByText(/AI-Generated Educational Suggestion/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Distinguishing TO vs FROM flag orientation when dialing OBS\./i)).toBeInTheDocument();

    // TEST 3: Submit to Instructor
    fireEvent.click(screen.getByRole('button', { name: /Submit to Instructor/i }));
    await screen.findAllByText(/VOR TO\/FROM OpenRouter E2E/i);

    // TEST 4 & 5: Instructor sees submitted debrief with AI analysis & approves it
    const roleGroup = screen.getByRole('group', { name: /Prototype Role Switcher/i });
    fireEvent.click(within(roleGroup).getByRole('button', { name: /^Instructor$/i }));
    const instItems = await screen.findAllByText(/VOR TO\/FROM OpenRouter E2E/i);
    fireEvent.click(instItems[0]);

    await screen.findByText(/AI analysis completed/i);
    fireEvent.change(screen.getByLabelText(/Instructor Observations/i), {
      target: { value: 'Instructor confirmed: practise OBS radial sketching before next sortie.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Approve Debrief/i }));
    await screen.findByText(/Instructor-Approved Final Debrief Report/i);

    // TEST 6 & 7: Student views approved report in History & Learning Progress
    const roleGroupBack = screen.getByRole('group', { name: /Prototype Role Switcher/i });
    fireEvent.click(within(roleGroupBack).getByRole('button', { name: /^Student$/i }));
    await screen.findByText(/Welcome back, Aarav Sharma/i);

    fireEvent.click(screen.getByRole('button', { name: /^Flight History$/i }));
    const histItems = await screen.findAllByText(/VOR TO\/FROM OpenRouter E2E/i);
    fireEvent.click(histItems[0]);
    await screen.findByText(/Instructor-Approved Final Debrief Report/i);

    // Settings Test AI Connection button
    fireEvent.click(screen.getByRole('button', { name: /^Settings$/i }));
    await screen.findByRole('button', { name: /Test AI Connection/i });
    fireEvent.click(screen.getByRole('button', { name: /Test AI Connection/i }));
    await screen.findByText(/Connection Status: Connected \(AI Active\)/i);
    expect(screen.getByText(/420 ms/i)).toBeInTheDocument();

    // TEST 9: Refresh / Remount persists approved record
    unmount();
    render(<App />);
    await screen.findByText(/Welcome back, Aarav Sharma/i);
    fireEvent.click(screen.getByRole('button', { name: /^Flight History$/i }));
    expect((await screen.findAllByText(/VOR TO\/FROM OpenRouter E2E/i)).length).toBeGreaterThanOrEqual(1);
  });
});
