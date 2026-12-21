export interface HistoricalCase {
  id: string;
  model: string;
  boardRevision: string;
  symptomTags: string[];
  outcome: string;
  evidenceSummary: string;
}

export interface CaseToCompare {
  model: string;
  boardRevision: string;
  symptomTags: string[];
}

export interface SimilarCaseSuggestion extends HistoricalCase {
  similarity: number;
  source: 'local_workshop_history';
  isEvidence: false;
}

function normalizedTags(tags: string[]): Set<string> {
  return new Set(tags.map((tag) => tag.trim().toLocaleLowerCase()).filter(Boolean));
}

export function suggestSimilarCases(
  current: CaseToCompare,
  history: HistoricalCase[],
  limit = 5,
): SimilarCaseSuggestion[] {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError('Suggestion limit must be a positive integer.');
  }
  const currentTags = normalizedTags(current.symptomTags);
  if (!currentTags.size) return [];

  return history
    .filter(
      (candidate) =>
        candidate.model.trim().toLocaleLowerCase() === current.model.trim().toLocaleLowerCase() &&
        candidate.boardRevision.trim().toLocaleLowerCase() ===
          current.boardRevision.trim().toLocaleLowerCase() &&
        candidate.evidenceSummary.trim().length > 0,
    )
    .map((candidate) => {
      const candidateTags = normalizedTags(candidate.symptomTags);
      const intersection = [...currentTags].filter((tag) => candidateTags.has(tag)).length;
      const union = new Set([...currentTags, ...candidateTags]).size;
      return {
        ...candidate,
        similarity: union === 0 ? 0 : intersection / union,
        source: 'local_workshop_history' as const,
        isEvidence: false as const,
      };
    })
    .filter((candidate) => candidate.similarity > 0)
    .sort((left, right) => right.similarity - left.similarity || left.id.localeCompare(right.id))
    .slice(0, limit);
}
