import { describe, it, expect } from 'vitest';
import { evaluateClinicalRuleEngine } from '../src/clinical/engine';

describe('Fever & Systemic Risk Deterministic Rules', () => {
  it('20. Unresponsive feverish patient triggers CALL_911_NOW (Rule FEVER-E00)', () => {
    const output = evaluateClinicalRuleEngine('fever', {
      feverish: 'Yes',
      lifeThreats: ['unresponsive']
    });
    expect(output.disposition).toBe('CALL_911_NOW');
    expect(output.ruleId).toBe('FEVER-E00');
  });

  it('21. Fever + confusion triggers GO_TO_ED_NOW (Rule FEVER-E01)', () => {
    const output = evaluateClinicalRuleEngine('fever', {
      feverish: 'Yes',
      emergencyFlags: ['confusion']
    });
    expect(output.disposition).toBe('GO_TO_ED_NOW');
    expect(output.ruleId).toBe('FEVER-E01');
  });

  it('22. Known neutropenia + fever triggers GO_TO_ED_NOW (Rule FEVER-H01)', () => {
    const output = evaluateClinicalRuleEngine('fever', {
      feverish: 'Yes',
      temperatureValue: 38.5,
      temperatureUnit: 'C',
      highRiskHost: ['neutropenia']
    });
    expect(output.disposition).toBe('GO_TO_ED_NOW');
    expect(output.ruleId).toBe('FEVER-H01');
    expect(output.triggeredBy).toContain('knownNeutropeniaWithFever');
  });

  it('23. Measured qSOFA supporting criteria (RR 24 + Systolic BP 95) triggers GO_TO_ED_NOW (Rule FEVER-Q01)', () => {
    const output = evaluateClinicalRuleEngine('fever', {
      feverish: 'Yes',
      measuredRR: 24,
      measuredSystolicBP: 95,
      alteredMentalStatus: 'No'
    });
    expect(output.disposition).toBe('GO_TO_ED_NOW');
    expect(output.ruleId).toBe('FEVER-Q01');
    expect(output.qSOFAStatus).toBe('COMPLETE');
  });

  it('24. McIsaac sore throat branch calculation (Score = 4) triggers SAME_DAY_CLINICAL_ASSESSMENT without diagnosing strep', () => {
    const output = evaluateClinicalRuleEngine('fever', {
      feverish: 'Yes',
      temperatureValue: 38.5,
      temperatureUnit: 'C',
      associatedBranch: 'sore_throat',
      throatEmergency: 'No',
      hasCough: 'No',
      swollenGlands: 'Yes',
      tonsilExudate: 'Yes',
      age: 30
    });
    expect(output.disposition).toBe('SAME_DAY_CLINICAL_ASSESSMENT');
    expect(output.ruleId).toBe('FEVER-ST-M04');
    expect(output.mcIsaacScore).toBe(4);
    // Ensure McIsaac score 4 does NOT send to ED by default
    expect(output.disposition).not.toBe('GO_TO_ED_NOW');
  });

  it('25. Reassuring lower-risk fever triggers HOME_MONITOR_WITH_SAFETY_NET (Rule FEVER-L01)', () => {
    const output = evaluateClinicalRuleEngine('fever', {
      feverish: 'Yes',
      temperatureValue: 37.8,
      temperatureUnit: 'C',
      lifeThreats: ['none'],
      emergencyFlags: ['none'],
      highRiskHost: ['none'],
      alertness: 'normal',
      breathing: 'normal',
      fluidStatus: 'drinking_normally',
      rapidlyWorsening: 'No'
    });
    expect(output.disposition).toBe('HOME_MONITOR_WITH_SAFETY_NET');
    expect(output.ruleId).toBe('FEVER-L01');
  });
});
