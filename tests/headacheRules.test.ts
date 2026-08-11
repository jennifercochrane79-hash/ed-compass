import { describe, it, expect } from 'vitest';
import { evaluateClinicalRuleEngine } from '../src/clinical/engine';

describe('Headache SNOOP Deterministic Rules', () => {
  it('12. Thunderclap onset (<= 1 min) triggers GO_TO_ED_NOW (Rule HEADACHE-E01)', () => {
    const output = evaluateClinicalRuleEngine('headache', {
      onset: 'immediately',
      thunderclap: true
    });
    expect(output.disposition).toBe('GO_TO_ED_NOW');
    expect(output.ruleId).toBe('HEADACHE-E01');
    expect(output.triggeredBy).toContain('thunderclapOnset');
  });

  it('13. Focal neurological deficit (weakness) triggers GO_TO_ED_NOW (Rule HEADACHE-E02)', () => {
    const output = evaluateClinicalRuleEngine('headache', {
      onset: 'gradual',
      neurologicalFlags: ['weakness']
    });
    expect(output.disposition).toBe('GO_TO_ED_NOW');
    expect(output.ruleId).toBe('HEADACHE-E02');
  });

  it('14. Seizure / fainting with headache triggers CALL_911_NOW (Rule HEADACHE-E03)', () => {
    const output = evaluateClinicalRuleEngine('headache', {
      onset: 'gradual',
      neurologicalFlags: ['seizure']
    });
    expect(output.disposition).toBe('CALL_911_NOW');
    expect(output.ruleId).toBe('HEADACHE-E03');
  });

  it('15. Fever + neck stiffness triggers GO_TO_ED_NOW (Rule HEADACHE-E04)', () => {
    const output = evaluateClinicalRuleEngine('headache', {
      onset: 'gradual',
      systemicFlags: ['fever', 'neck_stiffness']
    });
    expect(output.disposition).toBe('GO_TO_ED_NOW');
    expect(output.ruleId).toBe('HEADACHE-E04');
  });

  it('16. Sudden exertional onset triggers GO_TO_ED_NOW (Rule HEADACHE-E05)', () => {
    const output = evaluateClinicalRuleEngine('headache', {
      onset: 'gradual',
      onsetContext: ['exercise']
    });
    expect(output.disposition).toBe('GO_TO_ED_NOW');
    expect(output.ruleId).toBe('HEADACHE-E05');
    expect(output.triggeredBy).toContain('suddenExertionalOnset');
  });

  it('17. New headache in patient age >= 50 triggers SAME_DAY_CLINICAL_ASSESSMENT (Rule NAIL-S01 / HEADACHE-S01)', () => {
    const output = evaluateClinicalRuleEngine('headache', {
      age: 55,
      firstOrWorst: 'Yes',
      onset: 'gradual'
    });
    expect(output.disposition).toBe('SAME_DAY_CLINICAL_ASSESSMENT');
    expect(output.triggeredBy).toContain('newHeadacheAgeOver50');
  });

  it('18. Positional headache triggers SAME_DAY_CLINICAL_ASSESSMENT (Rule NAIL-S01 / HEADACHE-S01)', () => {
    const output = evaluateClinicalRuleEngine('headache', {
      age: 35,
      firstOrWorst: 'No',
      onset: 'gradual',
      positional: 'Yes'
    });
    expect(output.disposition).toBe('SAME_DAY_CLINICAL_ASSESSMENT');
    expect(output.triggeredBy).toContain('positionalHeadache');
  });

  it('19. Established usual headache pattern with zero red flags triggers HOME_MONITOR_WITH_SAFETY_NET (Rule HEADACHE-H01)', () => {
    const output = evaluateClinicalRuleEngine('headache', {
      age: 30,
      onset: 'gradual',
      firstOrWorst: 'No',
      differentFromUsual: 'No',
      neurologicalFlags: ['none'],
      systemicFlags: ['none']
    });
    expect(output.disposition).toBe('HOME_MONITOR_WITH_SAFETY_NET');
    expect(output.ruleId).toBe('HEADACHE-H01');
  });
});
