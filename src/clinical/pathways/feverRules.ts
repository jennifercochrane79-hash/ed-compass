import { DeterministicRuleOutput, PatientAnswers } from '../../types/clinical';
import { BC_EVIDENCE_SOURCES } from '../evidenceMetadata';

export function evaluateFeverRules(answers: PatientAnswers): DeterministicRuleOutput {
  // Temperature normalization (Celsius conversion if given in Fahrenheit)
  let tempC = answers.temperatureValue;
  if (answers.temperatureUnit === 'F' && tempC) {
    tempC = ((tempC - 32) * 5) / 9;
  }

  // --- 1. IMMEDIATE LIFE THREAT SCREEN ---
  const lifeThreats = answers.lifeThreats || [];
  if (
    lifeThreats.includes('unresponsive') ||
    lifeThreats.includes('not_breathing') ||
    lifeThreats.includes('cannot_awaken') ||
    lifeThreats.includes('seizure_now') ||
    lifeThreats.includes('blue_lips') ||
    lifeThreats.includes('collapsed')
  ) {
    return {
      disposition: 'CALL_911_NOW',
      timing: 'immediately',
      destinationType: 'Emergency Department / 9-1-1',
      ruleId: 'FEVER-E00',
      ruleVersion: '1.0',
      triggeredBy: [`lifeThreat_${lifeThreats.join('_')}`],
      safetyNet: ['Call 9-1-1 immediately.', 'Begin CPR if trained and unbreathing.'],
      requiresHumanReview: false,
      explanation: 'Immediate life-threatening respiratory, neurological, or hemodynamic compromise detected.',
      evidenceSource: [BC_EVIDENCE_SOURCES.QSOFA_SIRS_EVIDENCE]
    };
  }

  // --- 2. EMERGENCY RED FLAGS SCREEN ---
  const emergencyFlags = answers.emergencyFlags || [];
  if (emergencyFlags.length > 0 && !emergencyFlags.includes('none')) {
    const isSevereUnstable = emergencyFlags.includes('severe_breathing') || emergencyFlags.includes('extreme_drowsiness');
    return {
      disposition: isSevereUnstable ? 'CALL_911_NOW' : 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: isSevereUnstable ? 'Emergency Department / 9-1-1' : 'Emergency Department',
      ruleId: 'FEVER-E01',
      ruleVersion: '1.0',
      triggeredBy: emergencyFlags.map((f: string) => `feverEmergency_${f}`),
      safetyNet: ['Go directly to the nearest Emergency Department.', 'Do not wait.'],
      requiresHumanReview: false,
      explanation: `Fever accompanied by high-risk emergency warning signs: ${emergencyFlags.join(', ')}. Immediate emergency evaluation required.`,
      evidenceSource: [BC_EVIDENCE_SOURCES.QSOFA_SIRS_EVIDENCE]
    };
  }

  // --- 3. HIGH-RISK HOST SCREEN ---
  const highRiskHost = answers.highRiskHost || [];
  const hasMeasuredFever = (tempC ?? 0) >= 38.0 || answers.feverish === 'Yes';

  if (highRiskHost.includes('neutropenia') && hasMeasuredFever) {
    return {
      disposition: 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: 'Emergency Department / Oncology Emergency',
      ruleId: 'FEVER-H01',
      ruleVersion: '1.0',
      triggeredBy: ['knownNeutropeniaWithFever'],
      safetyNet: [
        'Contact oncology team immediately or proceed directly to an Emergency Department.',
        'Inform triage staff of neutropenia upon arrival.'
      ],
      requiresHumanReview: true,
      explanation: 'Known neutropenia with measured fever (suspected febrile neutropenia risk). Requires immediate emergency medical assessment and broad-spectrum coverage evaluation.',
      evidenceSource: [BC_EVIDENCE_SOURCES.QSOFA_SIRS_EVIDENCE]
    };
  }

  if (highRiskHost.includes('chemotherapy')) {
    return {
      disposition: 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: 'Emergency Department / Oncology Clinic',
      ruleId: 'FEVER-H02',
      ruleVersion: '1.0',
      triggeredBy: ['recentChemotherapyWithFever'],
      safetyNet: ['Seek immediate clinical/oncology evaluation.'],
      requiresHumanReview: true,
      explanation: 'Recent chemotherapy recipient with fever requires prompt emergency/oncology evaluation.',
      evidenceSource: [BC_EVIDENCE_SOURCES.QSOFA_SIRS_EVIDENCE]
    };
  }

  // --- 4. MEASURED qSOFA SUPPORTING CRITERIA ---
  let qSOFACount = 0;
  const qSOFATriggers: string[] = [];

  if (answers.alteredMentalStatus === 'Yes') {
    qSOFACount++;
    qSOFATriggers.push('qSOFA_alteredMentalStatus');
  }
  if (answers.measuredRR && answers.measuredRR >= 22) {
    qSOFACount++;
    qSOFATriggers.push(`qSOFA_RR_${answers.measuredRR}`);
  }
  if (answers.measuredSystolicBP && answers.measuredSystolicBP <= 100) {
    qSOFACount++;
    qSOFATriggers.push(`qSOFA_SystolicBP_${answers.measuredSystolicBP}`);
  }

  const isqSOFAIncomplete = answers.measuredRR === undefined || answers.measuredSystolicBP === undefined;

  if (qSOFACount >= 2) {
    return {
      disposition: 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: 'Emergency Department',
      ruleId: 'FEVER-Q01',
      ruleVersion: '1.0',
      triggeredBy: qSOFATriggers,
      safetyNet: ['Proceed immediately to an Emergency Department.'],
      requiresHumanReview: false,
      explanation: `Multiple measured qSOFA-supporting physiological criteria present (${qSOFATriggers.join(', ')}). Immediate emergency assessment required.`,
      evidenceSource: [BC_EVIDENCE_SOURCES.QSOFA_SIRS_EVIDENCE],
      qSOFAStatus: 'COMPLETE'
    };
  }

  // --- 5. DEHYDRATION AND GENERAL INSTABILITY ---
  if (answers.fluidStatus === 'cannot_keep_down' || answers.urineStatus === 'very_little' || answers.rapidlyWorsening === 'Yes') {
    return {
      disposition: 'SAME_DAY_CLINICAL_ASSESSMENT',
      timing: 'today',
      destinationType: 'Urgent Care / Primary Care / Walk-in Clinic',
      ruleId: 'FEVER-D01',
      ruleVersion: '1.0',
      triggeredBy: ['dehydrationOrRapidDeterioration'],
      safetyNet: ['Seek urgent clinical evaluation today.', 'Try small frequent sips of electrolyte solution if tolerated.'],
      requiresHumanReview: false,
      explanation: 'Inability to retain fluids, significantly reduced urine output, or rapid deterioration warrants same-day clinical assessment.',
      evidenceSource: [BC_EVIDENCE_SOURCES.QSOFA_SIRS_EVIDENCE],
      qSOFAStatus: isqSOFAIncomplete ? 'INCOMPLETE' : 'COMPLETE'
    };
  }

  // --- 6. ASSOCIATED SYMPTOM BRANCHES ---
  const branch = answers.associatedBranch;

  // 6A. Sore Throat Branch & McIsaac Supporting Calculation
  if (branch === 'sore_throat') {
    if (answers.throatEmergency === 'Yes') {
      return {
        disposition: 'GO_TO_ED_NOW',
        timing: 'now',
        destinationType: 'Emergency Department',
        ruleId: 'FEVER-ST-E01',
        ruleVersion: '1.0',
        triggeredBy: ['airwayOrSwallowingCompromise'],
        safetyNet: ['Seek immediate emergency care.'],
        requiresHumanReview: false,
        explanation: 'Difficulty breathing, severe swelling, or inability to swallow liquids requires emergency airway evaluation.',
        evidenceSource: [BC_EVIDENCE_SOURCES.MCISAAC_SORE_THROAT]
      };
    }

    // McIsaac calculation
    let mcIsaac = 0;
    if (tempC && tempC > 38.0) mcIsaac += 1;
    if (answers.hasCough === 'No') mcIsaac += 1;
    if (answers.swollenGlands === 'Yes') mcIsaac += 1;
    if (answers.tonsilExudate === 'Yes') mcIsaac += 1;
    if (answers.age && answers.age >= 45) mcIsaac -= 1;

    if (mcIsaac >= 4) {
      return {
        disposition: 'SAME_DAY_CLINICAL_ASSESSMENT',
        timing: 'today',
        destinationType: 'Primary Care / Urgent Care / Walk-in Clinic',
        ruleId: 'FEVER-ST-M04',
        ruleVersion: '1.0',
        triggeredBy: [`mcIsaacScore_${mcIsaac}`],
        safetyNet: ['Obtain prompt clinical assessment for diagnostic evaluation and symptom management.'],
        requiresHumanReview: false,
        explanation: `McIsaac supporting score is ${mcIsaac} (high clinical probability of streptococcal pharyngitis). Clinical evaluation and testing recommended.`,
        evidenceSource: [BC_EVIDENCE_SOURCES.MCISAAC_SORE_THROAT],
        mcIsaacScore: mcIsaac
      };
    }

    if (mcIsaac >= 2) {
      return {
        disposition: 'CONTACT_811_OR_PRIMARY_CARE',
        timing: 'within 24-48 hours',
        destinationType: 'Primary Care / Walk-in Clinic / HealthLink BC 8-1-1',
        ruleId: 'FEVER-ST-M02',
        ruleVersion: '1.0',
        triggeredBy: [`mcIsaacScore_${mcIsaac}`],
        safetyNet: ['Contact primary care or 8-1-1 if symptoms worsen or fever persists.'],
        requiresHumanReview: false,
        explanation: `McIsaac supporting score is ${mcIsaac}. Moderate score warrants primary care assessment within 24–48 hours.`,
        evidenceSource: [BC_EVIDENCE_SOURCES.MCISAAC_SORE_THROAT],
        mcIsaacScore: mcIsaac
      };
    }

    return {
      disposition: 'HOME_MONITOR_WITH_SAFETY_NET',
      timing: 'routine',
      destinationType: 'Home Care with Safety Net',
      ruleId: 'FEVER-ST-M00',
      ruleVersion: '1.0',
      triggeredBy: [`mcIsaacScore_${mcIsaac}`, 'lowMcIsaacScore'],
      safetyNet: ['Rest, maintain oral fluid intake, and re-evaluate if symptoms progress.'],
      requiresHumanReview: false,
      explanation: `McIsaac supporting score is ${mcIsaac}. Low score suggests viral sore throat; home symptom management is appropriate if stable.`,
      evidenceSource: [BC_EVIDENCE_SOURCES.MCISAAC_SORE_THROAT],
      mcIsaacScore: mcIsaac
    };
  }

  // 6B. Urinary Branch
  if (branch === 'urinary') {
    if (answers.flankPain === 'Yes' || answers.urinaryVomiting === 'Yes') {
      return {
        disposition: 'SAME_DAY_CLINICAL_ASSESSMENT',
        timing: 'today',
        destinationType: 'Urgent Care / Primary Care Clinic',
        ruleId: 'FEVER-UTI-S01',
        ruleVersion: '1.0',
        triggeredBy: ['feverWithFlankPainOrVomiting'],
        safetyNet: ['Seek same-day clinical assessment for urine testing and treatment.'],
        requiresHumanReview: false,
        explanation: 'Fever with flank/back pain or vomiting suggests upper urinary tract involvement requiring same-day clinical assessment.',
        evidenceSource: [BC_EVIDENCE_SOURCES.QSOFA_SIRS_EVIDENCE]
      };
    }
  }

  // 6C. Abdominal Branch
  if (branch === 'abdominal' && (answers.abdominalSevere === 'Yes' || answers.abdominalRigid === 'Yes')) {
    return {
      disposition: 'GO_TO_ED_NOW',
      timing: 'now',
      destinationType: 'Emergency Department',
      ruleId: 'FEVER-ABD-E01',
      ruleVersion: '1.0',
      triggeredBy: ['feverWithSevereAbdominalPain'],
      safetyNet: ['Proceed directly to an Emergency Department.'],
      requiresHumanReview: false,
      explanation: 'Fever accompanied by severe abdominal pain or abdominal rigidity requires emergency surgical/medical evaluation.',
      evidenceSource: [BC_EVIDENCE_SOURCES.QSOFA_SIRS_EVIDENCE]
    };
  }

  // --- 7. LOWER-RISK FEVER ---
  if (
    answers.alertness === 'normal' &&
    answers.breathing === 'normal' &&
    answers.fluidStatus === 'drinking_normally' &&
    answers.rapidlyWorsening !== 'Yes'
  ) {
    return {
      disposition: 'HOME_MONITOR_WITH_SAFETY_NET',
      timing: 'routine',
      destinationType: 'Home Care with Safety Net',
      ruleId: 'FEVER-L01',
      ruleVersion: '1.0',
      triggeredBy: ['normalAlertness', 'comfortableBreathing', 'adequateHydration', 'noEmergencyRedFlags'],
      safetyNet: [
        'Maintain oral fluids, rest, and monitor temperature.',
        'Seek immediate emergency evaluation if confusion, severe breathing difficulty, chest pain, seizure, stiff neck, or non-blanching rash develops.'
      ],
      requiresHumanReview: false,
      explanation: 'The short safety screen did not identify an emergency warning sign based on the reported facts. Patient is alert, hydratable, and breathing comfortably.',
      evidenceSource: [BC_EVIDENCE_SOURCES.QSOFA_SIRS_EVIDENCE],
      qSOFAStatus: isqSOFAIncomplete ? 'INCOMPLETE' : 'COMPLETE'
    };
  }

  // Fallback
  return {
    disposition: 'CONTACT_811_OR_PRIMARY_CARE',
    timing: 'within 24 hours',
    destinationType: 'Primary Care / HealthLink BC 8-1-1',
    ruleId: 'FEVER-C01',
    ruleVersion: '1.0',
    triggeredBy: ['unresolvedFeverScenario'],
    safetyNet: ['Contact HealthLink BC 8-1-1 or a primary care provider for personalized clinical evaluation.'],
    requiresHumanReview: true,
    explanation: 'Fever scenario contains unresolved details. Contact HealthLink BC 8-1-1 or a clinician.',
    evidenceSource: [BC_EVIDENCE_SOURCES.QSOFA_SIRS_EVIDENCE]
  };
}
