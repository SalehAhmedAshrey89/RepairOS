import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateRisk } from '../.test-build/risk.js';
import { suggestSimilarCases } from '../.test-build/similarity.js';

const factor = {
  key: 'liquid',
  label: 'Liquid evidence',
  points: 30,
  evidence: 'Visible corrosion near connector',
  sourceType: 'symptom',
};

test('risk confidence reflects evidence count and rejects invalid factors', () => {
  assert.equal(calculateRisk([factor], 14).confidence, 'low_confidence');
  assert.equal(calculateRisk([factor], 15).confidence, 'established');
  assert.throws(() => calculateRisk([{ ...factor, points: -1 }], 1), RangeError);
});

test('case similarity is local evidence, tied to the same model and board revision', () => {
  const suggestions = suggestSimilarCases(
    { model: 'Phone X', boardRevision: 'A1', symptomTags: ['no power', 'high current'] },
    [
      {
        id: 'case-1',
        model: 'phone x',
        boardRevision: 'a1',
        symptomTags: ['no power', 'high current'],
        outcome: 'Replaced damaged input component',
        evidenceSummary: 'Current draw normalized after repair and QC passed',
      },
      {
        id: 'case-2',
        model: 'Phone X',
        boardRevision: 'B2',
        symptomTags: ['no power', 'high current'],
        outcome: 'Different board revision',
        evidenceSummary: 'Not comparable',
      },
    ],
  );

  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].id, 'case-1');
  assert.equal(suggestions[0].source, 'local_workshop_history');
  assert.equal(suggestions[0].isEvidence, false);
});
