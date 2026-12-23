import { getDatabase } from '../db/database';
import { groupBoardSamples, type BoardGroupSummary, type BoardSample } from '../domain/board';

interface MeasurementRow {
  model: string;
  board_revision: string;
  test_point: string;
  mode: string;
  board_state: string;
  unit: string;
  value: number;
  verified_good: number;
}

export function getBoardReferenceSummaries(): BoardGroupSummary[] {
  const rows = getDatabase().getAllSync<MeasurementRow>(`
    SELECT model, board_revision, test_point, mode, board_state, unit, value, verified_good
    FROM measurements
    ORDER BY model, board_revision, test_point, mode, board_state, unit, measured_at
  `);
  const samples: BoardSample[] = rows.map((row) => ({
    value: row.value,
    verifiedGood: row.verified_good === 1,
    key: {
      model: row.model,
      boardRevision: row.board_revision,
      testPoint: row.test_point,
      mode: row.mode,
      boardState: row.board_state,
      unit: row.unit,
    },
  }));

  return groupBoardSamples(samples);
}
