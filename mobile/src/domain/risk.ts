export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type RiskConfidence = 'low_confidence' | 'established';

export interface RiskFactor {
  key: string;
  label: string;
  points: number;
  evidence: string;
  sourceType: 'symptom' | 'measurement' | 'history';
}

export function calculateRisk(factors: RiskFactor[], similarCaseCount: number) {
  if (!Number.isInteger(similarCaseCount) || similarCaseCount < 0) {
    throw new RangeError('Similar case count must be a non-negative integer.');
  }
  for (const factor of factors) {
    if (
      !factor.key.trim() ||
      !factor.label.trim() ||
      !factor.evidence.trim() ||
      !Number.isFinite(factor.points) ||
      factor.points < 0
    ) {
      throw new RangeError('Risk factors require a key, label, evidence, and non-negative finite points.');
    }
  }

  const score = factors.reduce((total, factor) => total + factor.points, 0);
  if (!Number.isFinite(score)) {
    throw new RangeError('Risk score exceeded the supported numeric range.');
  }
  const level: RiskLevel =
    score >= 80 ? 'critical' : score >= 55 ? 'high' : score >= 30 ? 'medium' : 'low';

  return {
    score,
    level,
    confidence: similarCaseCount < 15 ? 'low_confidence' : 'established',
  };
}
