import { StudyTopic } from '../types';

export const STUDY_TOPICS: StudyTopic[] = [
  // ======================== AIR NAVIGATION ========================
  {
    id: 'nav-dead-reckoning',
    category: 'Air Navigation',
    title: 'Dead Reckoning & Wind Drift Triangle',
    difficultyLevel: 'Foundational',
    estimatedMinutes: 12,
    summary:
      'Understanding true track, heading corrections for crosswind drift, and maintaining situational awareness between visual checkpoints.',
    explanation:
      'Dead reckoning (DR) estimates your aircraft position using a known starting point, true airspeed, wind vector, heading flown, and elapsed time. Because winds aloft shift your track over the ground, pilots apply a wind correction angle (WCA) into the wind to stay on the desired track. Regular map-to-ground correlation at planned checkpoints helps catch heading or wind changes early.',
    keyPoints: [
      'Always turn the nose into the wind to counter drift (wind from left -> steer left of track).',
      'Use the 1-in-60 mental rule of thumb to estimate track error angle and closing correction.',
      'Cross-check your direction indicator (DI) against the magnetic compass regularly during cruise.',
      'Mark clear visual features along your route (rivers, railway junctions, highways, lakes) before departure.',
    ],
    keywords: [
      'drift',
      'wind correction',
      'heading',
      'track',
      'dead reckoning',
      '1-in-60',
      'compass',
      'deviation',
      'variation',
      'waypoint',
      'checkpoint',
      'map reading',
      'navigation',
    ],
    flashcards: [
      {
        id: 'fc-nav-dr-1',
        front: 'If your desired track is 090° and a crosswind blows from the south (180°), which way do you adjust your heading?',
        back: 'Turn into the wind toward the south — steer right of track (e.g., 098° depending on wind speed) so ground track stays 090°.',
      },
      {
        id: 'fc-nav-dr-2',
        front: 'How do you apply the 1-in-60 rule if you are 2 NM off track after flying 30 NM?',
        back: 'Track error angle ≈ (2 / 30) × 60 = 4°. Turn 4° to parallel the track, plus an additional closing angle (e.g., another 4°) to regain track.',
      },
    ],
  },
  {
    id: 'nav-flight-planning',
    category: 'Air Navigation',
    title: 'Cross-Country Flight Planning & ETA Checks',
    difficultyLevel: 'Intermediate',
    estimatedMinutes: 15,
    summary:
      'Structuring a navigation log, calculating groundspeed and estimated time of arrival (ETA), and managing fuel reserves cleanly.',
    explanation:
      'Solid cross-country performance starts on the ground with an uncluttered navigation log (PLOG). Breaking a route into manageable legs with clear turning points helps you quickly spot groundspeed changes. In flight, logging actual time over each checkpoint (ATA) and comparing against ETA tells you immediately whether headwinds or tailwinds differ from forecast.',
    keyPoints: [
      'Record planned heading, altitude, safe altitude (MSA), leg distance, EET, and fuel remaining on your flight log.',
      'Recalculate revised ETAs whenever checkpoint timings show actual groundspeed differs noticeably from planned.',
      'Pre-select frequencies (VHF nav/comm) for upcoming sectors before leaving a quiet cruise phase.',
      'Always identify clear diversion airfields and minimum safe altitudes along each leg.',
    ],
    keywords: [
      'flight planning',
      'plog',
      'cross-country',
      'cross country',
      'eta',
      'groundspeed',
      'e6b',
      'fuel',
      'diversion',
      'chart',
      'route',
      'timing',
      'nav log',
    ],
    flashcards: [
      {
        id: 'fc-nav-fp-1',
        front: 'Why is recording Actual Time of Arrival (ATA) at early checkpoints so valuable?',
        back: 'Comparing ATA against planned ETA immediately reveals unforecast headwinds or tailwinds, letting you recalculate groundspeed and fuel endurance accurately.',
      },
      {
        id: 'fc-nav-fp-2',
        front: 'What four items should you verify before accepting a diversion in flight?',
        back: '1) New track & heading, 2) Distance & revised time/fuel required, 3) Minimum safe altitude along the new route, and 4) Destination weather & airfield info.',
      },
    ],
  },
  {
    id: 'nav-vor-radials',
    category: 'Air Navigation',
    title: 'VOR Radial Orientation & Intercepts',
    difficultyLevel: 'Intermediate',
    estimatedMinutes: 14,
    summary:
      'Clarifying TO/FROM flag logic, interpreting CDI deflection, and executing clean radial intercepts without reverse sensing.',
    explanation:
      'A VOR radial is always defined as a magnetic bearing FROM the station. To avoid reverse sensing on a standard Omni-Bearing Selector (OBS), always dial the desired direction of flight (outbound radial when flying away, or reciprocal course when flying TO the station) and verify the TO/FROM flag agrees with your intention.',
    keyPoints: [
      'Radials radiate outward FROM the VOR station (e.g., the 270° radial lies due west of the station).',
      'To fly inbound along the 270° radial toward the station, set 090° on the OBS so the TO flag shows.',
      'Full-scale CDI deflection typically represents 10° off course (2° per dot on a 5-dot indicator).',
      'Follow the needle when OBS is set to your approximate heading; check station Morse ident audio before trusting any indication.',
    ],
    keywords: [
      'vor',
      'radial',
      'obs',
      'cdi',
      'to/from',
      'intercept',
      'ndb',
      'adf',
      'dme',
      'bearing',
      'tracking',
    ],
    flashcards: [
      {
        id: 'fc-nav-vor-1',
        front: 'You are south of a VOR station (on the 180° radial) and want to fly directly TO the station. What should you set on the OBS?',
        back: 'Set 360° (North) with a TO indication. The CDI needle will then sense left/right normally.',
      },
      {
        id: 'fc-nav-vor-2',
        front: 'What must you confirm before using any VOR or NDB for navigation?',
        back: 'Verify the station audio Morse identifier (and ensure no OFF/NAV warning flag is showing).',
      },
    ],
  },

  // ======================== METEOROLOGY ========================
  {
    id: 'met-crosswind',
    category: 'Meteorology',
    title: 'Surface Wind, Crosswind Component & Gusts',
    difficultyLevel: 'Foundational',
    estimatedMinutes: 10,
    summary:
      'Estimating crosswind vs headwind components quickly in your head and anticipating gust and windshear behaviour near the surface.',
    explanation:
      'Surface winds interact with friction, terrain, and buildings, causing lower wind speeds and slightly backed directions compared to winds at 2,000 ft. Understanding how runway angle relates to wind direction helps you prepare the right aileron and rudder inputs well before turning final. Gusty conditions require disciplined airspeed margins per your aircraft handbook and instructor guidance.',
    keyPoints: [
      'Clock-code mental rule: 30° off runway ≈ 50% crosswind, 45° ≈ 70%, 60° ≈ 85%, 90° ≈ 100%.',
      'Remember wind direction is always reported as where the wind is blowing FROM.',
      'Surface wind reports in ATIS/tower are magnetic; METAR printed winds are true.',
      'Watch for mechanical turbulence and windshear when strong winds flow over hangars or tree lines.',
    ],
    keywords: [
      'wind',
      'crosswind',
      'headwind',
      'tailwind',
      'gust',
      'turbulence',
      'windshear',
      'atis',
      'runway wind',
    ],
    flashcards: [
      {
        id: 'fc-met-cw-1',
        front: 'Runway 27 is in use and Tower reports wind 300° at 16 knots. Roughly what is the crosswind component?',
        back: 'Wind is 30° off the runway heading (300° - 270°). Sin(30°) = 0.5, so crosswind is approximately 8 knots from the right.',
      },
      {
        id: 'fc-met-cw-2',
        front: 'How do printed METAR wind directions differ from spoken Tower/ATIS wind directions?',
        back: 'Printed METAR winds are referenced to True North; spoken ATC/ATIS winds are referenced to Magnetic North.',
      },
    ],
  },
  {
    id: 'met-metar-taf',
    category: 'Meteorology',
    title: 'Decoding METAR & TAF Weather Reports',
    difficultyLevel: 'Foundational',
    estimatedMinutes: 12,
    summary:
      'Reading station weather observations (METAR) and aerodrome forecasts (TAF) for cloud base, visibility, haze, and convective warnings.',
    explanation:
      'METARs describe observed weather at an aerodrome at a specific UTC time, while TAFs forecast expected weather over a multi-hour window. Across Indian flying schools, pre-monsoon haze, afternoon convective build-up (CB/TCU), and morning radiation fog can rapidly lower visibility or ceiling—checking trends like BECMG and TEMPO ensures you do not get caught by deteriorating weather.',
    keyPoints: [
      'Cloud bases in METAR/TAF are reported in hundreds of feet Above Aerodrome Level (e.g., SCT025 = scattered at 2,500 ft AAL).',
      'BKN (5–7 oktas) and OVC (8 oktas) constitute an official cloud ceiling.',
      'HZ (haze), BR (mist, vis 1,000–5,000 m), FG (fog, vis < 1,000 m), and TS (thunderstorm) require early briefing review.',
      'Pay special attention to TEMPO (temporary fluctuations < 1 hour) and CB (cumulonimbus) groups in TAFs.',
    ],
    keywords: [
      'metar',
      'taf',
      'weather',
      'visibility',
      'cloud',
      'ceiling',
      'fog',
      'haze',
      'thunderstorm',
      'cb',
      'cumulonimbus',
      'monsoon',
      'rain',
    ],
    flashcards: [
      {
        id: 'fc-met-mt-1',
        front: 'In a METAR, what does "FEW020 SCT040 BKN080" tell you about the cloud ceiling?',
        back: 'The ceiling is 8,000 ft AAL (BKN080), because only BKN (5–7 oktas) or OVC (8 oktas) define a ceiling.',
      },
      {
        id: 'fc-met-mt-2',
        front: 'What is the visibility distinction between Mist (BR) and Fog (FG)?',
        back: 'Fog (FG) is reported when visibility is less than 1,000 metres; Mist (BR) is reported for 1,000 to 5,000 metres.',
      },
    ],
  },
  {
    id: 'met-altimetry',
    category: 'Meteorology',
    title: 'Altimetry (QNH, QFE) & Density Altitude Effects',
    difficultyLevel: 'Intermediate',
    estimatedMinutes: 13,
    summary:
      'Understanding pressure setting transitions, high-to-low pressure hazards, and how high Indian summer temperatures affect climb performance.',
    explanation:
      'An altimeter is essentially a sensitive barometer calibrated to a standard atmosphere. Setting local QNH reads altitude above mean sea level (AMSL), QFE reads height above the airfield, and 1013.2 hPa (QNE) reads Flight Levels above transition altitude. Meanwhile, hot temperatures and high humidity increase density altitude, reducing engine power, propeller thrust, and lift—requiring longer takeoff rolls and shallower climbs.',
    keyPoints: [
      '"High to Low, Look Out Below": flying toward lower pressure or colder air causes true altitude to be lower than indicated.',
      '1 hPa pressure change corresponds to roughly 27–30 ft of altitude change near sea level.',
      'High temperature + high elevation + high humidity = high density altitude -> reduced climb and takeoff performance.',
      'Confirm altimeter subscale QNH readback carefully with ATC during approach and departure.',
    ],
    keywords: [
      'qnh',
      'qfe',
      'altimeter',
      'pressure',
      'altitude',
      'density altitude',
      'temperature',
      'thermal',
      '1013',
      'flight level',
    ],
    flashcards: [
      {
        id: 'fc-met-alt-1',
        front: 'If you fly into an area of lower atmospheric pressure without resetting your altimeter QNH, is your aircraft higher or lower than indicated?',
        back: 'Lower than indicated ("High to Low, Look Out Below").',
      },
      {
        id: 'fc-met-alt-2',
        front: 'How do high ambient temperatures during summer afternoons affect takeoff distance?',
        back: 'Higher temperatures increase density altitude (less dense air), reducing engine power, prop efficiency, and wing lift, which increases required takeoff distance.',
      },
    ],
  },

  // ======================== AIR REGULATIONS ========================
  {
    id: 'reg-circuit-right-of-way',
    category: 'Air Regulations',
    title: 'Aerodrome Circuit Rules & Right-of-Way Principles',
    difficultyLevel: 'Foundational',
    estimatedMinutes: 10,
    summary:
      'Standard traffic pattern entry, maintaining visual separation, and fundamental right-of-way priority rules for student pilots.',
    explanation:
      'Consistent circuit discipline keeps multiple training aircraft safely separated around busy flying school airfields. Standard traffic circuits use left-hand turns unless published or cleared otherwise. Right-of-way rules prioritise less manoeuvrable aircraft and aircraft already committed to final approach or landing, while reminding all pilots to keep an active visual scan ("see and avoid").',
    keyPoints: [
      'Aircraft converging at roughly the same altitude: give way to the aircraft on your right (for same category).',
      'When overtaking, pass on the right and keep well clear of the overtaken aircraft.',
      'Aircraft in final approach or landing generally have priority over aircraft flying in the circuit or on the ground.',
      'Maintain standard circuit altitudes and join safely via overhead/deadside or ATC-cleared entry.',
    ],
    keywords: [
      'right of way',
      'separation',
      'circuit pattern',
      'overtaking',
      'converging',
      'traffic',
      'see and avoid',
      'regulation',
      'rule',
    ],
    flashcards: [
      {
        id: 'fc-reg-row-1',
        front: 'Two powered fixed-wing aircraft are converging at the same altitude. Which one has the right of way?',
        back: 'The aircraft on the right has the right of way; the pilot with the other aircraft on their right must give way.',
      },
      {
        id: 'fc-reg-row-2',
        front: 'When two aircraft are approaching head-on at the same altitude, what action must both pilots take?',
        back: 'Both pilots must alter heading to the right.',
      },
    ],
  },
  {
    id: 'reg-airspace-vfr',
    category: 'Air Regulations',
    title: 'VFR Minima, Airspace Classes & Flight Plan Basics',
    difficultyLevel: 'Intermediate',
    estimatedMinutes: 14,
    summary:
      'Distinguishing controlled vs uncontrolled airspace expectations, VFR visibility/cloud clearance principles, and NOTAM checks.',
    explanation:
      'Before leaving the local flying area, pilots check airspace boundaries, active restricted or danger areas via NOTAMs, and VFR meteorological minima. Controlled zones (CTR) and terminal control areas (TMA) require two-way radio contact and explicit ATC clearances, whereas uncontrolled airspace demands extra vigilance, listening watch, and adherence to cruising level rules.',
    keyPoints: [
      'Check airspace classification rules and obtain required ATC clearance before entering controlled zones (such as CTR or TMA).',
      'Check daily NOTAMs for temporary airspace restrictions, runway closures, or navaid outages.',
      'Never continue VFR flight into deteriorating visibility or cloud below VMC minima.',
      'Confirm transponder code (squawk) and altitude mode (Mode C/ALT) prior to takeoff.',
    ],
    keywords: [
      'airspace',
      'ctr',
      'tma',
      'vfr',
      'vmc',
      'notam',
      'clearance',
      'squawk',
      'transponder',
      'cruising level',
      'flight plan',
    ],
    flashcards: [
      {
        id: 'fc-reg-as-1',
        front: 'Why must student pilots review NOTAMs before every cross-country or local area sortie?',
        back: 'NOTAMs highlight time-critical changes not on printed charts—such as temporary restricted zones, runway work, lighting outages, or unserviceable VORs.',
      },
      {
        id: 'fc-reg-as-2',
        front: 'What squawk code is universally reserved for civil radio communication failure?',
        back: '7600 (remember: 75 = hijack, 76 = comm failure, 77 = emergency).',
      },
    ],
  },
  {
    id: 'reg-rt-phraseology',
    category: 'Air Regulations',
    title: 'Standard Radio Telephony (R/T) & Mandatory Readbacks',
    difficultyLevel: 'Foundational',
    estimatedMinutes: 11,
    summary:
      'Structuring concise radio calls, knowing which ATC instructions require mandatory verbatim readback, and avoiding clipped transmissions.',
    explanation:
      'Clear R/T reduces cockpit workload and prevents misunderstandings on busy training frequencies. Before keying the PTT switch, listen briefly so you do not step on another transmission, structure your call with Who you are calling, Who you are, Where you are, and What you want, and always read back safety-critical clearances accurately.',
    keyPoints: [
      'Mandatory readbacks include: runway in use, hold-short/line-up/takeoff/landing clearances, altitude/level assignments, heading/speed instructions, QNH, and squawk codes.',
      'Use standard concise phraseology instead of conversational filler.',
      'Confirm aircraft callsign at the end of every readback.',
      'If uncertain of an instruction, immediately say "Say again" — never guess an ATC clearance.',
    ],
    keywords: [
      'rt',
      'r/t',
      'radio',
      'readback',
      'atc',
      'callsign',
      'clearance',
      'phraseology',
      'tower',
      'ground',
      'mayday',
      'pan',
    ],
    flashcards: [
      {
        id: 'fc-reg-rt-1',
        front: 'Name four ATC items that always require a verbatim readback.',
        back: 'Runway clearances (hold short, line up, takeoff, land), assigned altitudes/levels, QNH altimeter settings, and assigned headings or transponder squawk codes.',
      },
      {
        id: 'fc-reg-rt-2',
        front: 'What should you transmit immediately if you did not hear or understand an ATC instruction?',
        back: 'Request clarification immediately with "Say again" (plus your callsign) — never assume or guess.',
      },
    ],
  },

  // ======================== FLIGHT PROCEDURES ========================
  {
    id: 'proc-hasell-freda',
    category: 'Flight Procedures',
    title: 'Pre-Manoeuvre (HASELL) & Cruise (FREDA) Checks',
    difficultyLevel: 'Foundational',
    estimatedMinutes: 10,
    summary:
      'Using structured mnemonic checks reliably before upper-air manoeuvres and during navigation cruise legs.',
    explanation:
      'Sample educational overview: Mnemonic checklists like HASELL and FREDA help organize airwork and cross-country checks alongside your school POH/AFM checklist. Completing pre-manoeuvre checks before stalls or steep turns ensures sufficient height, clear airspace, engine checks, and cabin security. Regular cruise checks help prevent fuel imbalance, heading drift, and missed altimeter updates.',
    keyPoints: [
      'Sample HASELL mnemonic: Height, Airframe, Security, Engine, Location, Lookout (with clearing turns) — follow your school SOP.',
      'Sample FREDA mnemonic: Fuel, Radio/Nav, Engine instruments, Direction Indicator (DI sync to compass), Altitude/Altimeter.',
      'Perform checks physically ("touch and verify") rather than reciting from memory alone.',
      'Complete intermediate clearing and height checks between consecutive manoeuvres per instructor brief.',
    ],
    keywords: [
      'hasell',
      'freda',
      'hell',
      'checklist',
      'check list',
      'lookout',
      'clearing turn',
      'pre-manoeuvre',
      'procedure',
      'cruise check',
    ],
    flashcards: [
      {
        id: 'fc-proc-hf-1',
        front: 'What does each letter in HASELL stand for before upper-air exercises?',
        back: 'H: Height, A: Airframe (flaps/gear), S: Security (harnesses/loose items), E: Engine (Ts & Ps, mixture, carb heat), L: Location (clear of built-up areas/traffic), L: Lookout (clearing turns).',
      },
      {
        id: 'fc-proc-hf-2',
        front: 'What does FREDA cover during cruise legs?',
        back: 'F: Fuel (quantity/selector), R: Radios & Nav frequencies, E: Engine temps/pressures, D: DI synchronized to magnetic compass, A: Altitude & Altimeter QNH.',
      },
    ],
  },
  {
    id: 'proc-circuit-bumf',
    category: 'Flight Procedures',
    title: 'Downwind Checks, Circuit Flow & Go-Arounds',
    difficultyLevel: 'Foundational',
    estimatedMinutes: 12,
    summary:
      'Managing downwind workload smoothly (BUMPFICH), spacing turns, and committing early to a disciplined go-around.',
    explanation:
      'The traffic circuit compresses takeoff, climb, checks, descent, radio calls, and landing into a few minutes. Staying ahead of the aircraft means finishing downwind checks before abeam the threshold so final approach remains calm and stabilized. Equally vital is treating a go-around as a normal, proactive manoeuvre whenever an approach is unstable or the runway is not clear.',
    keyPoints: [
      'Sample BUMPFICH mnemonic on downwind (follow your aircraft POH/school checklist): Brakes, Undercarriage, Mixture, Prop/Pitch, Fuel, Instruments, Carb heat/Cowl flaps, Harnesses/Hatches.',
      'Aim to complete downwind checks and call downwind promptly as briefed at your training aerodrome.',
      'Never rush final turns; if unstable or the runway is not clear, initiate a go-around early per instructor criteria.',
      'Always follow your aircraft POH/AFM and instructor briefing for exact go-around power, carb-heat, and staged flap retraction.',
    ],
    keywords: [
      'downwind',
      'base',
      'final',
      'circuit',
      'pattern',
      'bumpfich',
      'bumf',
      'go-around',
      'go around',
      'carb heat',
      'mixture',
      'flap',
      'run-up',
      'takeoff check',
    ],
    flashcards: [
      {
        id: 'fc-proc-cb-1',
        front: 'When is the ideal time to complete downwind checks in a training circuit?',
        back: 'Early to mid-downwind, before passing abeam the landing threshold, so you can focus fully on configuration and glidepath at the turn to base.',
      },
      {
        id: 'fc-proc-cb-2',
        front: 'What is the priority sequence at the start of a go-around?',
        back: 'Apply full power smoothly, pitch to climb attitude (arresting sink), set carb heat cold (if fitted), verify positive climb, and retract flaps in stages per POH.',
      },
    ],
  },
  {
    id: 'proc-forced-landing',
    category: 'Flight Procedures',
    title: 'Forced Landing Without Power — Planning Flow',
    difficultyLevel: 'Intermediate',
    estimatedMinutes: 14,
    summary:
      'Structuring priorities (Aviate, Navigate, Communicate) during simulated engine-failure exercises.',
    explanation:
      'Simulated forced landings teach calm prioritization under time pressure. The immediate first step is always flying the aircraft: establish best glide speed and trim immediately while selecting a suitable landing field within gliding range. Only after establishing glide and field plan do you work through trouble checks, Mayday call, and passenger/cabin shutdown checks per instructor training brief.',
    keyPoints: [
      'Follow the golden rule: Aviate (pitch & trim for best glide), Navigate (pick field & key points), Communicate (trouble checks & Mayday).',
      'Assess wind direction using smoke, water ripples, cloud shadows, or windsock before choosing approach direction.',
      'Plan a high-key and low-key reference position relative to your chosen field so altitude judgement stays accurate.',
      'Avoid steep low-altitude turns or stretching the glide by raising the nose.',
    ],
    keywords: [
      'forced landing',
      'pfl',
      'engine failure',
      'efato',
      'glide',
      'best glide',
      'high key',
      'low key',
      'emergency',
      'memory item',
    ],
    flashcards: [
      {
        id: 'fc-proc-fl-1',
        front: 'What is the very first action in a simulated engine failure at altitude?',
        back: 'Establish and trim for best glide airspeed immediately while pitching to keep the aircraft flying safely.',
      },
      {
        id: 'fc-proc-fl-2',
        front: 'Why is trimming for best glide speed so helpful during a forced landing?',
        back: 'It frees your attention and hand workload to select a field, judge wind, perform trouble checks, and transmit radio calls without airspeed decaying.',
      },
    ],
  },

  // ======================== AIRCRAFT HANDLING ========================
  {
    id: 'hand-approach-flare',
    category: 'Aircraft Handling',
    title: 'Stabilized Approach, Roundout & Landing Flare',
    difficultyLevel: 'Foundational',
    estimatedMinutes: 13,
    summary:
      'Maintaining exact final approach speed, judging height accurately during roundout, and flying the aircraft cleanly onto the main wheels.',
    explanation:
      'Consistent landings begin earlier on final with a stabilized approach at your aircraft handbook target airspeed and glide profile. Carrying excess airspeed into the flare causes floating or ballooning; flaring too high risks a hard drop-in. Shifting your visual focus smoothly toward the far end of the runway during roundout gives much better height-perception cues than staring right over the nose.',
    keyPoints: [
      'Control airspeed with pitch attitude and glidepath with power during stabilized final approaches.',
      'Shift your gaze toward the far runway end as you begin the roundout at landing height per aircraft type.',
      'Hold off gently—resist pulling back abruptly ("ballooning") or pushing forward aggressively.',
      'In crosswinds, maintain runway alignment with rudder and prevent drift with upwind aileron through touchdown.',
    ],
    keywords: [
      'landing',
      'flare',
      'roundout',
      'touchdown',
      'bounce',
      'balloon',
      'approach speed',
      'airspeed',
      'centerline',
      'centreline',
      'wing-low',
      'crab',
      'glidepath',
      'final',
    ],
    flashcards: [
      {
        id: 'fc-hand-af-1',
        front: 'Where should your visual focus shift as you start the landing roundout?',
        back: 'Shift your eyes smoothly toward the far end of the runway rather than looking straight down over the cowling, which improves height and sink-rate perception.',
      },
      {
        id: 'fc-hand-af-2',
        front: 'What commonly causes floating or ballooning during the flare?',
        back: 'Arriving on final with excess airspeed or applying excessive back-pressure too abruptly during roundout.',
      },
    ],
  },
  {
    id: 'hand-steep-turns',
    category: 'Aircraft Handling',
    title: 'Steep Turns, Load Factor & Trim Discipline',
    difficultyLevel: 'Intermediate',
    estimatedMinutes: 12,
    summary:
      'Managing increased back-pressure at 45° bank, maintaining constant altitude, and avoiding over-banking tendencies.',
    explanation:
      'In a coordinated 45° level steep turn, load factor rises to roughly 1.41G, meaning the wing must generate 41% more lift just to keep altitude steady. That requires slightly more pitch-up attitude, a touch of added throttle to maintain airspeed, and attentive scan outside across the horizon rather than fixating on instruments.',
    keyPoints: [
      'Hold a consistent outside visual pitch reference on the cowling/horizon rather than chasing the VSI.',
      'As bank increases into a steep turn, add slight back-pressure and a small power increment as required by aircraft type.',
      'Watch for over-banking tendency (outside wing travels faster in the turn, generating more lift).',
      'Lead rollout slightly before your target heading (per instructor briefing) and smoothly relax back-pressure as wings level.',
    ],
    keywords: [
      'steep turn',
      'bank',
      'pitch',
      'altitude hold',
      'trim',
      'load factor',
      'rollout',
      'horizon',
      'power',
      'throttle',
    ],
    flashcards: [
      {
        id: 'fc-hand-st-1',
        front: 'Why do aircraft tend to lose altitude when rolling into a 45° steep turn?',
        back: 'Tilting the lift vector reduces its vertical component while increasing load factor (~1.41G), so pitch-up back-pressure and a slight power addition are needed.',
      },
      {
        id: 'fc-hand-st-2',
        front: 'What causes an aircraft to pitch up or climb when rolling out of a steep turn?',
        back: 'Leaving the extra turn back-pressure (or turn trim) in as the wings return to level.',
      },
    ],
  },
  {
    id: 'hand-stalls-coordination',
    category: 'Aircraft Handling',
    title: 'Slow Flight, Stall Recognition & Rudder Coordination',
    difficultyLevel: 'Foundational',
    estimatedMinutes: 12,
    summary:
      'Recognizing aerodynamic stall cues early, keeping the slip/skid ball centered, and executing smooth stall recovery.',
    explanation:
      'Wings stall when they exceed their critical angle of attack—which can happen at any airspeed or attitude. Training in slow flight sharpens control feel when airflow is reduced and highlights adverse yaw, where extra rudder is needed to keep the turn coordinator ball centered. Keeping the aircraft coordinated during stall onset avoids wing drop.',
    keyPoints: [
      'Keep the slip/skid ball centered with rudder ("step on the ball") especially at high power and slow airspeeds.',
      'Recognize early stall cues: mushy controls, rising nose attitude, decreasing noise, buffet, stall warning horn.',
      'At stall recovery, immediately reduce angle of attack per your aircraft POH/AFM and instructor briefing while adding smooth power and leveling wings.',
      'Avoid abrupt pitch-up during recovery to prevent a secondary stall.',
    ],
    keywords: [
      'stall',
      'slow flight',
      'rudder',
      'coordination',
      'slip',
      'skid',
      'ball',
      'yaw',
      'angle of attack',
      'wing drop',
      'control',
      'yoke',
    ],
    flashcards: [
      {
        id: 'fc-hand-sc-1',
        front: 'During a stall, what is the immediate primary recovery input?',
        back: 'Reduce angle of attack immediately by moving the control column forward to unstall the wing, coordinated with smooth power and level wings.',
      },
      {
        id: 'fc-hand-sc-2',
        front: 'Why is rudder coordination particularly important near stall speed?',
        back: 'An uncoordinated stall (skidding or slipping) causes one wing to stall before the other, increasing wing-drop tendency.',
      },
    ],
  },
];
