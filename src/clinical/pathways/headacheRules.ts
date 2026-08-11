import { DeterministicRuleOutput, PatientAnswers } from '../../types/clinical';
import { BC_EVIDENCE_SOURCES } from '../evidenceMetadata';

export function evaluateHeadacheRules(answers: PatientAnswers): DeterministicRuleOutput {
  // --- 1. EMERGENCY RED FLAG SCREENING ---

  // HEADACHE-E01: Thunderclap Onset (reaches maximum intensity immediately / <= 1 minute)
  if (answers.onset === 'immediately' || answers.thunderclap === true) {
    return {
      disposition: 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: 'Emergency Department',
      ruleId: 'HEADACHE-E01',
      ruleVersion: '1.0',
      triggeredBy: ['thunderclapOnset'],
      safetyNet: [
        'Do not drive yourself. Have someone drive you or call 9-1-1 if needed.',
        'Seek immediate emergency evaluation.'
      ],
      requiresHumanReview: false,
      explanation: 'Headache onset was sudden and reached maximum intensity within one minute (thunderclap onset). Immediate emergency evaluation is required.',
      evidenceSource: [BC_EVIDENCE_SOURCES.SNOOP_HEADACHE]
    };
  }

  // HEADACHE-E02: New Neurological Deficits
  const neuroDeficitTriggers: string[] = [];
  const neuroRedFlags = answers.neurologicalFlags || [];
  if (neuroRedFlags.includes('weakness')) neuroDeficitTriggers.push('newWeakness');
  if (neuroRedFlags.includes('numbness')) neuroDeficitTriggers.push('newNumbness');
  if (neuroRedFlags.includes('facial_droop')) neuroDeficitTriggers.push('facialDroop');
  if (neuroRedFlags.includes('speech_difficulty')) neuroDeficitTriggers.push('speechDifficulty');
  if (neuroRedFlags.includes('imbalance')) neuroDeficitTriggers.push('severeImbalance');
  if (neuroRedFlags.includes('vision_loss')) neuroDeficitTriggers.push('newVisionLoss');
  if (neuroRedFlags.includes('double_vision')) neuroDeficitTriggers.push('newDoubleVision');

  if (neuroDeficitTriggers.length > 0) {
    return {
      disposition: 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: 'Emergency Department',
      ruleId: 'HEADACHE-E02',
      ruleVersion: '1.0',
      triggeredBy: neuroDeficitTriggers,
      safetyNet: [
        'Call 9-1-1 immediately if symptoms worsen or speech/movement deteriorates further.',
        'Go immediately to the nearest Emergency Department.'
      ],
      requiresHumanReview: false,
      explanation: `New focal neurological symptoms detected: ${neuroDeficitTriggers.join(', ')}. Emergency medical assessment is required immediately.`,
      evidenceSource: [BC_EVIDENCE_SOURCES.SNOOP_HEADACHE]
    };
  }

  // HEADACHE-E03: Altered neurological state / Seizure / Fainting
  if (
    neuroRedFlags.includes('confusion') ||
    neuroRedFlags.includes('fainting') ||
    neuroRedFlags.includes('seizure') ||
    neuroRedFlags.includes('unusual_behaviour')
  ) {
    const isUnresponsive = neuroRedFlags.includes('seizure') || neuroRedFlags.includes('fainting');
    return {
      disposition: isUnresponsive ? 'CALL_911_NOW' : 'GO_TO_ED_NOW',
      timing: 'immediately',
      destinationType: isUnresponsive ? 'Emergency Department / 9-1-1' : 'Emergency Department',
      ruleId: 'HEADACHE-E03',
      ruleVersion: '1.0',
      triggeredBy: ['alteredConsciousnessOrSeizure'],
      safetyNet: ['Keep patient safe from injury.', 'Call 9-1-1 if unawakable or in distress.'],
      requiresHumanReview: false,
      explanation: 'Headache accompanied by altered neurological status, severe confusion, fainting, or seizure activity requires immediate emergency care.',
      evidenceSource: [BC_EVIDENCE_SOURCES.SNOOP_HEADACHE]
    };
  }

  // HEADACHE-E04: Systemic / Infectious Warning Signs (Fever + Stiff Neck / Rash / Confusion)
  const systemicFlags = answers.systemicFlags || [];
  if (systemicFlags.includes('fever') && (systemicFlags.includes('neck_stiffness') || systemicFlags.includes('rash'))) {
    return {
      disposition: 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: 'Emergency Department',
      ruleId: 'HEADACHE-E04',
      ruleVersion: '1.0',
      triggeredBy: ['feverWithNeckStiffnessOrRash'],
      safetyNet: ['Go directly to an Emergency Department without delay.'],
      requiresHumanReview: false,
      explanation: 'Headache combined with fever and neck stiffness or rash requires urgent emergency screening for central nervous system infection.',
      evidenceSource: [BC_EVIDENCE_SOURCES.SNOOP_HEADACHE]
    };
  }

  // HEADACHE-E05: Sudden exertional onset
  const triggerContext = answers.onsetContext || [];
  if (triggerContext.includes('exercise') || triggerContext.includes('sexual_activity') || triggerContext.includes('coughing') || triggerContext.includes('straining')) {
    return {
      disposition: 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: 'Emergency Department',
      ruleId: 'HEADACHE-E05',
      ruleVersion: '1.0',
      triggeredBy: ['suddenExertionalOnset'],
      safetyNet: ['Avoid physical exertion.', 'Proceed to an Emergency Department.'],
      requiresHumanReview: false,
      explanation: 'Sudden onset headache precipitated by exercise, coughing, straining, or sexual activity is an emergency red flag requiring urgent evaluation.',
      evidenceSource: [BC_EVIDENCE_SOURCES.SNOOP_HEADACHE]
    };
  }

  // HEADACHE-E06: Painful red eye with visual disturbance
  const ocularFlags = answers.ocularFlags || [];
  if (ocularFlags.includes('painful_red_eye') && (ocularFlags.includes('halos') || ocularFlags.includes('vision_loss') || ocularFlags.includes('blurred_vision'))) {
    return {
      disposition: 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: 'Emergency Department',
      ruleId: 'HEADACHE-E06',
      ruleVersion: '1.0',
      triggeredBy: ['painfulRedEyeWithVisualLoss'],
      safetyNet: ['Seek immediate emergency eye and neurological evaluation.'],
      requiresHumanReview: false,
      explanation: 'Headache accompanied by a painful red eye and visual halos or loss of vision requires emergency ocular evaluation.',
      evidenceSource: [BC_EVIDENCE_SOURCES.SNOOP_HEADACHE]
    };
  }

  // HEADACHE-E07: Pregnancy / Postpartum red flags
  if ((answers.pregnancy === 'pregnant' || answers.pregnancy === 'postpartum') && (neuroRedFlags.length > 0 || ocularFlags.length > 0 || answers.firstOrWorst === 'Yes')) {
    return {
      disposition: 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: 'Emergency Department',
      ruleId: 'HEADACHE-E07',
      ruleVersion: '1.0',
      triggeredBy: ['pregnancyPostpartumNewSevereHeadache'],
      safetyNet: ['Seek immediate emergency obstetrical/emergency medical care.'],
      requiresHumanReview: true,
      explanation: 'New or severe headache during pregnancy or the postpartum period with concerning symptoms requires emergency medical assessment.',
      evidenceSource: [BC_EVIDENCE_SOURCES.SNOOP_HEADACHE]
    };
  }

  // HEADACHE-E08: Post-trauma headache with anticoagulants or neuro symptoms
  if (answers.trauma === 'Yes' && (answers.anticoagulants === 'Yes' || neuroRedFlags.length > 0 || answers.vomiting === 'Yes')) {
    return {
      disposition: 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: 'Emergency Department',
      ruleId: 'HEADACHE-E08',
      ruleVersion: '1.0',
      triggeredBy: ['postTraumaHeadacheWithRiskFactor'],
      safetyNet: ['Proceed directly to the Emergency Department.'],
      requiresHumanReview: false,
      explanation: 'Headache following head/neck trauma in a patient taking blood thinners or experiencing neurological symptoms requires emergency neuroimaging.',
      evidenceSource: [BC_EVIDENCE_SOURCES.SNOOP_HEADACHE]
    };
  }

  // --- 2. SAME-DAY ASSESSMENT RULES ---

  const sameDayTriggers: string[] = [];

  if ((answers.age ?? 0) >= 50 && (answers.firstOrWorst === 'Yes' || answers.differentFromUsual === 'Yes')) {
    sameDayTriggers.push('newHeadacheAgeOver50');
  }
  if (answers.pattern === 'progressive') sameDayTriggers.push('progressiveWorseningPattern');
  if (answers.highRiskConditions && answers.highRiskConditions.length > 0 && !answers.highRiskConditions.includes('none')) {
    sameDayTriggers.push('immunosuppressionOrCancer');
  }
  if (answers.positional === 'Yes') sameDayTriggers.push('positionalHeadache');
  if (answers.vomiting === 'Yes') sameDayTriggers.push('persistentVomiting');
  if (answers.migraineChange === 'Yes') sameDayTriggers.push('substantialMigrainePatternChange');
  if (answers.scalpOrJaw === 'Yes') sameDayTriggers.push('scalpTendernessOrJawClaudication');

  if (sameDayTriggers.length > 0) {
    return {
      disposition: 'SAME_DAY_CLINICAL_ASSESSMENT',
      timing: 'today',
      destinationType: 'Urgent Care / Primary Care / Same-Day Clinic',
      ruleId: 'NAIL-S01', // HEADACHE-S01
      ruleVersion: '1.0',
      triggeredBy: sameDayTriggers,
      safetyNet: [
        'Seek emergency care immediately if you develop sudden worsening, fever with stiff neck, weakness, numbness, speech changes, or vision loss.',
        'Avoid driving if feeling uncoordinated or unwell.'
      ],
      requiresHumanReview: false,
      explanation: `Same-day clinical assessment is recommended due to concerning features: ${sameDayTriggers.join(', ')}.`,
      evidenceSource: [BC_EVIDENCE_SOURCES.SNOOP_HEADACHE]
    };
  }

  // --- 3. LOWER-RISK PATHWAY ---

  if (answers.firstOrWorst === 'No' && answers.differentFromUsual === 'No' && answers.onset === 'gradual') {
    return {
      disposition: 'HOME_MONITOR_WITH_SAFETY_NET',
      timing: 'routine',
      destinationType: 'Home Care with Safety Net',
      ruleId: 'HEADACHE-H01',
      ruleVersion: '1.0',
      triggeredBy: ['establishedUsualHeadachePattern', 'gradualOnset', 'negativeRedFlagScreen'],
      safetyNet: [
        'Seek immediate emergency care if headache suddenly becomes severe or you develop weakness, numbness, speech changes, confusion, fever with stiff neck, or vision problems.',
        'Consult a primary care provider if headaches become more frequent or do not respond to usual measures.'
      ],
      requiresHumanReview: false,
      explanation: 'The information provided describes a headache resembling your usual established pattern with gradual onset and no emergency warning signs identified.',
      evidenceSource: [BC_EVIDENCE_SOURCES.SNOOP_HEADACHE]
    };
  }

  // Default conservative fallback
  return {
    disposition: 'CONTACT_811_OR_PRIMARY_CARE',
    timing: 'within 24 hours',
    destinationType: 'Primary Care / HealthLink BC 8-1-1',
    ruleId: 'HEADACHE-C01',
    ruleVersion: '1.0',
    triggeredBy: ['unspecifiedHeadachePattern'],
    safetyNet: [
      'Contact HealthLink BC 8-1-1 or your primary care provider for personalized clinical guidance.'
    ],
    requiresHumanReview: true,
    explanation: 'Clinical features are uncertain or incomplete. Contact HealthLink BC 8-1-1 or a primary care provider for guidance.',
    evidenceSource: [BC_EVIDENCE_SOURCES.SNOOP_HEADACHE]
  };
}
