import { STUDY_TOPICS } from '../data/studyTopics';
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
    'landing',
    'flare',
    'roundout',
    'touchdown',
    'bounce',
    'bounced',
    'balloon',
    'ballooned',
    'steep turn',
    'bank',
    'pitch',
    'trim',
    'airspeed',
    'speed',
    'stall',
    'slow flight',
    'rudder',
    'aileron',
    'yoke',
    'control',
    'coordination',
    'slip',
    'skid',
    'climb',
    'descent',
    'altitude',
    'centerline',
    'centreline',
    'wing-low',
    'crab',
    'glidepath',
    'throttle',
    'flap',
    'rollout',
    'लैंडिंग',
    'नियंत्रण',
    'தரையிறக்கம்',
    'கட்டுப்பாடு',
    'ల్యాండింగ్',
  ],
};

const DIFFICULTY_PATTERNS: RegExp[] = [
  /\bstruggl(e|ed|ing)\b/i,
  /\b(hard|harder|hardest|difficult|difficulties|difficulty|tough|tricky)\b/i,
  /\bconfus(ed|ing|ion)\b/i,
  /\b(forgot|forget|forgotten)\b/i,
  /\bmiss(ed|ing)\b/i,
  /\b(late|delayed|behind the aircraft|behind the airplane)\b/i,
  /\b(bounc(e|ed|ing)|balloon(ed|ing)?|float(ed|ing)?|overshoot|overshot|undershoot)\b/i,
  /\b(drift(ed|ing)?|unstable|uncoordinated|skidd(ed|ing)|slipp(ed|ing))\b/i,
  /\b(issues?|problems?|errors?|mistakes?|troubles?|weak(?:ness(?:es)?)?|challeng(?:e|es|ing))\b/i,
  /\b(mixed up|wrong|incorrect|opposite|reciprocal)\b/i,
  /\b(couldn't|could not|didn't|did not|wasn't|was not|weren't|failed to)\b/i,
  /\b(nervous|flustered|rush(ed|ing)?|overwhelm(ed|ing)?|overload)\b/i,
  /\b(lost\s+\d+|lost altitude|lost track|reverse sensing|off track|too high|too fast|too slow|too low|slightly fast|slightly high)\b/i,
  /\b(needed? extra (effort|focus|time|work)|took (extra|more|some) (effort|time)|need to improve|needs work)\b/i,
  /(मुश्किल|कठिन|भूल|गलती|दिक्कत)/,
  /(கடினம்|மறந்து|தவறு)/,
  /(కష్టం|మర్చిపోయాను|తప్పు)/,
];

const NEGATED_DIFFICULTY_PATTERNS: RegExp[] = [
  /\bno\s+(problem|problems|issue|issues|difficulty|difficulties|trouble|mistake|mistakes)\b/i,
  /\bwithout\s+(any\s+)?(problem|issue|difficulty|trouble)\b/i,
  /\bnot\s+(difficult|hard|bad|confusing|an issue)\b/i,
  /\bnothing\s+(went wrong|was difficult|was hard)\b/i,
];

const POSITIVE_PATTERNS: RegExp[] = [
  /\b(went well|felt good|felt great|felt confident|felt steady|felt comfortable|felt smooth)\b/i,
  /\b(confident|smooth|smoother|smoothest|good|great|accurate|accurately|steady|comfortable|controlled|clean|cleanly)\b/i,
  /\b(improv(ed|ing|ement)|better|stable|consistent|reliabl(e|y)|on speed|on centerline|on centreline|punctual|prompt)\b/i,
  /\b(nailed|handled well|kept up|managed well|sorted|under control)\b/i,
  /(अच्छा|बढ़िया|आत्मविश्वास|सही)/,
  /(நன்றாக|நம்பிக்கை|சிறப்பாக)/,
  /(బాగా|నమ్మకం|మంచిగా)/,
];

const NEGATED_POSITIVE_PATTERNS: RegExp[] = [
  /\bnot\s+(smooth|good|great|confident|steady|clean|accurate|comfortable|easy|stable)\b/i,
  /\bwasn't\s+(smooth|good|confident|steady|clean|stable)\b/i,
  /\bcould\s+(be|have been)\s+(better|smoother|cleaner)\b/i,
];

const INSTRUCTOR_PATTERNS: RegExp[] = [
  /\b(instructor|fi|capt\.?|captain|sir|ma'am|madam)\b/i,
  /\b(told me|advised|pointed out|remarked|debriefed|suggested|corrected|warned|praised|commented|said i|asked me to)\b/i,
  /(प्रशिक्षक|सर|मैडम)/,
  /(பயிற்றுநர்|ஆசிரியர்)/,
  /(ఇన్‌స్ట్రక్టర్|గురువు)/,
];

const REVISION_PATTERNS: RegExp[] = [
  /\b(revise|revision|study|review|read up|brush up|practice|practise|prepare|next flight|next lesson|next sortie|focus on|work on)\b/i,
  /(दोहराना|पढ़ना|अभ्यास)/,
  /(திருப்பிப் பார்க்க|படிக்க|பயிற்சி)/,
  /(పునశ్చరణ|చదవాలి|అభ్యాసం)/,
];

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

function splitIntoClauses(text: string): string[] {
  return text
    .split(/(?<=[.!?।])\s+|;\s+|\s+(?:but|however|although|though|yet)\s+/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 3);
}

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(text));
}

export function analyzeStudentTurn(text: string): {
  categories: LearningCategory[];
  signals: ExtractedTurnSignals;
} {
  const categories = detectCategoriesInText(text);
  const clauses = splitIntoClauses(text);

  const positives: string[] = [];
  const difficulties: string[] = [];
  const instructorMentions: string[] = [];
  const revisionIntents: string[] = [];

  for (const clause of clauses) {
    const hasNegDiff = matchesAny(clause, NEGATED_DIFFICULTY_PATTERNS);
    const hasDiff = !hasNegDiff && matchesAny(clause, DIFFICULTY_PATTERNS);
    const hasNegPos = matchesAny(clause, NEGATED_POSITIVE_PATTERNS);
    const hasPos = !hasNegPos && matchesAny(clause, POSITIVE_PATTERNS);
    const hasInstructor = matchesAny(clause, INSTRUCTOR_PATTERNS);
    const hasRevision = matchesAny(clause, REVISION_PATTERNS);

    if (hasInstructor) {
      instructorMentions.push(clause);
    }
    if (hasDiff || hasNegPos) {
      difficulties.push(clause);
    } else if (hasPos || hasNegDiff) {
      positives.push(clause);
    }
    if (hasRevision) {
      revisionIntents.push(clause);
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

  const studentTurns = transcript.filter((t) => t.speaker === 'STUDENT');
  const latestTurn = studentTurns[studentTurns.length - 1];

  const allCategories = new Set<LearningCategory>();
  let totalPositives = 0;
  let totalDifficulties = 0;
  let totalInstructor = 0;
  let totalRevision = 0;

  for (const turn of studentTurns) {
    const analysis = analyzeStudentTurn(turn.text);
    for (const c of analysis.categories) allCategories.add(c);
    totalPositives += analysis.signals.positives.length;
    totalDifficulties += analysis.signals.difficulties.length;
    totalInstructor += analysis.signals.instructorMentions.length;
    totalRevision += analysis.signals.revisionIntents.length;
  }

  // Build honest acknowledgement anchored only in what the student actually mentioned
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

  // 1. Contextual category follow-up if the latest turn introduced/highlighted an unclarified category
  for (const cat of latestCats) {
    const qId = getClarifyQuestionId(cat);
    if (!askedIds.has(qId) && studentTurns.length < 6) {
      const qText = getClarifyQuestionText(cat, language);
      const qTextEn = getClarifyQuestionText(cat, 'en-IN');
      return {
        questionId: qId,
        text: `${ack} ${qText}`,
        englishSubtitle: language !== 'en-IN' ? `${ackEn} ${qTextEn}` : undefined,
      };
    }
  }

  // 2. Missing core reflection dimensions (no repeated questions)
  const setupCats = detectCategoriesInText(setupExercise);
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
    {
      id: 'core-procedures',
      needed: !allCategories.has('Flight Procedures') && setupCats.includes('Flight Procedures'),
      text: strings.coreProcedures,
      enText: enStrings.coreProcedures,
    },
    {
      id: 'core-navigation',
      needed: !allCategories.has('Air Navigation') && setupCats.includes('Air Navigation'),
      text: strings.coreNavigation,
      enText: enStrings.coreNavigation,
    },
    {
      id: 'core-instructor',
      needed: totalInstructor === 0,
      text: strings.coreInstructor,
      enText: enStrings.coreInstructor,
    },
    {
      id: 'core-revision',
      needed: totalRevision === 0,
      text: strings.coreRevision,
      enText: enStrings.coreRevision,
    },
  ];

  if (studentTurns.length < 6) {
    for (const q of candidateCoreQuestions) {
      if (q.needed && !askedIds.has(q.id)) {
        return {
          questionId: q.id,
          text: `${ack} ${q.text}`,
          englishSubtitle: language !== 'en-IN' ? `${ackEn} ${q.enText}` : undefined,
        };
      }
    }

    // Fallback: clarify any unclarified detected category before wrapping up
    for (const cat of allCategories) {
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

  return {
    questionId: 'wrap-up',
    text: `${ack} ${strings.wrapUp}`,
    englishSubtitle: language !== 'en-IN' ? `${ackEn} ${enStrings.wrapUp}` : undefined,
  };
}

function matchTopicsToStudentInput(
  difficultiesText: string,
  allStudentText: string,
  categoriesDetected: LearningCategory[],
  setupExercise: string
): SuggestedTopicRef[] {
  const difficultyLower = difficultiesText.toLowerCase();
  const fullLower = `${setupExercise} ${allStudentText}`.toLowerCase();

  const scored = STUDY_TOPICS.map((topic) => {
    let score = 0;
    const matchedInDiff: string[] = [];
    const matchedInFull: string[] = [];

    for (const kw of topic.keywords) {
      if (difficultyLower.includes(kw.toLowerCase())) {
        score += 4;
        matchedInDiff.push(kw);
      } else if (fullLower.includes(kw.toLowerCase())) {
        score += 2;
        matchedInFull.push(kw);
      }
    }

    if (categoriesDetected.includes(topic.category)) {
      score += 1;
    }

    return { topic, score, matchedInDiff, matchedInFull };
  })
    .filter((entry) => entry.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return scored.map(({ topic, matchedInDiff, matchedInFull }) => {
    const reason =
      matchedInDiff.length > 0
        ? `Suggested because student reflection mentioned "${matchedInDiff.slice(0, 2).join(', ')}" as a challenge.`
        : matchedInFull.length > 0
          ? `Suggested because flight debrief covered "${matchedInFull.slice(0, 2).join(', ')}".`
          : `Suggested from ${topic.category} focus in this sortie.`;

    return {
      topicId: topic.id,
      title: topic.title,
      category: topic.category,
      reason,
      source: 'SYSTEM',
    };
  });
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
} {
  const { exercise, transcript, existingStudentNotes = '' } = params;

  const studentTurnsWithIndex = transcript
    .map((t, index) => ({ turn: t, turnNumber: index + 1 }))
    .filter((item) => item.turn.speaker === 'STUDENT');

  const whatWentWell: AttributedItem[] = [];
  const difficultiesExperienced: AttributedItem[] = [];
  const instructorRecalls: string[] = [];
  const categoryFrequency = new Map<LearningCategory, number>();

  for (const cat of detectCategoriesInText(exercise)) {
    categoryFrequency.set(cat, (categoryFrequency.get(cat) ?? 0) + 1);
  }

  const allStudentText = studentTurnsWithIndex.map((s) => s.turn.text).join(' ');

  for (const { turn, turnNumber } of studentTurnsWithIndex) {
    const analysis = analyzeStudentTurn(turn.text);
    const primaryTurnCat = analysis.categories[0] ?? detectCategoriesInText(exercise)[0] ?? 'Aircraft Handling';

    for (const c of analysis.categories) {
      categoryFrequency.set(c, (categoryFrequency.get(c) ?? 0) + 2);
    }

    for (const pos of analysis.signals.positives) {
      const clauseCat = detectCategoriesInText(pos)[0] ?? primaryTurnCat;
      whatWentWell.push({
        id: `ww-${turn.id}-${whatWentWell.length + 1}`,
        text: pos,
        source: 'STUDENT',
        sourceTurnId: turn.id,
        sourceTurnNumber: turnNumber,
        category: clauseCat,
      });
    }

    for (const diff of analysis.signals.difficulties) {
      const clauseCat = detectCategoriesInText(diff)[0] ?? primaryTurnCat;
      categoryFrequency.set(clauseCat, (categoryFrequency.get(clauseCat) ?? 0) + 2);
      difficultiesExperienced.push({
        id: `df-${turn.id}-${difficultiesExperienced.length + 1}`,
        text: diff,
        source: 'STUDENT',
        sourceTurnId: turn.id,
        sourceTurnNumber: turnNumber,
        category: clauseCat,
      });
    }

    for (const instNote of analysis.signals.instructorMentions) {
      instructorRecalls.push(`Turn #${turnNumber}: "${instNote}"`);
    }
  }

  const sortedCategories = Array.from(categoryFrequency.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([c]) => c);

  const mainCategory: LearningCategory = sortedCategories[0] ?? 'Aircraft Handling';
  const categoriesMentioned: LearningCategory[] =
    sortedCategories.length > 0 ? sortedCategories : [mainCategory];

  const exercisesPractised = extractAdditionalExercises(exercise, allStudentText);

  // Honest summary strictly derived from student inputs
  const summaryParts: string[] = [];
  if (studentTurnsWithIndex.length === 0) {
    summaryParts.push(
      `Debrief session created for "${exercise}". No spoken or written student reflection was entered yet.`
    );
  } else {
    summaryParts.push(`Student reflected on ${exercise} across ${studentTurnsWithIndex.length} response(s).`);
    if (whatWentWell.length > 0) {
      summaryParts.push(`Reported strengths included: ${whatWentWell.map((w) => w.text).slice(0, 2).join('; ')}.`);
    }
    if (difficultiesExperienced.length > 0) {
      summaryParts.push(
        `Reported challenges included: ${difficultiesExperienced.map((d) => d.text).slice(0, 2).join('; ')}.`
      );
    } else {
      summaryParts.push('No specific difficulties were flagged in the student reflection.');
    }
  }

  const difficultiesJoined = difficultiesExperienced.map((d) => d.text).join(' ');
  const conceptsToRevise = matchTopicsToStudentInput(
    difficultiesJoined,
    allStudentText,
    categoriesMentioned,
    exercise
  );

  // Build transparent rule-based potential learning gaps
  const potentialLearningGaps: AttributedItem[] = [];
  const gapCategoriesSeen = new Set<LearningCategory>();

  for (const diff of difficultiesExperienced) {
    const cat = diff.category ?? mainCategory;
    if (!gapCategoriesSeen.has(cat)) {
      gapCategoriesSeen.add(cat);
      potentialLearningGaps.push({
        id: `lg-${potentialLearningGaps.length + 1}`,
        text: `${cat}: student reported "${diff.text}" (Turn #${diff.sourceTurnNumber ?? '?'}). Review underlying principles before next flight.`,
        source: 'SYSTEM',
        category: cat,
      });
    }
  }

  // System-generated next-lesson preparation suggestions tied to matched topics
  const nextLessonSuggestions: AttributedItem[] = conceptsToRevise.map((topicRef, idx) => ({
    id: `nl-${idx + 1}`,
    text: `Review "${topicRef.title}" (${topicRef.category}) and practise key flashcards prior to pre-flight briefing.`,
    source: 'SYSTEM',
    category: topicRef.category,
  }));

  if (nextLessonSuggestions.length === 0 && studentTurnsWithIndex.length > 0) {
    nextLessonSuggestions.push({
      id: 'nl-default',
      text: `Confirm pre-flight study checklist for ${mainCategory} with your instructor before the next sortie.`,
      source: 'SYSTEM',
      category: mainCategory,
    });
  }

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
    },
    mainCategory,
    categoriesMentioned,
  };
}
