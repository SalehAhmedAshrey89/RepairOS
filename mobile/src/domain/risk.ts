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
  const score = factors.reduce((total, factor) => total + factor.points, 0);
  const level: RiskLevel =
    score >= 80 ? 'critical' : score >= 55 ? 'high' : score >= 30 ? 'medium' : 'low';

  return {
    score,
    level,
    confidence: (similarCaseCount < 15 ? 'low_confidence' : 'established') as RiskConfidence,
  };
}
