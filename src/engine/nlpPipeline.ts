import { STUDY_TOPICS } from '../data/studyTopics';
import {
  ConversationTurn,
  LearningCategory,
  LEARNING_CATEGORIES,
  SuggestedTopicRef,
} from '../types';

export type StatementClass =
  | 'STRENGTH'
  | 'DIFFICULTY'
  | 'UNCERTAIN'
  | 'INSTRUCTOR_FEEDBACK'
  | 'ACTION_INTENT'
  | 'FACTUAL_NARRATION'
  | 'EMOTIONAL_REFLECTION'
  | 'OFF_TOPIC'
  | 'SAFETY_FLAG';

export interface NormalisedTurnResult {
  raw: string;
  cleaned: string;
  appliedSelfCorrection: boolean;
  piiRedacted: boolean;
}

export interface ClassifiedStatement {
  text: string;
  rawText: string;
  turnId: string;
  turnNumber: number;
  label: StatementClass;
  categories: LearningCategory[];
  vagueInstructorMention: boolean;
  needsClarification: boolean;
  operationalQuestion: boolean;
  isSuspectedFactor: boolean;
}

export interface EvidencedLearningGap {
  topicId: string | null;
  topicLabel: string;
  category: LearningCategory;
  quotedStatements: { text: string; turnNumber: number }[];
  confidence: 'low' | 'medium' | 'high';
  needsClarification: boolean;
  explanation: string;
}

const ICAO_DIGIT_WORDS: Record<string, string> = {
  zero: '0',
  one: '1',
  wun: '1',
  two: '2',
  three: '3',
  tree: '3',
  four: '4',
  fower: '4',
  five: '5',
  fife: '5',
  six: '6',
  seven: '7',
  eight: '8',
  ait: '8',
  nine: '9',
  niner: '9',
};

const SPOKEN_ALTITUDE_WORDS: [RegExp, string][] = [
  [/\btwo\s+thousand\s+five\s+hundred\s+feet\b/gi, '2500 feet'],
  [/\bthree\s+thousand\s+five\s+hundred\s+feet\b/gi, '3500 feet'],
  [/\bone\s+thousand\s+five\s+hundred\s+feet\b/gi, '1500 feet'],
  [/\b(?:one|1)\s+thousand\s+feet\b/gi, '1000 feet'],
  [/\b(?:two|2)\s+thousand\s+feet\b/gi, '2000 feet'],
  [/\b(?:three|3)\s+thousand\s+feet\b/gi, '3000 feet'],
];

const HEDGING_PATTERNS: RegExp[] = [
  /\b(i\s+am\s+not\s+sure|i'm\s+not\s+sure|not\s+sure|unsure|not\s+certain)\b/i,
  /\b(i\s+think|maybe|perhaps|possibly|i\s+guess)\b/i,
  /\b(somewhat|sort\s+of|kind\s+of)\b/i,
];

const SAFETY_FLAG_PATTERNS: RegExp[] = [
  /\b(near[- ]?miss|airprox|incident|accident|collision)\b/i,
  /\b(airspace\s+(?:violation|infringement|incursion|issue|bust))\b/i,
  /\b(injur(?:y|ed)|hurt|medical\s+issue)\b/i,
  /\b(mechanical\s+(?:issue|problem|failure|fault)|engine\s+(?:rough(?:ness)?|fail(?:ed|ure)?|quit|sputter)|smoke|fire|brake\s+fail(?:ed|ure)|oil\s+pressure\s+(?:drop|low))\b/i,
  /\b(fatigu(?:e|ed)|exhausted|too\s+stressed|severe\s+stress)\b/i,
];

const EMOTIONAL_ONLY_PATTERNS: RegExp[] = [
  /\b(frustrat(ed|ing)|panick(ed|ing)?|panic|anxious|scared|upset|discouraged)\b/i,
];

const NEUTRAL_FACTUAL_PATTERNS: RegExp[] = [
  /\b(?:weather|visibility|wind)\s+(?:was|seemed)\s+(?:fine|good|ok|okay|normal|clear|calm)\b/i,
  /\b(?:checked|reviewed)\s+(?:the\s+)?(?:metar|taf|weather)\b/i,
  /\beverything\s+(?:seemed|was|looked)\s+normal\b/i,
  /\bi\s+already\s+(?:shared|told|said|mentioned)\b/i,
];

const VAGUE_SELF_BLAME_PATTERNS: RegExp[] = [
  /\b(?:the\s+)?mistake\s+(?:was|is)\s+on\s+my\s+side\b/i,
  /\bit\s+(?:was|is)\s+my\s+fault\b/i,
];

const SUSPECTED_FACTOR_PATTERNS: RegExp[] = [
  /\bi\s+think\s+it\s+was\s+(?:because|due\s+to)\b/i,
  /\b(?:contributed|caused\s+by|because\s+of|reason\s+was)\b/i,
];

const OFF_TOPIC_PATTERNS: RegExp[] = [
  /\b(fuck|shit|bitch|asshole|bastard|idiot|stupid\s+app)\b/i,
  /\b(pizza|burger|cricket|movie|netflix|homework|grocery|dinner)\b/i,
];

const OPERATIONAL_ADVICE_PATTERNS: RegExp[] = [
  /\bwhat\s+(?:should\s+i|do\s+i)\s+do\s+if\s+(?:the\s+)?engine\s+fails\b/i,
  /\bwhat\s+if\s+(?:the\s+)?engine\s+fails\b/i,
  /\b(am\s+i|is\s+it)\s+(cleared|safe|ready)\s+(to|for)\s+(fly|solo|takeoff|take\s+off|land)\b/i,
  /\b(is\s+the\s+aircraft\s+airworthy|diagnose\s+(?:this|the)\s+(?:defect|snag|fault))\b/i,
];

const DIFFICULTY_PATTERNS: RegExp[] = [
  /\bstruggl(e|ed|ing)\b/i,
  /\b(hard|harder|hardest|difficult|difficulties|difficulty|tough|tricky)\b/i,
  /\bconfus(ed|ing|ion)\b/i,
  /\b(forgot|forget|forgotten)\b/i,
  /\bmiss(ed|ing)\b/i,
  /\b(late|delayed|behind the aircraft|behind the airplane)\b/i,
  /\b(bounc(e|ed|ing)|balloon(ed|ing)?|float(ed|ing)?|overshoot|overshot|undershoot)\b/i,
  /\b(drift(ed|ing)?|unstable|uncoordinated|skidd(ed|ing)|slipp(ed|ing)|rough)\b/i,
  /\b(issues?|problems?|errors?|mistakes?|troubles?|weak(?:ness(?:es)?)?|challeng(?:e|es|ing))\b/i,
  /\b(mixed up|wrong|incorrect|opposite|reciprocal)\b/i,
  /\b(couldn't|could not|didn't|did not|wasn't|was not|weren't|failed to)\b/i,
  /\b(nervous|flustered|rush(ed|ing)?|overwhelm(ed|ing)?|overload)\b/i,
  /\b(lost\s+\d+|lost altitude|lost track|lost orientation|reverse sensing|off track|too high|too fast|too slow|too low|slightly fast|slightly high)\b/i,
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
  /\b(improv(ed|ing|ement)|better|stable|stability|consistent|reliabl(e|y)|on speed|on centerline|on centreline|punctual|prompt)\b/i,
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

const DOUBLE_NEGATION_POSITIVE: RegExp[] = [
  /\b(not|wasn't|never)\s+(bad|unhelpful|unclear|difficult|hard)\b/i,
];

const INSTRUCTOR_PATTERNS: RegExp[] = [
  /\b(instructor|fi|capt\.?|captain|sir|ma'am|madam)\b/i,
  /\b(told me|advised|pointed out|remarked|debriefed|suggested|corrected|warned|praised|commented|said i|asked me to|shared feedback)\b/i,
  /(प्रशिक्षक|सर|मैडम)/,
  /(பயிற்றுநர்|ஆசிரியர்)/,
  /(ఇన్‌స్ట్రక్టర్|గురువు)/,
];

const VAGUE_INSTRUCTOR_TAIL_PATTERNS: RegExp[] = [
  /\b(?:instructor|capt\.?|captain|sir)\b.*\b(?:shared|gave)\s+feedback\s+(?:regarding|about|on)?\.?\s*$/i,
  /\b(?:instructor|capt\.?|captain|sir)\b.*\b(?:said|told\s+me|advised)\s*(?:something|some\s+things)?\.?\s*$/i,
];

const ACTION_INTENT_PATTERNS: RegExp[] = [
  /\b(will|plan to|going to|need to|want to)\s+(?:revise|study|review|practice|practise|work on|brush up)\b/i,
  /\b(revise|revision|study|review|read up|brush up|practice|practise|prepare|next flight|next lesson|next sortie)\b/i,
  /(दोहराना|पढ़ना|अभ्यास)/,
  /(திருப்பிப் பார்க்க|படிக்க|பயிற்சி)/,
  /(పునశ్చరణ|చదవాలి|అభ్యాసం)/,
];

export const CATEGORY_KEYWORDS_EN: Record<LearningCategory, string[]> = {
  'Air Navigation': [
    'navigation', 'nav', 'cross-country', 'cross country', 'dead reckoning',
    'vor', 'ndb', 'adf', 'dme', 'obs', 'cdi', 'radial', 'radials', 'intercept',
    'intercepts', 'intercepting', 'waypoint', 'waypoints', 'checkpoint', 'checkpoints',
    'heading', 'headings', 'track', 'wind drift', 'drift', 'e6b', 'plog',
    'flight plan', 'flight planning', 'diversion', 'chart', 'map', 'eta', 'ata',
    'groundspeed', 'compass', 'deviation', 'variation', 'reverse sensing', 'route',
    '1-in-60', 'to/from', 'orientation',
    'नेविगेशन', 'दिशा', 'मार्ग', 'திசை', 'வழிசெலுத்தல்', 'నావిగేషన్', 'దిశ',
  ],
  Meteorology: [
    'weather', 'met', 'metar', 'taf', 'wind', 'crosswind', 'headwind', 'tailwind',
    'gust', 'turbulence', 'windshear', 'cloud', 'visibility', 'fog', 'haze', 'mist',
    'ceiling', 'qnh', 'qfe', 'altimeter', 'pressure', 'density altitude',
    'temperature', 'thermal', 'thunderstorm', 'cb', 'cumulonimbus', 'monsoon', 'rain',
    'मौसम', 'हवा', 'बादल', 'வானிலை', 'காற்று', 'వాతావరణం', 'గాలి',
  ],
  'Air Regulations': [
    'regulation', 'rule', 'atc', 'tower', 'ground', 'clearance', 'readback',
    'squawk', 'transponder', 'airspace', 'ctr', 'tma', 'vfr', 'vmc', 'ifr',
    'right of way', 'right-of-way', 'separation', 'notam', 'radio', 'r/t', 'rt',
    'rtf', 'phraseology', 'callsign', 'mayday', 'pan', 'overtaking', 'converging',
    'नियम', 'एटीसी', 'विमानन नियम', 'விதி', 'నియమం',
  ],
  'Flight Procedures': [
    'procedure', 'checklist', 'check list', 'check', 'briefing', 'startup', 'taxi',
    'run-up', 'runup', 'downwind', 'base', 'final', 'circuit', 'pattern',
    'bumpfich', 'bumf', 'freda', 'hasell', 'hell', 'go-around', 'go around',
    'forced landing', 'pfl', 'efato', 'engine failure', 'emergency', 'sequence',
    'memory item', 'carb heat', 'fuel selector', 'mixture', 'clearing turn',
    'प्रक्रिया', 'चेकलिस्ट', 'செயல்முறை', 'విధానం',
  ],
  'Aircraft Handling': [
    'landing', 'flare', 'roundout', 'touchdown', 'bounce', 'bounced', 'balloon',
    'ballooned', 'steep turn', 'bank', 'pitch', 'trim', 'airspeed', 'speed',
    'stall', 'slow flight', 'rudder', 'aileron', 'yoke', 'control', 'coordination',
    'slip', 'skid', 'climb', 'descent', 'altitude', 'centerline', 'centreline',
    'wing-low', 'crab', 'glidepath', 'throttle', 'flap', 'rollout', 'stability',
    'लैंडिंग', 'नियंत्रण', 'தரையிறக்கம்', 'கட்டுப்பாடு', 'ల్యాండింగ్',
  ],
};

/** Stage 1: Pure transcript turn normalisation (fillers, stutters, self-corrections, ASR glossary, ICAO numbers, PII). */
export function normaliseTranscriptTurn(rawText: string): NormalisedTurnResult {
  const raw = rawText;
  let cleaned = rawText.trim();
  let appliedSelfCorrection = false;
  let piiRedacted = false;

  // Scrub phone numbers & emails
  const withoutPhones = cleaned.replace(/\b(?:\+?91[-\s]?)?[6-9]\d{9}\b/g, '[redacted]');
  const withoutEmails = withoutPhones.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[redacted]');
  if (withoutEmails !== cleaned) {
    piiRedacted = true;
    cleaned = withoutEmails;
  }

  // Apply self-corrections ("... no wait, I meant X" or "actually, I meant X" -> keep X)
  const selfCorrectionRegex =
    /^.*?(?:\b(?:no wait|wait no|sorry|actually)[,\s]+(?:i meant|it was)\s+)(.+)$/i;
  const selfMatch = cleaned.match(selfCorrectionRegex);
  if (selfMatch && selfMatch[1]?.trim()) {
    cleaned = selfMatch[1].trim();
    appliedSelfCorrection = true;
  }

  // Fix spoken aviation abbreviations & ASR typos
  cleaned = cleaned
    .replace(/\bO\s+B\s+S\b/gi, 'OBS')
    .replace(/\bsee\s+D\s+I\b/gi, 'CDI')
    .replace(/\bC\s+D\s+I\b/gi, 'CDI')
    .replace(/\bI\s+L\s+S\b/gi, 'ILS')
    .replace(/\bA\s+T\s+C\b/gi, 'ATC')
    .replace(/\bR\s+T\s+F\b/gi, 'RTF')
    .replace(/\bQ\s+N\s+H\b/gi, 'QNH')
    .replace(/\bto[\s-]+from\s+flag\b/gi, 'TO/FROM flag')
    .replace(/\b(vor|obs|cdi|inbound|outbound|intercept(?:ing|ed|s)?)\s+radius\b/gi, '$1 radial')
    .replace(/\bradius\s+(intercept|intercepts|tracking|outbound|inbound)\b/gi, 'radial $1');

  // ICAO number phrases (e.g., "zero niner zero" -> "090", "nine zero degrees" -> "90 degrees", "two thousand five hundred feet" -> "2500 feet")
  for (const [pat, rep] of SPOKEN_ALTITUDE_WORDS) {
    cleaned = cleaned.replace(pat, rep);
  }
  const digitWordList = Object.keys(ICAO_DIGIT_WORDS).join('|');
  const tripleDigitRe = new RegExp(`\\b(${digitWordList})\\s+(${digitWordList})\\s+(${digitWordList})\\b`, 'gi');
  cleaned = cleaned.replace(tripleDigitRe, (_, a: string, b: string, c: string) => {
    return `${ICAO_DIGIT_WORDS[a.toLowerCase()]}${ICAO_DIGIT_WORDS[b.toLowerCase()]}${ICAO_DIGIT_WORDS[c.toLowerCase()]}`;
  });
  const doubleDigitDegreesRe = new RegExp(`\\b(${digitWordList})\\s+(${digitWordList})\\s+degrees\\b`, 'gi');
  cleaned = cleaned.replace(doubleDigitDegreesRe, (_, a: string, b: string) => {
    return `${ICAO_DIGIT_WORDS[a.toLowerCase()]}${ICAO_DIGIT_WORDS[b.toLowerCase()]} degrees`;
  });
  cleaned = cleaned
    .replace(/\bniner\b/gi, 'nine')
    .replace(/\bfife\b/gi, 'five')
    .replace(/\btree\b/gi, 'three');

  // Remove fillers ("uh", "um", "you know", "basically", filler "like")
  cleaned = cleaned
    .replace(/\b(uh+|um+|erm+|er+|ah+)\b/gi, ' ')
    .replace(/\b(you know|basically)\b/gi, ' ')
    .replace(/\b(also|just|was|is|like)\s+like\b/gi, '$1')
    .replace(/\blike\s+(is|was|did|got)\b/gi, '$1');

  // Collapse repeated words and 2-word stutters ("I have I got" -> "I got")
  cleaned = cleaned
    .replace(/\bI\s+have\s+I\s+got\b/gi, 'I got')
    .replace(/\b([a-z']+)\s+\1\b/gi, '$1');

  // Clean dangling whitespace & punctuation spacing
  cleaned = cleaned
    .replace(/\s+([.,!?;])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    raw,
    cleaned: cleaned || raw.trim(),
    appliedSelfCorrection,
    piiRedacted,
  };
}

/** Stage 2: Split a normalised turn into individual statements (including mixed contrast, emotional clauses & instructor clauses). */
export function segmentStatements(cleanedText: string): string[] {
  if (!cleanedText.trim()) return [];
  return cleanedText
    .split(
      /(?<=[.!?।])\s+|;\s+|,\s+(?=I\s+(?:felt|got|was)\s+(?:frustrat|panick|nervous|anxious|scared|upset|overwhelm))|\s+(?:but|however|although|though|yet)\s+|\s+and\s+(?=(?:my\s+)?(?:instructor|fi|capt\.?|captain|sir|ma'am|madam)\b)/i
    )
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
}

export function detectCategoriesInStatements(text: string): LearningCategory[] {
  const lower = text.toLowerCase();
  const scores: { category: LearningCategory; score: number }[] = [];

  for (const category of LEARNING_CATEGORIES) {
    let score = 0;
    for (const kw of CATEGORY_KEYWORDS_EN[category]) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = /^[a-z0-9\s/-]+$/i.test(kw)
        ? new RegExp(`\\b${escaped}\\b`, 'i')
        : new RegExp(escaped, 'i');
      if (regex.test(lower)) {
        score += kw.includes(' ') ? 2 : 1;
      }
    }
    if (score > 0) scores.push({ category, score });
  }

  scores.sort((a, b) => b.score - a.score);
  return scores.map((s) => s.category);
}

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(text));
}

function isSubstantiveInstructorMention(text: string): boolean {
  if (!matchesAny(text, INSTRUCTOR_PATTERNS)) return false;
  if (matchesAny(text, VAGUE_INSTRUCTOR_TAIL_PATTERNS)) return false;
  // Require at least 2 meaningful words beyond instructor noun/filler
  const stripped = text
    .replace(/\b(my|the|instructor|fi|capt\.?|captain|sir|ma'am|madam|also|like|is|was|shared|feedback|regarding|about|and)\b/gi, ' ')
    .replace(/[^a-z0-9\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0C7F]+/gi, ' ')
    .trim();
  const words = stripped.split(/\s+/).filter(Boolean);
  return words.length >= 3;
}

/** Stage 3: Pure classifier mapping one statement to exactly one StatementClass. */
export function classifyStatement(
  statement: string,
  turnId: string,
  turnNumber: number,
  rawText = statement
): ClassifiedStatement {
  const trimmed = statement.trim();
  const categories = detectCategoriesInStatements(trimmed);
  const operationalQuestion = matchesAny(trimmed, OPERATIONAL_ADVICE_PATTERNS);
  const hasSafety = matchesAny(trimmed, SAFETY_FLAG_PATTERNS);
  const hasHedging = matchesAny(trimmed, HEDGING_PATTERNS);
  const hasNegDiff = matchesAny(trimmed, NEGATED_DIFFICULTY_PATTERNS);
  const hasDiff = !hasNegDiff && matchesAny(trimmed, DIFFICULTY_PATTERNS);
  const hasDoubleNegPos = matchesAny(trimmed, DOUBLE_NEGATION_POSITIVE);
  const hasNegPos = !hasDoubleNegPos && matchesAny(trimmed, NEGATED_POSITIVE_PATTERNS);
  const hasPos = hasDoubleNegPos || (!hasNegPos && matchesAny(trimmed, POSITIVE_PATTERNS));
  const hasInstructorToken = matchesAny(trimmed, INSTRUCTOR_PATTERNS);
  const substantiveInstructor = isSubstantiveInstructorMention(trimmed);
  const vagueInstructorMention = hasInstructorToken && !substantiveInstructor;
  const hasActionIntent = matchesAny(trimmed, ACTION_INTENT_PATTERNS);
  const isNeutralFactual = matchesAny(trimmed, NEUTRAL_FACTUAL_PATTERNS);
  const isVagueSelfBlame = matchesAny(trimmed, VAGUE_SELF_BLAME_PATTERNS);
  const isEmotional = matchesAny(trimmed, EMOTIONAL_ONLY_PATTERNS);
  const isSuspectedFactor = matchesAny(trimmed, SUSPECTED_FACTOR_PATTERNS);
  const isShortVague =
    /^(fine|ok|okay|hmm+|nothing|skip|none|good)$/i.test(trimmed.replace(/[.!?]/g, '')) ||
    /\b(confused in between|that part|it was hard|as i said earlier)\b/i.test(trimmed) ||
    isVagueSelfBlame;

  let label: StatementClass = 'FACTUAL_NARRATION';

  if (matchesAny(trimmed, OFF_TOPIC_PATTERNS)) {
    label = 'OFF_TOPIC';
  } else if (hasSafety && !operationalQuestion) {
    label = 'SAFETY_FLAG';
  } else if (substantiveInstructor) {
    label = 'INSTRUCTOR_FEEDBACK';
  } else if (isVagueSelfBlame) {
    label = 'UNCERTAIN';
  } else if (isEmotional && !hasDiff && !hasPos) {
    label = 'EMOTIONAL_REFLECTION';
  } else if (isNeutralFactual && !hasDiff) {
    label = 'FACTUAL_NARRATION';
  } else if (hasDiff || hasNegPos) {
    label = 'DIFFICULTY';
  } else if (hasHedging) {
    label = isSuspectedFactor && categories.length > 0 ? 'DIFFICULTY' : 'UNCERTAIN';
  } else if (hasActionIntent && !hasPos) {
    label = 'ACTION_INTENT';
  } else if (hasPos || hasNegDiff) {
    // One-word "good" or "fine" without context is not strong positive evidence -> UNCERTAIN
    label = trimmed.split(/\s+/).length <= 2 ? 'UNCERTAIN' : 'STRENGTH';
  } else if (vagueInstructorMention) {
    label = 'FACTUAL_NARRATION';
  }

  return {
    text: trimmed,
    rawText,
    turnId,
    turnNumber,
    label,
    categories,
    vagueInstructorMention,
    needsClarification:
      (label === 'DIFFICULTY' && categories.length === 0 && (isShortVague || trimmed.split(/\s+/).length <= 8)) ||
      isVagueSelfBlame,
    operationalQuestion,
    isSuspectedFactor,
  };
}

/** Stage 4: Match ONLY cleaned student DIFFICULTY or explicit ACTION_INTENT statements (never neutral narration or exercise title). */
export function matchTopicsFromStudentStatements(
  statements: ClassifiedStatement[]
): { topicId: string; title: string; category: LearningCategory; score: number; matchedKeywords: string[] }[] {
  const difficultyStatements = statements.filter((s) => s.label === 'DIFFICULTY');
  const intentStatements = statements.filter((s) => s.label === 'ACTION_INTENT');
  if (difficultyStatements.length === 0 && intentStatements.length === 0) return [];

  const diffText = difficultyStatements.map((s) => s.text.toLowerCase()).join(' ');
  const intentText = intentStatements.map((s) => s.text.toLowerCase()).join(' ');

  const results: {
    topicId: string;
    title: string;
    category: LearningCategory;
    score: number;
    matchedKeywords: string[];
  }[] = [];

  for (const topic of STUDY_TOPICS) {
    let score = 0;
    const matchedKeywords: string[] = [];

    for (const kw of topic.keywords) {
      // Avoid generic single word "navigation" leaking unrelated nav modules when specific VOR/etc keywords exist
      if (kw.toLowerCase() === 'navigation') continue;
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const kwRegex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (kwRegex.test(diffText)) {
        score += 4;
        matchedKeywords.push(kw);
      } else if (kwRegex.test(intentText)) {
        score += 2;
        matchedKeywords.push(kw);
      }
    }

    if (score >= 4 || (score >= 2 && matchedKeywords.length >= 2)) {
      results.push({
        topicId: topic.id,
        title: topic.title,
        category: topic.category,
        score,
        matchedKeywords,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 3);
}

/** Stage 5: Build evidenced learning gaps (specific topic, quoted student turns, confidence, or needs clarification). */
export function buildEvidencedGaps(
  statements: ClassifiedStatement[]
): EvidencedLearningGap[] {
  const difficultyStatements = statements.filter((s) => s.label === 'DIFFICULTY');
  if (difficultyStatements.length === 0) return [];

  const matchedTopics = matchTopicsFromStudentStatements(
    difficultyStatements
  );

  if (matchedTopics.length === 0) {
    // Do not emit low-confidence vague items as technical learning gaps;
    // the difficulty remains recorded in difficultiesExperienced for companion follow-up.
    return [];
  }

  const gaps: EvidencedLearningGap[] = [];
  for (const matched of matchedTopics) {
    const topicObj = STUDY_TOPICS.find((t) => t.id === matched.topicId);
    const matchingTurns = difficultyStatements.filter((d) => {
      const lower = d.text.toLowerCase();
      return (
        topicObj?.keywords.some(
          (kw) => kw.toLowerCase() !== 'navigation' && new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(lower)
        ) || d.needsClarification
      );
    });

    const quotes = (matchingTurns.length > 0 ? matchingTurns : difficultyStatements).map((m) => ({
      text: m.text,
      turnNumber: m.turnNumber,
    }));

    const topicLabel =
      matched.topicId === 'nav-vor-radials'
        ? 'VOR radial intercept'
        : matched.title;

    const hasStrongScore = matched.score >= 5 || quotes.length >= 2;
    const confidence: 'low' | 'medium' | 'high' =
      quotes.length >= 3 || (quotes.length >= 2 && matched.score >= 6)
        ? 'high'
        : hasStrongScore
        ? 'medium'
        : 'low';

    // Skip low-confidence gaps if score is weak and single-turn vague
    if (confidence === 'low' && matched.score < 4) {
      continue;
    }

    const kwSummary = matched.matchedKeywords.slice(0, 3).join(', ');
    const explanation = `Identified from explicit student reflection mentioning ${kwSummary || topicLabel} (${quotes.map((q) => `Turn #${q.turnNumber}`).join(', ')}).`;

    gaps.push({
      topicId: matched.topicId,
      topicLabel,
      category: matched.category,
      quotedStatements: quotes,
      confidence,
      needsClarification: false,
      explanation,
    });
  }

  return gaps;
}

/** Stage 6: Build recommendations ONLY for student-evidenced gaps, including self-check Q&A. */
export function buildRecommendationsForGaps(
  gaps: EvidencedLearningGap[]
): SuggestedTopicRef[] {
  const seen = new Set<string>();
  const refs: SuggestedTopicRef[] = [];

  for (const gap of gaps) {
    if (!gap.topicId || seen.has(gap.topicId)) continue;
    const topic = STUDY_TOPICS.find((t) => t.id === gap.topicId);
    if (!topic) continue;
    seen.add(topic.id);

    const turnList = gap.quotedStatements.map((q) => `Turn #${q.turnNumber}`).join(', ');
    const fc = topic.flashcards[0];

    refs.push({
      topicId: topic.id,
      title: topic.title,
      category: topic.category,
      reason: `Student-evidenced learning gap in "${gap.topicLabel}" (${turnList}).`,
      studyAction: topic.keyPoints[0] ?? topic.summary,
      selfCheckQuestion: fc?.front,
      selfCheckAnswer: fc?.back,
      source: 'SYSTEM',
    });
  }

  return refs;
}

export function processTranscriptPipeline(transcript: ConversationTurn[]): {
  normalisedTurns: { turn: ConversationTurn; turnNumber: number; norm: NormalisedTurnResult }[];
  classifiedStatements: ClassifiedStatement[];
  suspectedFactors: ClassifiedStatement[];
  emotionalReflections: ClassifiedStatement[];
  studentResponseCount: number;
  safetyFlagged: boolean;
  hasVagueInstructorMention: boolean;
  hasOperationalQuestion: boolean;
  alreadyAnsweredIntent: boolean;
  wantsFinishIntent: boolean;
} {
  // Deduplicate by turn id and collapse identical consecutive non-empty student turns
  const seenTurnIds = new Set<string>();
  const studentTurns: { turn: ConversationTurn; turnNumber: number }[] = [];
  let prevCleanedLower = '';
  transcript.forEach((turn, idx) => {
    if (turn.speaker !== 'STUDENT') return;
    const trimmed = turn.text.trim();
    if (!trimmed) return;
    if (turn.id && seenTurnIds.has(turn.id)) return;
    if (turn.id) seenTurnIds.add(turn.id);
    const normLower = trimmed.toLowerCase();
    if (normLower === prevCleanedLower) return;
    prevCleanedLower = normLower;
    studentTurns.push({ turn, turnNumber: idx + 1 });
  });

  const normalisedTurns = studentTurns.map(({ turn, turnNumber }) => ({
    turn,
    turnNumber,
    norm: normaliseTranscriptTurn(turn.text),
  }));

  let rawStatements: ClassifiedStatement[] = [];
  for (const { turn, turnNumber, norm } of normalisedTurns) {
    const parts = segmentStatements(norm.cleaned);
    for (const part of parts) {
      rawStatements.push(classifyStatement(part, turn.id, turnNumber, norm.raw));
    }
  }

  // Handle contradictions across turns: if a later turn reports DIFFICULTY in the same category as an earlier STRENGTH, later turn wins
  const laterDiffCategories = new Set<LearningCategory>();
  const resolvedDescending: ClassifiedStatement[] = [];
  for (let i = rawStatements.length - 1; i >= 0; i--) {
    const st = rawStatements[i];
    if (st.label === 'DIFFICULTY') {
      st.categories.forEach((c) => laterDiffCategories.add(c));
      resolvedDescending.push(st);
    } else if (
      st.label === 'STRENGTH' &&
      st.categories.some((c) => laterDiffCategories.has(c))
    ) {
      // Dropped from report strengths due to later contradiction (preserved in transcript audit trail)
      continue;
    } else {
      resolvedDescending.push(st);
    }
  }
  const classifiedStatements = resolvedDescending.reverse();

  const suspectedFactors = classifiedStatements.filter((s) => s.isSuspectedFactor);
  const emotionalReflections = classifiedStatements.filter(
    (s) => s.label === 'EMOTIONAL_REFLECTION'
  );
  const allStudentLower = normalisedTurns.map((t) => t.norm.cleaned.toLowerCase()).join(' ');
  const lastStudentLower =
    normalisedTurns.length > 0
      ? normalisedTurns[normalisedTurns.length - 1].norm.cleaned.toLowerCase()
      : '';
  const alreadyAnsweredIntent =
    /\b(i\s+already\s+(?:told|said|shared|mentioned|answered|explained)|already\s+(?:told|shared|covered)|same\s+as\s+before)\b/i.test(
      lastStudentLower
    );
  const wantsFinishIntent =
    /\b(done|finish|wrap\s*up|that'?s\s+all|nothing\s+(?:else|more)|no\s+more|skip)\b/i.test(
      lastStudentLower
    ) || /\b(?:nothing\s+to\s+add|ready\s+for\s+report)\b/i.test(allStudentLower);

  return {
    normalisedTurns,
    classifiedStatements,
    suspectedFactors,
    emotionalReflections,
    studentResponseCount: normalisedTurns.length,
    safetyFlagged: classifiedStatements.some((s) => s.label === 'SAFETY_FLAG'),
    hasVagueInstructorMention: classifiedStatements.some((s) => s.vagueInstructorMention),
    hasOperationalQuestion: classifiedStatements.some((s) => s.operationalQuestion),
    alreadyAnsweredIntent,
    wantsFinishIntent,
  };
}
