import assert from 'node:assert/strict';
import test from 'node:test';
import { DIAGNOSTIC_GUIDES, findDiagnosticGuides } from '../.test-build/diagnostics.js';

test('diagnostic guides cover workshop fault categories and require evidence', () => {
  assert.equal(DIAGNOSTIC_GUIDES.length, 5);
  for (const guide of DIAGNOSTIC_GUIDES) {
    assert.ok(guide.checks.length > 0);
    assert.ok(guide.stopConditions.length > 0);
    assert.ok(guide.evidenceToRecord.length > 0);
  }
});

test('diagnostic guide search is local and case-insensitive', () => {
  assert.equal(findDiagnosticGuides('الشحن').length, 1);
  assert.equal(findDiagnosticGuides('').length, DIAGNOSTIC_GUIDES.length);
  assert.equal(findDiagnosticGuides('غير موجود').length, 0);
});
