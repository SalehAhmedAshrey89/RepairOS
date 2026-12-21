export interface MeasurementContext {
  model: string;
  boardRevision: string;
  testPoint: string;
  mode: string;
  boardState: string;
  tool: string;
  conditions: string;
  value: number;
  unit: string;
  measuredAt: string;
}

export function validateMeasurement(input: MeasurementContext): string | null {
  const requiredText = [
    input.model,
    input.boardRevision,
    input.testPoint,
    input.mode,
    input.boardState,
    input.tool,
    input.conditions,
    input.unit,
  ];

  if (requiredText.some((value) => !value.trim())) {
    return 'يرجى إدخال نموذج اللوحة ومراجعتها ونقطة الاختبار والوضع والحالة والأداة وظروف الاختبار.';
  }
  if (!Number.isFinite(input.value) || input.value < 0) {
    return 'يجب أن تكون قيمة القياس رقمًا موجبًا أو صفرًا.';
  }
  if (!input.measuredAt) {
    return 'يجب تحديد وقت القياس.';
  }
  return null;
}
