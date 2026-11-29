import {
  AppDatabaseSnapshot,
  AppSettings,
  FlightDebrief,
  InstructorProfile,
  LanguageOption,
  StudentProfile,
  StudentStudyProgress,
} from '../types';

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'en-IN',
    label: 'English (India)',
    nativeLabel: 'English',
    recognitionNote:
      'Best supported in Chrome and Edge desktop/Android browsers. Aviation terms may still need quick manual review.',
  },
  {
    code: 'hi-IN',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    recognitionNote:
      'Browser speech recognition and TTS voice availability for Hindi vary by OS and browser; text fallback is always ready.',
  },
  {
    code: 'ta-IN',
    label: 'Tamil',
    nativeLabel: 'தமிழ்',
    recognitionNote:
      'Browser speech recognition and TTS support for Tamil depend on device speech packs; use text input anytime if unsupported.',
  },
  {
    code: 'te-IN',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    recognitionNote:
      'Browser speech recognition and TTS support for Telugu vary across browsers; full text reflection works in all browsers.',
  },
];

export const SAFETY_DISCLAIMER =
  'Flight Debrief AI supports educational reflection and training documentation. It does not provide operational flight instructions, flight-safety decisions, aircraft defect diagnosis, maintenance approval, airworthiness determinations, or pilot competency certification. Always follow your qualified flight instructor and applicable aviation procedures.';

export const SEED_INSTRUCTORS: InstructorProfile[] = [
  {
    id: 'inst-1',
    name: 'Capt. Vikram Malhotra',
    designation: 'Senior Flight Instructor (Sample)',
    specialty: 'Cross-Country Navigation & Procedures',
    avatarInitials: 'VM',
    baseAerodrome: 'Sample Training Aerodrome (VOSX)',
  },
  {
    id: 'inst-2',
    name: 'Capt. Ananya Deshmukh',
    designation: 'Flight Instructor (Sample)',
    specialty: 'Circuit Operations & Crosswind Handling',
    avatarInitials: 'AD',
    baseAerodrome: 'Sample Training Aerodrome (VOSX)',
  },
  {
    id: 'inst-3',
    name: 'Capt. Rajesh Kulkarni',
    designation: 'Flight Instructor (Sample)',
    specialty: 'Upper-Air Manoeuvres & Emergency Flows',
    avatarInitials: 'RK',
    baseAerodrome: 'Sample Training Aerodrome (VOSX)',
  },
];

export const SEED_STUDENTS: StudentProfile[] = [
  {
    id: 'stu-1',
    name: 'Aarav Sharma',
    callsignId: 'STD-104',
    schoolName: 'Skyward Sample Flying Academy (Demo)',
    trainingStage: 'Cross-Country Navigation Phase',
    preferredLanguage: 'en-IN',
    assignedInstructorId: 'inst-1',
    totalLoggedSorties: 38,
    avatarInitials: 'AS',
    bio: 'Student pilot practising dual cross-country navigation, VOR tracking, and circuit consolidation in single-engine trainers.',
  },
  {
    id: 'stu-2',
    name: 'Priya Nair',
    callsignId: 'STD-108',
    schoolName: 'Skyward Sample Flying Academy (Demo)',
    trainingStage: 'Circuit Consolidation & Crosswind Phase',
    preferredLanguage: 'ta-IN',
    assignedInstructorId: 'inst-2',
    totalLoggedSorties: 19,
    avatarInitials: 'PN',
    bio: 'Student pilot refining stabilized final approaches, downwind checks, and concise aerodrome R/T calls.',
  },
  {
    id: 'stu-3',
    name: 'Karthik Reddy',
    callsignId: 'STD-112',
    schoolName: 'Skyward Sample Flying Academy (Demo)',
    trainingStage: 'Upper-Air Handling & Forced Landings',
    preferredLanguage: 'te-IN',
    assignedInstructorId: 'inst-1',
    totalLoggedSorties: 26,
    avatarInitials: 'KR',
    bio: 'Student pilot building consistency in steep turns, stall recognition, HASELL checks, and simulated forced landings.',
  },
];

export const SEED_DEBRIEFS: FlightDebrief[] = [
  {
    id: 'deb-101',
    studentId: 'stu-1',
    instructorId: 'inst-1',
    flightDate: '2026-11-12',
    aircraftType: 'Cessna 172S (VT-FDA)',
    exercise: 'Cross-Country Navigation — Triangular Route',
    language: 'en-IN',
    status: 'APPROVED',
    mainCategory: 'Air Navigation',
    categoriesMentioned: ['Air Navigation', 'Meteorology', 'Flight Procedures'],
    transcript: [
      {
        id: 't-101-1',
        speaker: 'AI',
        text: "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
        timestamp: '2026-11-12T10:15:00.000Z',
        questionId: 'opening',
      },
      {
        id: 't-101-2',
        speaker: 'STUDENT',
        text: 'Today I flew a dual cross-country navigation sortie on a triangular leg. My map-to-ground checkpoint identification went well on the first leg, and my FREDA checks were much smoother.',
        timestamp: '2026-11-12T10:16:00.000Z',
        inputMode: 'voice',
        language: 'en-IN',
        detectedCategories: ['Air Navigation', 'Flight Procedures'],
      },
      {
        id: 't-101-3',
        speaker: 'AI',
        text: 'Thanks for sharing that. Regarding navigation, which part felt hardest — pre-flight wind calculations, maintaining heading and track, or updating ETAs at checkpoints?',
        timestamp: '2026-11-12T10:16:15.000Z',
        questionId: 'clarify-nav',
      },
      {
        id: 't-101-4',
        speaker: 'STUDENT',
        text: 'The second leg had an unexpected stronger crosswind aloft, so I struggled with wind drift correction and updating my ETA quickly while flying. My instructor advised me to mark 10-minute drift lines on the chart before takeoff.',
        timestamp: '2026-11-12T10:17:10.000Z',
        inputMode: 'voice',
        language: 'en-IN',
        detectedCategories: ['Air Navigation', 'Meteorology'],
      },
    ],
    report: {
      exercisesPractised: ['Cross-Country Navigation — Triangular Route', 'FREDA Cruise Checks'],
      studentReflectionSummary:
        'Practised a dual triangular cross-country navigation sortie. Identified visual checkpoints reliably on leg 1 and kept FREDA checks smooth, while experiencing workload during leg 2 wind drift corrections and ETA revisions.',
      whatWentWell: [
        {
          id: 'ww-101-1',
          text: 'Map-to-ground checkpoint identification on the first leg.',
          source: 'STUDENT',
          sourceTurnId: 't-101-2',
          sourceTurnNumber: 2,
          category: 'Air Navigation',
        },
        {
          id: 'ww-101-2',
          text: 'Smoother execution of FREDA cruise checks.',
          source: 'STUDENT',
          sourceTurnId: 't-101-2',
          sourceTurnNumber: 2,
          category: 'Flight Procedures',
        },
      ],
      difficultiesExperienced: [
        {
          id: 'df-101-1',
          text: 'Applying wind drift correction and recalculating ETA quickly during stronger winds aloft on leg 2.',
          source: 'STUDENT',
          sourceTurnId: 't-101-4',
          sourceTurnNumber: 4,
          category: 'Air Navigation',
        },
      ],
      studentRecalledInstructorNotes:
        'Student recalled instructor advising to pre-draw 10-minute drift lines on the navigation chart before departure.',
      potentialLearningGaps: [
        {
          id: 'lg-101-1',
          text: 'In-flight mental wind-drift estimation and ETA recalculation under higher cockpit workload.',
          source: 'SYSTEM',
          category: 'Air Navigation',
        },
      ],
      conceptsToRevise: [
        {
          topicId: 'nav-dead-reckoning',
          title: 'Dead Reckoning & Wind Drift Triangle',
          category: 'Air Navigation',
          reason: 'Matched to student difficulty with wind drift correction on leg 2.',
          source: 'SYSTEM',
        },
        {
          topicId: 'nav-flight-planning',
          title: 'Cross-Country Flight Planning & ETA Checks',
          category: 'Air Navigation',
          reason: 'Matched to student difficulty updating ETAs during cruise.',
          source: 'SYSTEM',
        },
      ],
      nextLessonSuggestions: [
        {
          id: 'nl-101-1',
          text: 'Practise 1-in-60 mental track error estimates on paper before your next cross-country briefing.',
          source: 'SYSTEM',
          category: 'Air Navigation',
        },
      ],
      studentOwnNotes: 'Will prepare a cleaner PLOG with pre-marked 6-minute and 10-minute timing ticks.',
    },
    instructorReview: {
      instructorId: 'inst-1',
      instructorName: 'Capt. Vikram Malhotra',
      observations:
        'Good lookout and disciplined FREDA cadence on leg 1. On leg 2, hesitation with the 1-in-60 correction caused a 3 NM track drift before correcting.',
      misunderstandingsCorrected:
        'Clarified that heading correction should include both track-error angle and a closing angle rather than turning only parallel to the track.',
      recommendedTopics: ['nav-dead-reckoning', 'nav-flight-planning'],
      additionalRevisionNotes:
        'Before next navigation sortie, brief your pre-calculated groundspeed adjustments for +/- 10 kt wind variations.',
      reviewedAt: '2026-11-12T13:10:00.000Z',
      approvedAt: '2026-11-12T13:10:00.000Z',
    },
    reviewHistory: [
      {
        id: 'rh-101-1',
        action: 'CREATED_DRAFT',
        actorRole: 'STUDENT',
        actorName: 'Aarav Sharma',
        timestamp: '2026-11-12T10:19:00.000Z',
      },
      {
        id: 'rh-101-2',
        action: 'SUBMITTED',
        actorRole: 'STUDENT',
        actorName: 'Aarav Sharma',
        timestamp: '2026-11-12T10:22:00.000Z',
      },
      {
        id: 'rh-101-3',
        action: 'APPROVED',
        actorRole: 'INSTRUCTOR',
        actorName: 'Capt. Vikram Malhotra',
        timestamp: '2026-11-12T13:10:00.000Z',
        note: 'Approved with 1-in-60 track-correction revision guidance.',
      },
    ],
    createdAt: '2026-11-12T10:15:00.000Z',
    updatedAt: '2026-11-12T13:10:00.000Z',
    submittedAt: '2026-11-12T10:22:00.000Z',
  },
  {
    id: 'deb-102',
    studentId: 'stu-1',
    instructorId: 'inst-2',
    flightDate: '2026-11-17',
    aircraftType: 'Cessna 172S (VT-FDA)',
    exercise: 'Circuits & Crosswind Landings',
    language: 'en-IN',
    status: 'APPROVED',
    mainCategory: 'Aircraft Handling',
    categoriesMentioned: ['Aircraft Handling', 'Meteorology', 'Flight Procedures'],
    transcript: [
      {
        id: 't-102-1',
        speaker: 'AI',
        text: "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
        timestamp: '2026-11-17T08:40:00.000Z',
        questionId: 'opening',
      },
      {
        id: 't-102-2',
        speaker: 'STUDENT',
        text: 'We did six circuits and crosswind landings with a 10-knot right crosswind. My downwind BUMPFICH checks and spacing felt confident.',
        timestamp: '2026-11-17T08:41:00.000Z',
        inputMode: 'voice',
        language: 'en-IN',
        detectedCategories: ['Aircraft Handling', 'Meteorology', 'Flight Procedures'],
      },
      {
        id: 't-102-3',
        speaker: 'AI',
        text: 'Glad to hear your downwind checks felt confident. On the handling and landing side, was it mainly airspeed control on final, flare height judgement, or crosswind rudder/aileron coordination that needed extra focus?',
        timestamp: '2026-11-17T08:41:20.000Z',
        questionId: 'clarify-handling',
      },
      {
        id: 't-102-4',
        speaker: 'STUDENT',
        text: 'On two landings I arrived slightly fast on final and ballooned a bit during the flare. Also I relaxed the upwind aileron too early after touchdown.',
        timestamp: '2026-11-17T08:42:10.000Z',
        inputMode: 'text',
        language: 'en-IN',
        detectedCategories: ['Aircraft Handling'],
      },
    ],
    report: {
      exercisesPractised: ['Circuits & Crosswind Landings', 'Downwind BUMPFICH Checks'],
      studentReflectionSummary:
        'Completed six circuits in a 10-knot right crosswind. Downwind checklist flow and circuit spacing were steady, while excess final approach speed led to minor flare ballooning and early aileron relaxation on rollout.',
      whatWentWell: [
        {
          id: 'ww-102-1',
          text: 'Confident downwind BUMPFICH checks and circuit spacing.',
          source: 'STUDENT',
          sourceTurnId: 't-102-2',
          sourceTurnNumber: 2,
          category: 'Flight Procedures',
        },
      ],
      difficultiesExperienced: [
        {
          id: 'df-102-1',
          text: 'Excess airspeed on final caused ballooning during two landing flares.',
          source: 'STUDENT',
          sourceTurnId: 't-102-4',
          sourceTurnNumber: 4,
          category: 'Aircraft Handling',
        },
        {
          id: 'df-102-2',
          text: 'Relaxed upwind aileron correction too early during landing rollout in crosswind.',
          source: 'STUDENT',
          sourceTurnId: 't-102-4',
          sourceTurnNumber: 4,
          category: 'Aircraft Handling',
        },
      ],
      studentRecalledInstructorNotes: '',
      potentialLearningGaps: [
        {
          id: 'lg-102-1',
          text: 'Final approach airspeed stabilization and sustained crosswind control inputs through rollout.',
          source: 'SYSTEM',
          category: 'Aircraft Handling',
        },
      ],
      conceptsToRevise: [
        {
          topicId: 'hand-approach-flare',
          title: 'Stabilized Approach, Roundout & Landing Flare',
          category: 'Aircraft Handling',
          reason: 'Matched to student reflection on final speed and flare ballooning.',
          source: 'SYSTEM',
        },
        {
          topicId: 'met-crosswind',
          title: 'Surface Wind, Crosswind Component & Gusts',
          category: 'Meteorology',
          reason: 'Reinforces surface crosswind estimation and rollout wind effects.',
          source: 'SYSTEM',
        },
      ],
      nextLessonSuggestions: [
        {
          id: 'nl-102-1',
          text: 'Review target final approach speeds and remember to fly crosswind controls all the way to taxi speed.',
          source: 'SYSTEM',
          category: 'Aircraft Handling',
        },
      ],
      studentOwnNotes: 'Focus on shifting eyes to far end of runway at roundout.',
    },
    instructorReview: {
      instructorId: 'inst-2',
      instructorName: 'Capt. Ananya Deshmukh',
      observations:
        'Consistent circuit pattern geometry and punctual radio calls. Approach speed was +5 kt above target on circuits 3 and 4, contributing to float. Good correction on circuit 6.',
      misunderstandingsCorrected:
        'Reinforced holding progressive into-wind aileron through touchdown and rollout rather than neutralizing controls right on main-wheel contact.',
      recommendedTopics: ['hand-approach-flare', 'met-crosswind'],
      additionalRevisionNotes:
        'Review crosswind clock-code estimation before next breezy afternoon sortie.',
      reviewedAt: '2026-11-17T11:30:00.000Z',
      approvedAt: '2026-11-17T11:30:00.000Z',
    },
    reviewHistory: [
      {
        id: 'rh-102-1',
        action: 'SUBMITTED',
        actorRole: 'STUDENT',
        actorName: 'Aarav Sharma',
        timestamp: '2026-11-17T08:50:00.000Z',
      },
      {
        id: 'rh-102-2',
        action: 'APPROVED',
        actorRole: 'INSTRUCTOR',
        actorName: 'Capt. Ananya Deshmukh',
        timestamp: '2026-11-17T11:30:00.000Z',
      },
    ],
    createdAt: '2026-11-17T08:40:00.000Z',
    updatedAt: '2026-11-17T11:30:00.000Z',
    submittedAt: '2026-11-17T08:50:00.000Z',
  },
  {
    id: 'deb-103',
    studentId: 'stu-1',
    instructorId: 'inst-1',
    flightDate: '2026-11-21',
    aircraftType: 'Cessna 172S (VT-FDA)',
    exercise: 'Navigation Planning & Diversion Exercise',
    language: 'en-IN',
    status: 'APPROVED',
    mainCategory: 'Air Navigation',
    categoriesMentioned: ['Air Navigation', 'Air Regulations', 'Flight Procedures'],
    transcript: [
      {
        id: 't-103-1',
        speaker: 'AI',
        text: "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
        timestamp: '2026-11-21T14:10:00.000Z',
        questionId: 'opening',
      },
      {
        id: 't-103-2',
        speaker: 'STUDENT',
        text: 'Practised unplanned diversion calculation during local navigation planning. ATC coordination and readbacks went smoothly, but I got flustered estimating the new diversion heading and fuel burn in the cockpit.',
        timestamp: '2026-11-21T14:11:00.000Z',
        inputMode: 'voice',
        language: 'en-IN',
        detectedCategories: ['Air Navigation', 'Air Regulations'],
      },
    ],
    report: {
      exercisesPractised: ['Navigation Planning & Diversion Exercise', 'ATC Coordination'],
      studentReflectionSummary:
        'Practised in-flight diversion planning. ATC coordination and readbacks went smoothly, while cockpit workload spiked during diversion heading and fuel-burn estimation.',
      whatWentWell: [
        {
          id: 'ww-103-1',
          text: 'Smooth ATC coordination and radio readbacks.',
          source: 'STUDENT',
          sourceTurnId: 't-103-2',
          sourceTurnNumber: 2,
          category: 'Air Regulations',
        },
      ],
      difficultiesExperienced: [
        {
          id: 'df-103-1',
          text: 'Cockpit workload estimating new diversion heading and fuel burn.',
          source: 'STUDENT',
          sourceTurnId: 't-103-2',
          sourceTurnNumber: 2,
          category: 'Air Navigation',
        },
      ],
      studentRecalledInstructorNotes: '',
      potentialLearningGaps: [
        {
          id: 'lg-103-1',
          text: 'Rapid in-flight diversion track, timing, and fuel estimation workflow.',
          source: 'SYSTEM',
          category: 'Air Navigation',
        },
      ],
      conceptsToRevise: [
        {
          topicId: 'nav-flight-planning',
          title: 'Cross-Country Flight Planning & ETA Checks',
          category: 'Air Navigation',
          reason: 'Supports structured diversion distance, ETA, and fuel checks.',
          source: 'SYSTEM',
        },
      ],
      nextLessonSuggestions: [
        {
          id: 'nl-103-1',
          text: 'Drill the 4-step diversion checklist (Track, Distance/Time, MSA, Fuel/Weather) on table-top charts.',
          source: 'SYSTEM',
          category: 'Air Navigation',
        },
      ],
      studentOwnNotes: 'Keep a thumb-width / 10-NM scale ruler clipped to kneeboard.',
    },
    instructorReview: {
      instructorId: 'inst-1',
      instructorName: 'Capt. Vikram Malhotra',
      observations:
        'Clean R/T readbacks when requesting diversion clearance. Remember to stabilize aircraft trim before reaching for your chart and plotter.',
      misunderstandingsCorrected:
        'Clarified that approximate visual track + 10-NM ruler ticks give faster and safer initial heading than trying to compute exact decimals mid-turn.',
      recommendedTopics: ['nav-flight-planning'],
      additionalRevisionNotes: 'Revise diversion planning steps and fuel endurance checks before solo navigation.',
      reviewedAt: '2026-11-21T16:00:00.000Z',
      approvedAt: '2026-11-21T16:00:00.000Z',
    },
    reviewHistory: [
      {
        id: 'rh-103-1',
        action: 'SUBMITTED',
        actorRole: 'STUDENT',
        actorName: 'Aarav Sharma',
        timestamp: '2026-11-21T14:20:00.000Z',
      },
      {
        id: 'rh-103-2',
        action: 'APPROVED',
        actorRole: 'INSTRUCTOR',
        actorName: 'Capt. Vikram Malhotra',
        timestamp: '2026-11-21T16:00:00.000Z',
      },
    ],
    createdAt: '2026-11-21T14:10:00.000Z',
    updatedAt: '2026-11-21T16:00:00.000Z',
    submittedAt: '2026-11-21T14:20:00.000Z',
  },
  {
    id: 'deb-104',
    studentId: 'stu-1',
    instructorId: 'inst-1',
    flightDate: '2026-11-25',
    aircraftType: 'Cessna 172S (VT-FDA)',
    exercise: 'Simulated Forced Landing & Emergency R/T',
    language: 'en-IN',
    status: 'RETURNED_FOR_CHANGES',
    mainCategory: 'Flight Procedures',
    categoriesMentioned: ['Flight Procedures', 'Air Regulations', 'Aircraft Handling'],
    transcript: [
      {
        id: 't-104-1',
        speaker: 'AI',
        text: "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
        timestamp: '2026-11-25T11:00:00.000Z',
        questionId: 'opening',
      },
      {
        id: 't-104-2',
        speaker: 'STUDENT',
        text: 'Practised simulated forced landing without power from 3,500 ft. I found a reasonable field early, though I forgot to trim promptly for best glide and rushed the simulated Mayday call.',
        timestamp: '2026-11-25T11:01:10.000Z',
        inputMode: 'voice',
        language: 'en-IN',
        detectedCategories: ['Flight Procedures', 'Air Regulations', 'Aircraft Handling'],
      },
    ],
    report: {
      exercisesPractised: ['Simulated Forced Landing Without Power', 'Emergency R/T Structure'],
      studentReflectionSummary:
        'Practised simulated forced landing from 3,500 ft. Identified a landing field early, while noting delayed glide trim and rushed simulated emergency R/T transmission.',
      whatWentWell: [
        {
          id: 'ww-104-1',
          text: 'Identified a suitable field early in the descent.',
          source: 'STUDENT',
          sourceTurnId: 't-104-2',
          sourceTurnNumber: 2,
          category: 'Flight Procedures',
        },
      ],
      difficultiesExperienced: [
        {
          id: 'df-104-1',
          text: 'Forgot to trim promptly for best glide airspeed.',
          source: 'STUDENT',
          sourceTurnId: 't-104-2',
          sourceTurnNumber: 2,
          category: 'Flight Procedures',
        },
        {
          id: 'df-104-2',
          text: 'Rushed the simulated Mayday radio call.',
          source: 'STUDENT',
          sourceTurnId: 't-104-2',
          sourceTurnNumber: 2,
          category: 'Air Regulations',
        },
      ],
      studentRecalledInstructorNotes: '',
      potentialLearningGaps: [
        {
          id: 'lg-104-1',
          text: 'Immediate Aviate-Navigate-Communicate sequence and best-glide trim prioritization.',
          source: 'SYSTEM',
          category: 'Flight Procedures',
        },
      ],
      conceptsToRevise: [
        {
          topicId: 'proc-forced-landing',
          title: 'Forced Landing Without Power — Planning Flow',
          category: 'Flight Procedures',
          reason: 'Matched to forced landing glide trim and memory-flow sequencing.',
          source: 'SYSTEM',
        },
        {
          topicId: 'reg-rt-phraseology',
          title: 'Standard Radio Telephony (R/T) & Mandatory Readbacks',
          category: 'Air Regulations',
          reason: 'Supports structured calm emergency R/T calls.',
          source: 'SYSTEM',
        },
      ],
      nextLessonSuggestions: [
        {
          id: 'nl-104-1',
          text: 'Chair-fly the exact PFL sequence (Pitch -> Trim -> Field -> High/Low key -> Trouble Checks -> Mayday).',
          source: 'SYSTEM',
          category: 'Flight Procedures',
        },
      ],
      studentOwnNotes: '',
    },
    instructorReview: {
      instructorId: 'inst-1',
      instructorName: 'Capt. Vikram Malhotra',
      observations:
        'Field selection was sound, though overshooting low-key required extra S-turns.',
      misunderstandingsCorrected: '',
      recommendedTopics: ['proc-forced-landing', 'reg-rt-phraseology'],
      additionalRevisionNotes: '',
      returnComment:
        'Please expand your reflection with the exact high-key / low-key altitude targets we discussed after landing, and note what specific trouble-check step was missed before the simulated Mayday call. Then resubmit for approval.',
      reviewedAt: '2026-11-25T15:20:00.000Z',
    },
    reviewHistory: [
      {
        id: 'rh-104-1',
        action: 'SUBMITTED',
        actorRole: 'STUDENT',
        actorName: 'Aarav Sharma',
        timestamp: '2026-11-25T11:15:00.000Z',
      },
      {
        id: 'rh-104-2',
        action: 'RETURNED_FOR_CHANGES',
        actorRole: 'INSTRUCTOR',
        actorName: 'Capt. Vikram Malhotra',
        timestamp: '2026-11-25T15:20:00.000Z',
        note: 'Requested student clarification on high/low-key plan and missed trouble-check step.',
      },
    ],
    createdAt: '2026-11-25T11:00:00.000Z',
    updatedAt: '2026-11-25T15:20:00.000Z',
    submittedAt: '2026-11-25T11:15:00.000Z',
  },
  {
    id: 'deb-105',
    studentId: 'stu-1',
    instructorId: 'inst-1',
    flightDate: '2026-11-28',
    aircraftType: 'Cessna 172S (VT-FDA)',
    exercise: 'VOR Radial Intercepts & Flight Planning Review',
    language: 'en-IN',
    status: 'PENDING_REVIEW',
    mainCategory: 'Air Navigation',
    categoriesMentioned: ['Air Navigation', 'Flight Procedures'],
    transcript: [
      {
        id: 't-105-1',
        speaker: 'AI',
        text: "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
        timestamp: '2026-11-28T09:15:00.000Z',
        questionId: 'opening',
      },
      {
        id: 't-105-2',
        speaker: 'STUDENT',
        text: 'Practised VOR radial intercepts and holding heading during nav planning legs. I verified the Morse identifier smoothly, but once I set the reciprocal OBS and experienced reverse sensing until I caught it.',
        timestamp: '2026-11-28T09:16:30.000Z',
        inputMode: 'voice',
        language: 'en-IN',
        detectedCategories: ['Air Navigation'],
      },
      {
        id: 't-105-3',
        speaker: 'AI',
        text: 'Thank you for sharing that detail on VOR radial orientation. Which concepts would you like to revise before your next flight?',
        timestamp: '2026-11-28T09:16:50.000Z',
        questionId: 'core-revision',
      },
      {
        id: 't-105-4',
        speaker: 'STUDENT',
        text: 'I want to revise VOR TO/FROM orientation and cross-country flight planning timing checks so I stay ahead of the airplane.',
        timestamp: '2026-11-28T09:17:40.000Z',
        inputMode: 'voice',
        language: 'en-IN',
        detectedCategories: ['Air Navigation'],
      },
    ],
    report: {
      exercisesPractised: ['VOR Radial Intercepts', 'Flight Planning Timing Checks'],
      studentReflectionSummary:
        'Practised VOR radial intercepts and navigation planning checks. Verified station Morse identifier accurately, while encountering brief reverse sensing when setting a reciprocal OBS course.',
      whatWentWell: [
        {
          id: 'ww-105-1',
          text: 'Verified the VOR Morse station identifier before tracking.',
          source: 'STUDENT',
          sourceTurnId: 't-105-2',
          sourceTurnNumber: 2,
          category: 'Air Navigation',
        },
      ],
      difficultiesExperienced: [
        {
          id: 'df-105-1',
          text: 'Briefly set reciprocal OBS causing reverse sensing during radial intercept.',
          source: 'STUDENT',
          sourceTurnId: 't-105-2',
          sourceTurnNumber: 2,
          category: 'Air Navigation',
        },
      ],
      studentRecalledInstructorNotes: '',
      potentialLearningGaps: [
        {
          id: 'lg-105-1',
          text: 'VOR OBS TO/FROM orientation and intercept angle visualization.',
          source: 'SYSTEM',
          category: 'Air Navigation',
        },
      ],
      conceptsToRevise: [
        {
          topicId: 'nav-vor-radials',
          title: 'VOR Radial Orientation & Intercepts',
          category: 'Air Navigation',
          reason: 'Directly addresses OBS TO/FROM orientation and reverse sensing.',
          source: 'SYSTEM',
        },
        {
          topicId: 'nav-flight-planning',
          title: 'Cross-Country Flight Planning & ETA Checks',
          category: 'Air Navigation',
          reason: 'Student explicitly requested flight-planning timing revision.',
          source: 'SYSTEM',
        },
      ],
      nextLessonSuggestions: [
        {
          id: 'nl-105-1',
          text: 'Draw 4 VOR scenarios on paper (inbound vs outbound on 090° and 270° radials) and verify OBS setting + TO/FROM flag.',
          source: 'SYSTEM',
          category: 'Air Navigation',
        },
      ],
      studentOwnNotes: 'Double-check OBS matches desired direction of flight before intercept.',
    },
    reviewHistory: [
      {
        id: 'rh-105-1',
        action: 'SUBMITTED',
        actorRole: 'STUDENT',
        actorName: 'Aarav Sharma',
        timestamp: '2026-11-28T09:25:00.000Z',
      },
    ],
    createdAt: '2026-11-28T09:15:00.000Z',
    updatedAt: '2026-11-28T09:25:00.000Z',
    submittedAt: '2026-11-28T09:25:00.000Z',
  },
  {
    id: 'deb-106',
    studentId: 'stu-1',
    instructorId: 'inst-1',
    flightDate: '2026-11-29',
    aircraftType: 'Cessna 172S (VT-FDB)',
    exercise: 'QNH Altimetry & Haze Visibility Briefing Practice',
    language: 'en-IN',
    status: 'DRAFT',
    mainCategory: 'Meteorology',
    categoriesMentioned: ['Meteorology', 'Air Regulations'],
    transcript: [
      {
        id: 't-106-1',
        speaker: 'AI',
        text: "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
        timestamp: '2026-11-29T07:30:00.000Z',
        questionId: 'opening',
      },
      {
        id: 't-106-2',
        speaker: 'STUDENT',
        text: 'Practised local area climbs and descents during early morning haze. Setting QNH and reading METAR visibility groups took some extra effort before taxi.',
        timestamp: '2026-11-29T07:31:00.000Z',
        inputMode: 'text',
        language: 'en-IN',
        detectedCategories: ['Meteorology'],
      },
    ],
    report: {
      exercisesPractised: ['QNH Altimetry', 'METAR Haze Briefing'],
      studentReflectionSummary:
        'Completed local climb/descent exercises in morning haze; needed extra time decoding METAR visibility groups and verifying QNH.',
      whatWentWell: [],
      difficultiesExperienced: [
        {
          id: 'df-106-1',
          text: 'Decoding METAR visibility groups and verifying QNH before taxi took extra effort.',
          source: 'STUDENT',
          sourceTurnId: 't-106-2',
          sourceTurnNumber: 2,
          category: 'Meteorology',
        },
      ],
      studentRecalledInstructorNotes: '',
      potentialLearningGaps: [
        {
          id: 'lg-106-1',
          text: 'METAR/TAF decoding speed and QNH subscale transition checks.',
          source: 'SYSTEM',
          category: 'Meteorology',
        },
      ],
      conceptsToRevise: [
        {
          topicId: 'met-metar-taf',
          title: 'Decoding METAR & TAF Weather Reports',
          category: 'Meteorology',
          reason: 'Matched to METAR visibility decoding effort.',
          source: 'SYSTEM',
        },
        {
          topicId: 'met-altimetry',
          title: 'Altimetry (QNH, QFE) & Density Altitude Effects',
          category: 'Meteorology',
          reason: 'Supports QNH check familiarity.',
          source: 'SYSTEM',
        },
      ],
      nextLessonSuggestions: [
        {
          id: 'nl-106-1',
          text: 'Finish adding any instructor comments before submitting this draft for review.',
          source: 'SYSTEM',
          category: 'Meteorology',
        },
      ],
      studentOwnNotes: 'Draft saved right after post-flight walkaround — add downwind R/T reflections before submitting.',
    },
    reviewHistory: [
      {
        id: 'rh-106-1',
        action: 'CREATED_DRAFT',
        actorRole: 'STUDENT',
        actorName: 'Aarav Sharma',
        timestamp: '2026-11-29T07:35:00.000Z',
      },
    ],
    createdAt: '2026-11-29T07:30:00.000Z',
    updatedAt: '2026-11-29T07:35:00.000Z',
  },
  // Student 2: Priya Nair
  {
    id: 'deb-201',
    studentId: 'stu-2',
    instructorId: 'inst-2',
    flightDate: '2026-11-27',
    aircraftType: 'Piper PA-28 (VT-FDC)',
    exercise: 'Circuit Pattern & Radio Telephony Calls',
    language: 'ta-IN',
    status: 'PENDING_REVIEW',
    mainCategory: 'Flight Procedures',
    categoriesMentioned: ['Flight Procedures', 'Air Regulations', 'Aircraft Handling'],
    transcript: [
      {
        id: 't-201-1',
        speaker: 'AI',
        text: "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
        timestamp: '2026-11-27T09:00:00.000Z',
        questionId: 'opening',
      },
      {
        id: 't-201-2',
        speaker: 'STUDENT',
        text: 'Today I practised 5 circuits and downwind radio calls. My flare was smoother than last sortie, though I rushed my downwind BUMPFICH checklist and missed one QNH readback.',
        timestamp: '2026-11-27T09:01:20.000Z',
        inputMode: 'text',
        language: 'ta-IN',
        detectedCategories: ['Flight Procedures', 'Air Regulations', 'Aircraft Handling'],
      },
    ],
    report: {
      exercisesPractised: ['Circuit Pattern', 'Aerodrome Radio Telephony Calls'],
      studentReflectionSummary:
        'Completed 5 training circuits. Landing flare showed improved smoothness, while downwind BUMPFICH checks felt rushed and one QNH readback was missed.',
      whatWentWell: [
        {
          id: 'ww-201-1',
          text: 'Smoother landing flare compared to previous sortie.',
          source: 'STUDENT',
          sourceTurnId: 't-201-2',
          sourceTurnNumber: 2,
          category: 'Aircraft Handling',
        },
      ],
      difficultiesExperienced: [
        {
          id: 'df-201-1',
          text: 'Rushed downwind BUMPFICH checklist.',
          source: 'STUDENT',
          sourceTurnId: 't-201-2',
          sourceTurnNumber: 2,
          category: 'Flight Procedures',
        },
        {
          id: 'df-201-2',
          text: 'Missed one QNH readback with ATC.',
          source: 'STUDENT',
          sourceTurnId: 't-201-2',
          sourceTurnNumber: 2,
          category: 'Air Regulations',
        },
      ],
      studentRecalledInstructorNotes: '',
      potentialLearningGaps: [
        {
          id: 'lg-201-1',
          text: 'Downwind workload pacing and mandatory ATC QNH readbacks.',
          source: 'SYSTEM',
          category: 'Flight Procedures',
        },
      ],
      conceptsToRevise: [
        {
          topicId: 'proc-circuit-bumf',
          title: 'Downwind Checks, Circuit Flow & Go-Arounds',
          category: 'Flight Procedures',
          reason: 'Matched to rushed downwind BUMPFICH checks.',
          source: 'SYSTEM',
        },
        {
          topicId: 'reg-rt-phraseology',
          title: 'Standard Radio Telephony (R/T) & Mandatory Readbacks',
          category: 'Air Regulations',
          reason: 'Matched to missed QNH readback.',
          source: 'SYSTEM',
        },
      ],
      nextLessonSuggestions: [
        {
          id: 'nl-201-1',
          text: 'Start downwind checks immediately after rolling wings level on downwind.',
          source: 'SYSTEM',
          category: 'Flight Procedures',
        },
      ],
      studentOwnNotes: 'Practising QNH and runway readbacks aloud with flashcards.',
    },
    reviewHistory: [
      {
        id: 'rh-201-1',
        action: 'SUBMITTED',
        actorRole: 'STUDENT',
        actorName: 'Priya Nair',
        timestamp: '2026-11-27T09:10:00.000Z',
      },
    ],
    createdAt: '2026-11-27T09:00:00.000Z',
    updatedAt: '2026-11-27T09:10:00.000Z',
    submittedAt: '2026-11-27T09:10:00.000Z',
  },
  // Student 3: Karthik Reddy
  {
    id: 'deb-301',
    studentId: 'stu-3',
    instructorId: 'inst-1',
    flightDate: '2026-11-26',
    aircraftType: 'Cessna 172S (VT-FDB)',
    exercise: 'Steep Turns, Stalls & HASELL Checks',
    language: 'te-IN',
    status: 'PENDING_REVIEW',
    mainCategory: 'Aircraft Handling',
    categoriesMentioned: ['Aircraft Handling', 'Flight Procedures'],
    transcript: [
      {
        id: 't-301-1',
        speaker: 'AI',
        text: "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
        timestamp: '2026-11-26T15:10:00.000Z',
        questionId: 'opening',
      },
      {
        id: 't-301-2',
        speaker: 'STUDENT',
        text: 'Practised 45-degree steep turns and clean stalls. My HASELL checks were complete, but I lost 150 feet during the right steep turn and forgot rudder coordination during stall recovery.',
        timestamp: '2026-11-26T15:11:30.000Z',
        inputMode: 'text',
        language: 'te-IN',
        detectedCategories: ['Aircraft Handling', 'Flight Procedures'],
      },
    ],
    report: {
      exercisesPractised: ['45° Steep Turns', 'Clean Stalls', 'HASELL Checks'],
      studentReflectionSummary:
        'Practised upper-air steep turns and stalls. HASELL checks were completed cleanly, while losing 150 ft in right steep turns and needing sharper rudder coordination in stall recovery.',
      whatWentWell: [
        {
          id: 'ww-301-1',
          text: 'Completed full HASELL pre-manoeuvre checks reliably.',
          source: 'STUDENT',
          sourceTurnId: 't-301-2',
          sourceTurnNumber: 2,
          category: 'Flight Procedures',
        },
      ],
      difficultiesExperienced: [
        {
          id: 'df-301-1',
          text: 'Lost 150 ft altitude during right 45-degree steep turn.',
          source: 'STUDENT',
          sourceTurnId: 't-301-2',
          sourceTurnNumber: 2,
          category: 'Aircraft Handling',
        },
        {
          id: 'df-301-2',
          text: 'Forgot rudder coordination during stall recovery.',
          source: 'STUDENT',
          sourceTurnId: 't-301-2',
          sourceTurnNumber: 2,
          category: 'Aircraft Handling',
        },
      ],
      studentRecalledInstructorNotes: '',
      potentialLearningGaps: [
        {
          id: 'lg-301-1',
          text: 'Load-factor pitch compensation in steep turns and rudder coordination during power application.',
          source: 'SYSTEM',
          category: 'Aircraft Handling',
        },
      ],
      conceptsToRevise: [
        {
          topicId: 'hand-steep-turns',
          title: 'Steep Turns, Load Factor & Trim Discipline',
          category: 'Aircraft Handling',
          reason: 'Matched to altitude loss in 45° steep turns.',
          source: 'SYSTEM',
        },
        {
          topicId: 'hand-stalls-coordination',
          title: 'Slow Flight, Stall Recognition & Rudder Coordination',
          category: 'Aircraft Handling',
          reason: 'Matched to rudder coordination during stall recovery.',
          source: 'SYSTEM',
        },
      ],
      nextLessonSuggestions: [
        {
          id: 'nl-301-1',
          text: 'Keep eyes scanning across the outside cowling-horizon line during 45° bank rather than staring inside.',
          source: 'SYSTEM',
          category: 'Aircraft Handling',
        },
      ],
      studentOwnNotes: '',
    },
    reviewHistory: [
      {
        id: 'rh-301-1',
        action: 'SUBMITTED',
        actorRole: 'STUDENT',
        actorName: 'Karthik Reddy',
        timestamp: '2026-11-26T15:20:00.000Z',
      },
    ],
    createdAt: '2026-11-26T15:10:00.000Z',
    updatedAt: '2026-11-26T15:20:00.000Z',
    submittedAt: '2026-11-26T15:20:00.000Z',
  },
];

export const SEED_STUDY_PROGRESS: Record<string, StudentStudyProgress> = {
  'stu-1': {
    studentId: 'stu-1',
    reviewedTopicIds: ['hand-approach-flare', 'proc-hasell-freda'],
    savedTopicIds: ['nav-dead-reckoning', 'nav-flight-planning', 'proc-forced-landing'],
    checklist: [
      {
        id: 'chk-1',
        text: 'Practise 1-in-60 mental drift corrections and pre-draw 10-min ticks on sample nav chart',
        category: 'Air Navigation',
        completed: false,
        source: 'SYSTEM',
      },
      {
        id: 'chk-2',
        text: 'Chair-fly PFL high-key / low-key altitudes and trouble checks before resubmitting debrief',
        category: 'Flight Procedures',
        completed: false,
        source: 'SYSTEM',
      },
      {
        id: 'chk-3',
        text: 'Review VOR TO/FROM orientation flashcards',
        category: 'Air Navigation',
        completed: true,
        source: 'STUDENT',
      },
    ],
  },
  'stu-2': {
    studentId: 'stu-2',
    reviewedTopicIds: ['hand-approach-flare'],
    savedTopicIds: ['proc-circuit-bumf', 'reg-rt-phraseology'],
    checklist: [
      {
        id: 'chk-201',
        text: 'Drill downwind BUMPFICH sequence aloud before abeam threshold',
        category: 'Flight Procedures',
        completed: false,
        source: 'SYSTEM',
      },
    ],
  },
  'stu-3': {
    studentId: 'stu-3',
    reviewedTopicIds: ['proc-hasell-freda'],
    savedTopicIds: ['hand-steep-turns', 'hand-stalls-coordination'],
    checklist: [
      {
        id: 'chk-301',
        text: 'Review 45° steep-turn visual horizon pitch attitude and rollout relief',
        category: 'Aircraft Handling',
        completed: false,
        source: 'SYSTEM',
      },
    ],
  },
};

export const SEED_SETTINGS: AppSettings = {
  activeRole: 'STUDENT',
  activeStudentId: 'stu-1',
  activeInstructorId: 'inst-1',
  preferredLanguage: 'en-IN',
  autoSpeakAi: true,
  speechRate: 1.0,
};

export function createSeedSnapshot(): AppDatabaseSnapshot {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    students: structuredClone(SEED_STUDENTS),
    instructors: structuredClone(SEED_INSTRUCTORS),
    debriefs: structuredClone(SEED_DEBRIEFS),
    studyProgress: structuredClone(SEED_STUDY_PROGRESS),
    settings: structuredClone(SEED_SETTINGS),
  };
}
