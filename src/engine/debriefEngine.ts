import {
  AttributedItem,
  ConversationTurn,
  DebriefReport,
  ExtractedTurnSignals,
  LEARNING_CATEGORIES,
  LearningCategory,
  SuggestedTopicRef,
  SupportedLanguage,
} from '../types';
import {
  buildEvidencedGaps,
  buildRecommendationsForGaps,
  classifyStatement,
  detectCategoriesInStatements,
  normaliseTranscriptTurn,
  processTranscriptPipeline,
  segmentStatements,
} from './nlpPipeline';

const CATEGORY_KEYWORDS: Record<LearningCategory, string[]> = {
  'Air Navigation': [
    'navigation',
    'nav',
    'cross-country',
    'cross country',
    'dead reckoning',
    'vor',
    'ndb',
    'adf',
    'dme',
    'obs',
    'cdi',
    'radial',
    'radials',
    'intercept',
    'intercepts',
    'intercepting',
    'waypoint',
    'waypoints',
    'checkpoint',
    'checkpoints',
    'heading',
    'headings',
    'track',
    'wind drift',
    'drift',
    'e6b',
    'plog',
    'flight plan',
    'flight planning',
    'diversion',
    'chart',
    'map',
    'eta',
    'ata',
    'groundspeed',
    'compass',
    'deviation',
    'variation',
    'reverse sensing',
    'route',
    '1-in-60',
    'नेविगेशन',
    'दिशा',
    'मार्ग',
    'திசை',
    'வழிசெலுத்தல்',
    'నావిగేషన్',
    'దిశ',
  ],
  Meteorology: [
    'weather',
    'met',
    'metar',
    'taf',
    'wind',
    'crosswind',
    'headwind',
    'tailwind',
    'gust',
    'turbulence',
    'windshear',
    'cloud',
    'visibility',
    'fog',
    'haze',
    'mist',
    'ceiling',
    'qnh',
    'qfe',
    'altimeter',
    'pressure',
    'density altitude',
    'temperature',
    'thermal',
    'thunderstorm',
    'cb',
    'cumulonimbus',
    'monsoon',
    'rain',
    'मौसम',
    'हवा',
    'बादल',
    'வானிலை',
    'காற்று',
    'వాతావరణం',
    'గాలి',
  ],
  'Air Regulations': [
    'regulation',
    'rule',
    'atc',
    'tower',
    'ground',
    'clearance',
    'readback',
    'squawk',
    'transponder',
    'airspace',
    'ctr',
    'tma',
    'vfr',
    'vmc',
    'ifr',
    'right of way',
    'right-of-way',
    'separation',
    'notam',
    'radio',
    'r/t',
    'rt',
    'phraseology',
    'callsign',
    'mayday',
    'pan',
    'overtaking',
    'converging',
    'नियम',
    'एटीसी',
    'विमानन नियम',
    'விதி',
    'నియమం',
  ],
  'Flight Procedures': [
    'procedure',
    'checklist',
    'check list',
    'check',
    'briefing',
    'startup',
    'taxi',
    'run-up',
    'runup',
    'downwind',
    'base',
    'final',
    'circuit',
    'pattern',
    'bumpfich',
    'bumf',
    'freda',
    'hasell',
    'hell',
    'go-around',
    'go around',
    'forced landing',
    'pfl',
    'efato',
    'engine failure',
    'emergency',
    'sequence',
    'memory item',
    'carb heat',
    'fuel selector',
    'mixture',
    'clearing turn',
    'प्रक्रिया',
    'चेकलिस्ट',
    'செயல்முறை',
    'విధానం',
  ],
  'Aircraft Handling': [
    'landing', 'flare', 'roundout', 'touchdown', 'bounce', 'bounced', 'balloon',
    'ballooned', 'steep turn', 'bank', 'pitch', 'trim', 'airspeed', 'speed',
    'stall', 'slow flight', 'rudder', 'aileron', 'yoke', 'control', 'coordination',
    'slip', 'skid', 'climb', 'descent', 'altitude', 'centerline', 'centreline',
    'wing-low', 'crab', 'glidepath', 'throttle', 'flap', 'rollout',
    'लैंडिंग', 'नियंत्रण', 'தரையிறக்கம்', 'கட்டுப்பாடு', 'ల్యాండింగ్',
  ],
};

const EXERCISE_PATTERNS: RegExp[] = [
  /circuits?(?: and (?:crosswind )?landings?)?/gi,
  /crosswind landings?/gi,
  /cross[-\s]country navigation/gi,
  /steep turns?/gi,
  /(?:clean |approach )?stalls?/gi,
  /slow flight/gi,
  /simulated forced landings?(?: without power)?/gi,
  /forced landings?(?: without power)?/gi,
  /vor (?:radial )?(?:tracking|intercepts?)/gi,
  /diversion(?: planning)?/gi,
  /(?:hasell|freda|bumpfich) checks?/gi,
  /radio telephony|r\/t calls?/gi,
  /go[-\s]arounds?/gi,
  /altimetry|qnh/gi,
];

const LOCALIZED_STRINGS: Record<
  SupportedLanguage,
  {
    opening: string;
    openingEnSubtitle?: string;
    clarifyNav: string;
    clarifyMet: string;
    clarifyReg: string;
    clarifyProc: string;
    clarifyHand: string;
    coreChallenge: string;
    coreConfident: string;
    coreProcedures: string;
    coreNavigation: string;
    coreInstructor: string;
    coreRevision: string;
    wrapUp: string;
    ackPrefix: string;
    ackGeneric: string;
  }
> = {
  'en-IN': {
    opening:
      "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
    clarifyNav:
      'Regarding navigation, which part felt most demanding — pre-flight wind/ETA planning, maintaining heading and track, or identifying visual checkpoints and VOR radials?',
    clarifyMet:
      'On the weather and wind side, did you find reading METAR/TAF conditions, QNH altimetry checks, or handling surface crosswinds/gusts challenging?',
    clarifyReg:
      'For airspace and ATC procedures, was it radio clearance readbacks, circuit separation and right-of-way, or airspace/NOTAM rules that needed extra focus?',
    clarifyProc:
      'With flight procedures and checklists, where did things feel rushed — pre-manoeuvre checks (HASELL/FREDA), downwind BUMPFICH checks, or emergency/go-around sequences?',
    clarifyHand:
      'On the aircraft handling side, was it mainly airspeed discipline, pitch and flare timing, steep-turn altitude hold, or rudder coordination?',
    coreChallenge:
      'Which part of the flight felt most challenging or required the highest workload?',
    coreConfident:
      'Was there anything in this flight you felt particularly confident about or noticed improving?',
    coreProcedures:
      'Were there any issues remembering checklists, circuit calls, or standard procedures?',
    coreNavigation:
      'Did you experience any difficulty with navigation, situational awareness, or keeping track of position and timing?',
    coreInstructor:
      'What specific feedback or observations did your flight instructor share during or after the flight?',
    coreRevision:
      'Which concepts or manoeuvres would you like to revise before your next flight?',
    wrapUp:
      'Thank you — we have a solid picture of your flight reflection across exercises, strengths, challenges, and study focus. You can add any final thought below or click "End Debrief & Generate Report" whenever you are ready.',
    ackPrefix: 'Thanks for sharing about',
    ackGeneric: 'Thanks for sharing that reflection.',
  },
  'hi-IN': {
    opening:
      'वापस स्वागत है! आइए आपकी उड़ान पर विचार करें। आज आपने कौन-से अभ्यास या मैन्यूवर किए, मुझे बताइए।',
    openingEnSubtitle:
      "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
    clarifyNav:
      'नेविगेशन के बारे में, कौन-सा हिस्सा सबसे कठिन लगा — प्री-फ्लाइट प्लानिंग, हेडिंग/ट्रैक बनाए रखना, या चेकपॉइंट और ETA अपडेट करना?',
    clarifyMet:
      'मौसम और हवा के संदर्भ में, क्या आपको METAR/TAF पढ़ने, QNH सेटिंग या क्रॉसविंड संभालने में चुनौती महसूस हुई?',
    clarifyReg:
      'एयरस्पेस और ATC नियमों में, क्या रेडियो रीडबैक, सर्किट सेपरेशन या एयरस्पेस नियमों पर अधिक ध्यान देने की जरूरत लगी?',
    clarifyProc:
      'फ्लाइट प्रक्रियाओं और चेकलिस्ट में, कहाँ जल्दबाज़ी महसूस हुई — HASELL/FREDA चेक, डाउनविंड चेक या इमरजेंसी क्रम में?',
    clarifyHand:
      'एयरक्राफ्ट हैंडलिंग में मुख्य चुनौती क्या रही — एयरस्पीड नियंत्रण, लैंडिंग फ्लेयर टाइमिंग, या रडर कोऑर्डिनेशन?',
    coreChallenge: 'आज की उड़ान का कौन-सा हिस्सा सबसे चुनौतीपूर्ण लगा?',
    coreConfident: 'ऐसी कौन-सी चीज़ थी जिसमें आपने विशेष आत्मविश्वास या सुधार महसूस किया?',
    coreProcedures: 'क्या चेकलिस्ट या मानक प्रक्रियाएँ याद रखने में कोई कठिनाई आई?',
    coreNavigation: 'क्या नेविगेशन या पोजिशन और समय का अनुमान लगाने में कोई समस्या हुई?',
    coreInstructor: 'आपके फ्लाइट इंस्ट्रक्टर ने उड़ान के दौरान या बाद में क्या प्रतिक्रिया दी?',
    coreRevision: 'अगली उड़ान से पहले आप किन विषयों को दोहराना चाहेंगे?',
    wrapUp:
      'धन्यवाद! हमने आपकी उड़ान का मुख्य विवरण समझ लिया है। आप और कुछ जोड़ सकते हैं या रिपोर्ट बनाने के लिए "End Debrief & Generate Report" दबा सकते हैं।',
    ackPrefix: 'साझा करने के लिए धन्यवाद —',
    ackGeneric: 'आपका विवरण दर्ज कर लिया गया है।',
  },
  'ta-IN': {
    opening:
      'மீண்டும் வரவேற்கிறோம்! உங்கள் விமானப் பயிற்சியைப் பற்றி சிந்திப்போம். இன்று நீங்கள் எந்தப் பயிற்சிகள் அல்லது மெனூவர்களைச் செய்தீர்கள் என்று சொல்லுங்கள்.',
    openingEnSubtitle:
      "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
    clarifyNav:
      'வழிசெலுத்தலில் (Navigation) எந்தப் பகுதி சவாலாக இருந்தது — முன்-பயண திட்டமிடல், ஹெடிங்/டிராக் பராமரிப்பு, அல்லது ETA கணக்கீடு?',
    clarifyMet:
      'வானிலை மற்றும் காற்றைப் பொறுத்தவரை, METAR/TAF வாசிப்பு, QNH அமைப்பு அல்லது கிராஸ்விண்ட் கையாளுதலில் சிரமம் இருந்ததா?',
    clarifyReg:
      'ATC மற்றும் விதிமுறைகளில், ரேடியோ ரீட்பேக், சர்க்யூட் இடைவெளி அல்லது வான்வெளி விதிகளில் கூடுதல் கவனம் தேவைப்பட்டதா?',
    clarifyProc:
      'விமான நடைமுறைகள் மற்றும் செக்லிஸ்ட்களில் எங்கே அவசரம் ஏற்பட்டது — HASELL/FREDA, டவுன்விண்ட் செக், அல்லது அவசர நிலை வரிசையா?',
    clarifyHand:
      'விமானக் கட்டுப்பாட்டில் எது முக்கிய சவாலாக இருந்தது — ஏர்ஸ்பீட் கட்டுப்பாடு, லேண்டிங் ஃபிளேர் நேரம், அல்லது ரடர் ஒருங்கிணைப்பு?',
    coreChallenge: 'இந்தப் பயிற்சியின் எந்தப் பகுதி மிகவும் சவாலாக இருந்தது?',
    coreConfident: 'நீங்கள் மிகவும் நம்பிக்கையுடன் செய்த அல்லது முன்னேற்றம் கண்ட பகுதி எது?',
    coreProcedures: 'செக்லிஸ்ட்கள் அல்லது நிலையான நடைமுறைகளை நினைவில் கொள்வதில் சிரமம் இருந்ததா?',
    coreNavigation: 'வழிசெலுத்தல் அல்லது நேரம்/திசை கண்காணிப்பில் ஏதேனும் சிரமம் ஏற்பட்டதா?',
    coreInstructor: 'உங்கள் பயிற்றுநர் (Instructor) என்ன கருத்து அல்லது ஆலோசனை வழங்கினார்?',
    coreRevision: 'அடுத்த பயிற்சிக்கு முன் எந்தக் கருத்துகளை திருப்பிப் பார்க்க விரும்புகிறீர்கள்?',
    wrapUp:
      'நன்றி! உங்கள் பயிற்சிப் பிரதிபலிப்பைப் புரிந்து கொண்டோம். மேலும் சேர்க்கலாம் அல்லது "End Debrief & Generate Report" அழுத்தலாம்.',
    ackPrefix: 'பகிர்ந்ததற்கு நன்றி —',
    ackGeneric: 'உங்கள் கருத்து பதிவு செய்யப்பட்டது.',
  },
  'te-IN': {
    opening:
      'తిరిగి స్వాగతం! మీ విమాన శిక్షణపై సమీక్షించుకుందాం. ఈ రోజు మీరు ఏ వ్యాయామాలు లేదా మాన్యూవర్లు సాధన చేశారో చెప్పండి.',
    openingEnSubtitle:
      "Welcome back! Let's reflect on your flight. Tell me which exercises or manoeuvres you practised today.",
    clarifyNav:
      'నావిగేషన్‌లో ఏ భాగం కష్టంగా అనిపించింది — ఫ్లైట్ ప్లానింగ్, హెడ్డింగ్/ట్రాక్ నిర్వహణ, లేదా ETA అంచనా వేయడం?',
    clarifyMet:
      'వాతావరణం మరియు గాలి విషయంలో METAR/TAF చదవడం, QNH సెట్టింగ్ లేదా క్రాస్‌విండ్ నియంత్రణలో ఇబ్బంది కలిగిందా?',
    clarifyReg:
      'ATC మరియు నియమాలలో రేడియో రీడ్‌బ్యాక్, సర్క్యూట్ నియమాలు లేదా ఎయిర్‌స్పేస్ నియమాలపై ఎక్కువ శ్రద్ధ అవసరమైందా?',
    clarifyProc:
      'విధానాలు మరియు చెక్‌లిస్టులలో ఎక్కడ ఒత్తిడి అనిపించింది — HASELL/FREDA, డౌన్‌విండ్ చెక్ లేదా ఎమర్జెన్సీ క్రమమా?',
    clarifyHand:
      'ఎయిర్‌క్రాఫ్ట్ హ్యాండ్లింగ్‌లో ఏది ప్రధానంగా కష్టమైంది — ఎయిర్‌స్పీడ్ నియంత్రణ, ల్యాండింగ్ ఫ్లేర్ సమయం, లేదా రడర్ సమన్వయమా?',
    coreChallenge: 'ఈ విమానంలో ఏ భాగం అత్యంత సవాలుగా అనిపించింది?',
    coreConfident: 'మీరు ఎక్కడ ఎక్కువ నమ్మకంగా లేదా మెరుగుదలగా భావించారు?',
    coreProcedures: 'చెక్‌లిస్టులు లేదా విధానాలు గుర్తుంచుకోవడంలో ఏమైనా ఇబ్బంది వచ్చిందా?',
    coreNavigation: 'నావిగేషన్ లేదా దిశ/సమయం ట్రాకింగ్‌లో ఏమైనా సమస్య కలిగిందా?',
    coreInstructor: 'మీ ఫ్లైట్ ఇన్‌స్ట్రక్టర్ ఏ అభిప్రాయం లేదా సూచన ఇచ్చారు?',
    coreRevision: 'తదుపరి ఫ్లైట్ ముందు మీరు ఏ అంశాలను పునశ్చరణ చేయాలనుకుంటున్నారు?',
    wrapUp:
      'ధన్యవాదాలు! మీ ఫ్లైట్ సమీక్ష పూర్తయింది. మరిన్ని వివరాలు జోడించవచ్చు లేదా "End Debrief & Generate Report" క్లిక్ చేయవచ్చు.',
    ackPrefix: 'పంచుకున్నందుకు ధన్యవాదాలు —',
    ackGeneric: 'మీ వివరణ నమోదు చేయబడింది.',
  },
};

export function getOpeningPrompt(language: SupportedLanguage): {
  text: string;
  englishSubtitle?: string;
} {
  const strings = LOCALIZED_STRINGS[language] ?? LOCALIZED_STRINGS['en-IN'];
  return {
    text: strings.opening,
    englishSubtitle: strings.openingEnSubtitle,
  };
}

export function detectCategoriesInText(text: string): LearningCategory[] {
  const lower = text.toLowerCase();
  const scores: { category: LearningCategory; score: number }[] = [];

  for (const category of LEARNING_CATEGORIES) {
    let score = 0;
    for (const kw of CATEGORY_KEYWORDS[category]) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = /^[a-z0-9\s/-]+$/i.test(kw)
        ? new RegExp(`\\b${escaped}\\b`, 'i')
        : new RegExp(escaped, 'i');
      if (regex.test(lower)) {
        score += kw.includes(' ') ? 2 : 1;
      }
    }
    if (score > 0) {
      scores.push({ category, score });
    }
  }

  scores.sort((a, b) => b.score - a.score);
  return scores.map((s) => s.category);
}

export function analyzeStudentTurn(text: string): {
  categories: LearningCategory[];
  signals: ExtractedTurnSignals;
} {
  const { cleaned } = normaliseTranscriptTurn(text);
  const categories = detectCategoriesInStatements(cleaned);
  const statements = segmentStatements(cleaned);

  const positives: string[] = [];
  const difficulties: string[] = [];
  const instructorMentions: string[] = [];
  const revisionIntents: string[] = [];

  for (const st of statements) {
    const classified = classifyStatement(st, 'preview', 0, text);
    if (classified.label === 'OFF_TOPIC') continue;
    if (classified.label === 'INSTRUCTOR_FEEDBACK') {
      instructorMentions.push(classified.text);
    } else if (classified.label === 'DIFFICULTY' || classified.label === 'SAFETY_FLAG') {
      difficulties.push(classified.text);
    } else if (classified.label === 'STRENGTH') {
      positives.push(classified.text);
    } else if (classified.label === 'ACTION_INTENT') {
      revisionIntents.push(classified.text);
    }
  }

  return {
    categories,
    signals: {
      positives,
      difficulties,
      instructorMentions,
      revisionIntents,
    },
  };
}

function getClarifyQuestionId(category: LearningCategory): string {
  switch (category) {
    case 'Air Navigation':
      return 'clarify-nav';
    case 'Meteorology':
      return 'clarify-met';
    case 'Air Regulations':
      return 'clarify-reg';
    case 'Flight Procedures':
      return 'clarify-proc';
    case 'Aircraft Handling':
      return 'clarify-hand';
  }
}

function getClarifyQuestionText(
  category: LearningCategory,
  language: SupportedLanguage
): string {
  const strings = LOCALIZED_STRINGS[language] ?? LOCALIZED_STRINGS['en-IN'];
  switch (category) {
    case 'Air Navigation':
      return strings.clarifyNav;
    case 'Meteorology':
      return strings.clarifyMet;
    case 'Air Regulations':
      return strings.clarifyReg;
    case 'Flight Procedures':
      return strings.clarifyProc;
    case 'Aircraft Handling':
      return strings.clarifyHand;
  }
}

export function generateNextCompanionReply(
  transcript: ConversationTurn[],
  language: SupportedLanguage,
  setupExercise: string
): { questionId: string; text: string; englishSubtitle?: string } {
  const strings = LOCALIZED_STRINGS[language] ?? LOCALIZED_STRINGS['en-IN'];
  const enStrings = LOCALIZED_STRINGS['en-IN'];

  const askedIds = new Set<string>(
    transcript.filter((t) => t.speaker === 'AI' && t.questionId).map((t) => t.questionId!)
  );

  const pipeline = processTranscriptPipeline(transcript);
  const studentTurns = pipeline.normalisedTurns.map((n) => n.turn);
  const latestTurn = studentTurns[studentTurns.length - 1];

  const difficultyCategories = new Set<LearningCategory>();
  const allCategories = new Set<LearningCategory>();
  let totalPositives = 0;
  let totalDifficulties = 0;
  let totalInstructor = 0;
  let totalRevision = 0;

  for (const st of pipeline.classifiedStatements) {
    if (st.label === 'OFF_TOPIC') continue;
    for (const c of st.categories) allCategories.add(c);
    if (st.label === 'STRENGTH') totalPositives += 1;
    if (st.label === 'DIFFICULTY' || st.label === 'SAFETY_FLAG') {
      totalDifficulties += 1;
      for (const c of st.categories) difficultyCategories.add(c);
    }
    if (st.label === 'INSTRUCTOR_FEEDBACK') totalInstructor += 1;
    if (st.label === 'ACTION_INTENT') totalRevision += 1;
  }

  // Build honest acknowledgement anchored only in what the student actually discussed
  const latestAnalysis = latestTurn ? analyzeStudentTurn(latestTurn.text) : null;
  const latestCats = latestAnalysis?.categories ?? [];
  const ack =
    latestCats.length > 0
      ? `${strings.ackPrefix} ${latestCats.slice(0, 2).join(' & ')}.`
      : strings.ackGeneric;
  const ackEn =
    latestCats.length > 0
      ? `${enStrings.ackPrefix} ${latestCats.slice(0, 2).join(' & ')}.`
      : enStrings.ackGeneric;

  // Stage G early exit: student indicated they are finished / nothing more to add
  if (pipeline.wantsFinishIntent) {
    return {
      questionId: 'wrap-up',
      text: `${ack} ${strings.wrapUp}`,
      englishSubtitle: language !== 'en-IN' ? `${ackEn} ${enStrings.wrapUp}` : undefined,
    };
  }

  // Stage B: Vague difficulty needs concrete detail
  const needsDetailTurn = pipeline.classifiedStatements.find((s) => s.needsClarification);
  if (
    needsDetailTurn &&
    !askedIds.has('clarify-detail') &&
    !pipeline.alreadyAnsweredIntent &&
    studentTurns.length < 7
  ) {
    const isIntercept = /\b(vor|radial|intercept|obs|cdi)\b/i.test(
      `${setupExercise} ${studentTurns.map((t) => t.text).join(' ')}`
    );
    const qEn = isIntercept
      ? 'What exactly happened when you tried the intercept?'
      : 'What specifically was difficult during that part?';
    return {
      questionId: 'clarify-detail',
      text: language === 'en-IN' ? qEn : `${ack} ${qEn}`,
      englishSubtitle: language !== 'en-IN' ? qEn : undefined,
    };
  }

  // Stage B2: If latest turn introduced an unclarified specific difficulty category (except Aircraft Handling which gets the dedicated contributing-factors landing prompt), ask its category follow-up
  for (const cat of latestCats) {
    if (cat === 'Aircraft Handling') continue;
    const qId = getClarifyQuestionId(cat);
    if (
      difficultyCategories.has(cat) &&
      !askedIds.has(qId) &&
      !pipeline.alreadyAnsweredIntent &&
      studentTurns.length < 7
    ) {
      const qText = getClarifyQuestionText(cat, language);
      const qTextEn = getClarifyQuestionText(cat, 'en-IN');
      return {
        questionId: qId,
        text: `${ack} ${qText}`,
        englishSubtitle: language !== 'en-IN' ? `${ackEn} ${qTextEn}` : undefined,
      };
    }
  }

  // Stage C: Student reported difficulty — ask what they think contributed before moving on
  if (
    totalDifficulties > 0 &&
    pipeline.suspectedFactors.length === 0 &&
    !askedIds.has('clarify-factors') &&
    !pipeline.alreadyAnsweredIntent &&
    studentTurns.length < 7
  ) {
    const allText = `${setupExercise} ${studentTurns.map((t) => t.text).join(' ')}`;
    const focusArea = /\b(landing|flare|roundout|touchdown|bounced|crosswind|circuit)\b/i.test(allText)
      ? 'landing'
      : /\b(vor|radial|intercept|nav|diversion)\b/i.test(allText)
      ? 'navigation'
      : 'flight';
    const qEn = `Let's focus on the ${focusArea} experience. What do you think contributed to the difficulty?`;
    return {
      questionId: 'clarify-factors',
      text: `${ack} ${qEn}`,
      englishSubtitle: language !== 'en-IN' ? `${ackEn} ${qEn}` : undefined,
    };
  }

  // Stage D: Instructor feedback recall (vague mention OR not yet shared)
  if (
    (pipeline.hasVagueInstructorMention || totalInstructor === 0) &&
    !askedIds.has('core-instructor') &&
    !pipeline.alreadyAnsweredIntent &&
    studentTurns.length < 7
  ) {
    const qEn = pipeline.hasVagueInstructorMention
      ? 'What did your instructor tell you about this?'
      : 'What feedback did your instructor give you about this?';
    return {
      questionId: 'core-instructor',
      text: language === 'en-IN' ? `${ack} ${qEn}` : `${ack} ${strings.coreInstructor}`,
      englishSubtitle: language !== 'en-IN' ? `${ackEn} ${qEn}` : undefined,
    };
  }

  // Stage E: Revision goals / action intent (never repeat if already answered)
  if (
    totalRevision === 0 &&
    !askedIds.has('core-revision') &&
    !pipeline.alreadyAnsweredIntent &&
    studentTurns.length < 7
  ) {
    const qEn =
      totalInstructor > 0
        ? "Is there anything about that feedback you'd like to understand or revise before your next lesson?"
        : enStrings.coreRevision;
    return {
      questionId: 'core-revision',
      text: language === 'en-IN' ? `${ack} ${qEn}` : `${ack} ${strings.coreRevision}`,
      englishSubtitle: language !== 'en-IN' ? `${ackEn} ${qEn}` : undefined,
    };
  }

  // Stage F: Missing core dimensions & clarify ONLY categories with reported DIFFICULTY (never jump mechanically into neutral Meteorology)
  const candidateCoreQuestions: {
    id: string;
    needed: boolean;
    text: string;
    enText: string;
  }[] = [
    {
      id: 'core-challenge',
      needed: totalDifficulties === 0,
      text: strings.coreChallenge,
      enText: enStrings.coreChallenge,
    },
    {
      id: 'core-confident',
      needed: totalPositives === 0,
      text: strings.coreConfident,
      enText: enStrings.coreConfident,
    },
  ];

  if (studentTurns.length < 7 && !pipeline.alreadyAnsweredIntent) {
    for (const q of candidateCoreQuestions) {
      if (q.needed && !askedIds.has(q.id)) {
        return {
          questionId: q.id,
          text: `${ack} ${q.text}`,
          englishSubtitle: language !== 'en-IN' ? `${ackEn} ${q.enText}` : undefined,
        };
      }
    }

    for (const cat of difficultyCategories) {
      const qId = getClarifyQuestionId(cat);
      if (!askedIds.has(qId)) {
        const qText = getClarifyQuestionText(cat, language);
        const qTextEn = getClarifyQuestionText(cat, 'en-IN');
        return {
          questionId: qId,
          text: `${ack} ${qText}`,
          englishSubtitle: language !== 'en-IN' ? `${ackEn} ${qTextEn}` : undefined,
        };
      }
    }
  }

  // Stage G: Concise wrap-up summary + ask for additions/corrections
  return {
    questionId: 'wrap-up',
    text: `${ack} ${strings.wrapUp}`,
    englishSubtitle: language !== 'en-IN' ? `${ackEn} ${enStrings.wrapUp}` : undefined,
  };
}

function extractAdditionalExercises(setupExercise: string, studentText: string): string[] {
  const exercises = new Set<string>();
  if (setupExercise.trim()) {
    exercises.add(setupExercise.trim());
  }

  for (const pattern of EXERCISE_PATTERNS) {
    const matches = studentText.match(pattern);
    if (matches) {
      for (const m of matches) {
        const clean = m.trim().replace(/^\w/, (c) => c.toUpperCase());
        const alreadyCovered = Array.from(exercises).some((existing) =>
          existing.toLowerCase().includes(clean.toLowerCase())
        );
        if (!alreadyCovered && exercises.size < 5) {
          exercises.add(clean);
        }
      }
    }
  }
  return Array.from(exercises);
}

export function generateStructuredReport(params: {
  exercise: string;
  transcript: ConversationTurn[];
  existingStudentNotes?: string;
}): {
  report: DebriefReport;
  mainCategory: LearningCategory;
  categoriesMentioned: LearningCategory[];
  safetyFlagged: boolean;
} {
  const { exercise, transcript, existingStudentNotes = '' } = params;

  const pipeline = processTranscriptPipeline(transcript);
  const whatWentWell: AttributedItem[] = [];
  const difficultiesExperienced: AttributedItem[] = [];
  const seenWellTexts = new Set<string>();
  const seenDiffTexts = new Set<string>();
  const instructorRecalls: string[] = [];
  const seenInstructorTexts = new Set<string>();
  const categoryFrequency = new Map<LearningCategory, number>();

  for (const st of pipeline.classifiedStatements) {
    if (st.label === 'OFF_TOPIC' || st.label === 'EMOTIONAL_REFLECTION') continue;
    const primaryCat = st.categories[0] ?? 'Aircraft Handling';
    const normKey = st.text.trim().toLowerCase();

    if (st.label === 'STRENGTH') {
      if (seenWellTexts.has(normKey)) continue;
      seenWellTexts.add(normKey);
      st.categories.forEach((c) => categoryFrequency.set(c, (categoryFrequency.get(c) ?? 0) + 2));
      whatWentWell.push({
        id: `ww-${st.turnId}-${whatWentWell.length + 1}`,
        text: st.text,
        cleanedText: st.text,
        rawText: st.rawText,
        source: 'STUDENT',
        sourceTurnId: st.turnId,
        sourceTurnNumber: st.turnNumber,
        category: primaryCat,
      });
    } else if (st.label === 'DIFFICULTY') {
      if (seenDiffTexts.has(normKey)) continue;
      seenDiffTexts.add(normKey);
      st.categories.forEach((c, idx) =>
        categoryFrequency.set(c, (categoryFrequency.get(c) ?? 0) + (idx === 0 ? 3 : 2))
      );
      difficultiesExperienced.push({
        id: `df-${st.turnId}-${difficultiesExperienced.length + 1}`,
        text: st.text,
        cleanedText: st.text,
        rawText: st.rawText,
        source: 'STUDENT',
        sourceTurnId: st.turnId,
        sourceTurnNumber: st.turnNumber,
        category: primaryCat,
        needsClarification: st.needsClarification,
      });
    } else if (st.label === 'INSTRUCTOR_FEEDBACK') {
      if (seenInstructorTexts.has(normKey)) continue;
      seenInstructorTexts.add(normKey);
      st.categories.forEach((c) => categoryFrequency.set(c, (categoryFrequency.get(c) ?? 0) + 1));
      instructorRecalls.push(`Turn #${st.turnNumber} (Unverified student recall): "${st.text}"`);
    } else if (st.label === 'SAFETY_FLAG') {
      if (seenDiffTexts.has(normKey)) continue;
      seenDiffTexts.add(normKey);
      st.categories.forEach((c) => categoryFrequency.set(c, (categoryFrequency.get(c) ?? 0) + 2));
      difficultiesExperienced.push({
        id: `df-${st.turnId}-${difficultiesExperienced.length + 1}`,
        text: st.text,
        cleanedText: st.text,
        rawText: st.rawText,
        source: 'STUDENT',
        sourceTurnId: st.turnId,
        sourceTurnNumber: st.turnNumber,
        category: primaryCat,
      });
    }
  }

  // Use exercise title strictly as +1 tiebreaker for primary category label (never for topic gap matching)
  for (const cat of detectCategoriesInText(exercise)) {
    categoryFrequency.set(cat, (categoryFrequency.get(cat) ?? 0) + 1);
  }

  const sortedCategories = Array.from(categoryFrequency.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([c]) => c);

  const mainCategory: LearningCategory = sortedCategories[0] ?? 'Aircraft Handling';
  const categoriesMentioned: LearningCategory[] =
    sortedCategories.length > 0 ? sortedCategories : [mainCategory];

  const allCleanedStudentText = pipeline.normalisedTurns.map((n) => n.norm.cleaned).join(' ');
  const exercisesPractised = extractAdditionalExercises(exercise, allCleanedStudentText);

  // Honest summary strictly derived from validated student strengths & difficulties
  const summaryParts: string[] = [];
  if (pipeline.normalisedTurns.length === 0) {
    summaryParts.push(
      `Debrief session created for "${exercise}". No spoken or written student reflection was entered yet.`
    );
  } else {
    summaryParts.push(
      `Student reflected on ${exercise} across ${pipeline.normalisedTurns.length} response(s).`
    );
    if (whatWentWell.length > 0) {
      summaryParts.push(
        `Reported strengths included: ${whatWentWell.map((w) => w.text).slice(0, 2).join('; ')}.`
      );
    }
    if (difficultiesExperienced.length > 0) {
      summaryParts.push(
        `Reported challenges included: ${difficultiesExperienced.map((d) => d.text).slice(0, 2).join('; ')}.`
      );
    } else {
      summaryParts.push('No specific difficulties were flagged in the student reflection.');
    }
  }

  // Build evidenced gaps & recommendations strictly from student statements (never exercise title!)
  const evidencedGaps = buildEvidencedGaps(pipeline.classifiedStatements);
  const conceptsToRevise: SuggestedTopicRef[] = buildRecommendationsForGaps(evidencedGaps);

  const potentialLearningGaps: AttributedItem[] = [];
  if (pipeline.safetyFlagged) {
    potentialLearningGaps.push({
      id: 'lg-safety-flag',
      text: 'Safety / occurrence note mentioned in student reflection — flagged for instructor attention.',
      source: 'SYSTEM',
      category: mainCategory,
      confidence: 'high',
    });
  }

  for (const gap of evidencedGaps) {
    const turnList = gap.quotedStatements.map((q) => `Turn #${q.turnNumber}`).join(', ');
    const leadQuote = gap.quotedStatements[0]?.text ?? '';
    const leadTurn = gap.quotedStatements[0]?.turnNumber;
    potentialLearningGaps.push({
      id: `lg-${potentialLearningGaps.length + 1}`,
      text: gap.needsClarification
        ? `${gap.category} — Needs clarification: "${leadQuote}" (${turnList}).`
        : `${gap.topicLabel} (${gap.category}, ${gap.confidence} confidence — ${turnList}): "${leadQuote}"`,
      cleanedText: leadQuote,
      sourceTurnNumber: leadTurn,
      topicLabel: gap.topicLabel,
      explanation: gap.explanation,
      source: 'SYSTEM',
      category: gap.category,
      confidence: gap.confidence,
      needsClarification: gap.needsClarification,
    });
  }

  const nextLessonSuggestions: AttributedItem[] = conceptsToRevise.map((topicRef, idx) => ({
    id: `nl-${idx + 1}`,
    text: `Review "${topicRef.title}" (${topicRef.category}) and complete its self-check questions before next flight.`,
    source: 'SYSTEM',
    category: topicRef.category,
  }));

  if (pipeline.hasOperationalQuestion) {
    nextLessonSuggestions.push({
      id: 'nl-operational-refusal',
      text: 'Operational/emergency questions cannot be answered by this companion — discuss directly with your flight instructor and approved aircraft manuals.',
      source: 'SYSTEM',
      category: mainCategory,
    });
  }

  const suspectedFactors = Array.from(
    new Set(pipeline.suspectedFactors.map((s) => `${s.text} (Turn #${s.turnNumber})`))
  );
  const emotionalReflections = Array.from(
    new Set(pipeline.emotionalReflections.map((s) => `${s.text} (Turn #${s.turnNumber})`))
  );

  return {
    report: {
      exercisesPractised,
      studentReflectionSummary: summaryParts.join(' '),
      whatWentWell,
      difficultiesExperienced,
      studentRecalledInstructorNotes: instructorRecalls.join(' '),
      potentialLearningGaps,
      conceptsToRevise,
      nextLessonSuggestions,
      studentOwnNotes: existingStudentNotes,
      suspectedFactors,
      emotionalReflections,
      studentResponseCount: pipeline.studentResponseCount,
    },
    mainCategory,
    categoriesMentioned,
    safetyFlagged: pipeline.safetyFlagged,
  };
}
