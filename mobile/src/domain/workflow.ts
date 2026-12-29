export type TicketStatus =
  | 'intake'
  | 'diagnosing'
  | 'waiting_parts'
  | 'in_repair'
  | 'qc'
  | 'ready'
  | 'delivered'
  | 'cancelled';

export type OperatorRole = 'technician' | 'manager' | 'owner' | 'auditor';

export type Capability =
  | 'tickets.read'
  | 'tickets.intake'
  | 'tickets.diagnose'
  | 'tickets.repair'
  | 'tickets.close'
  | 'measurements.record'
  | 'cases.manage'
  | 'quality.perform'
  | 'quality.release'
  | 'inventory.read'
  | 'inventory.consume'
  | 'inventory.manage'
  | 'suppliers.manage'
  | 'quotes.manage'
  | 'warranty.manage'
  | 'reports.view'
  | 'audit.read'
  | 'backup.export'
  | 'backup.restore'
  | 'settings.manage';

const roleCapabilities: Record<OperatorRole, ReadonlySet<Capability>> = {
  technician: new Set([
    'tickets.read',
    'tickets.intake',
    'tickets.diagnose',
    'tickets.repair',
    'measurements.record',
    'cases.manage',
    'quality.perform',
    'inventory.read',
    'inventory.consume',
  ]),
  manager: new Set([
    'tickets.read',
    'tickets.intake',
    'tickets.diagnose',
    'tickets.repair',
    'tickets.close',
    'measurements.record',
    'cases.manage',
    'quality.perform',
    'quality.release',
    'inventory.read',
    'inventory.consume',
    'inventory.manage',
    'suppliers.manage',
    'quotes.manage',
    'warranty.manage',
    'reports.view',
    'audit.read',
    'backup.export',
  ]),
  owner: new Set([
    'tickets.read',
    'tickets.intake',
    'tickets.diagnose',
    'tickets.repair',
    'tickets.close',
    'measurements.record',
    'cases.manage',
    'quality.perform',
    'quality.release',
    'inventory.read',
    'inventory.consume',
    'inventory.manage',
    'suppliers.manage',
    'quotes.manage',
    'warranty.manage',
    'reports.view',
    'audit.read',
    'backup.export',
    'backup.restore',
    'settings.manage',
  ]),
  auditor: new Set(['tickets.read', 'reports.view', 'audit.read']),
};

const transitions: Record<TicketStatus, readonly TicketStatus[]> = {
  intake: ['diagnosing', 'cancelled'],
  diagnosing: ['waiting_parts', 'in_repair', 'qc', 'cancelled'],
  waiting_parts: ['diagnosing', 'in_repair', 'cancelled'],
  in_repair: ['diagnosing', 'waiting_parts', 'qc', 'cancelled'],
  qc: ['in_repair', 'ready', 'cancelled'],
  ready: ['delivered'],
  delivered: [],
  cancelled: [],
};

export function isTicketStatus(value: string): value is TicketStatus {
  return Object.hasOwn(transitions, value);
}

export function isOperatorRole(value: string): value is OperatorRole {
  return value === 'technician' || value === 'manager' || value === 'owner' || value === 'auditor';
}

export function hasCapability(role: OperatorRole, capability: Capability): boolean {
  return roleCapabilities[role].has(capability);
}

export interface QualityCheckResult {
  required: boolean;
  result: 'pass' | 'fail' | 'na';
}

export interface TransitionContext {
  role: OperatorRole;
  authorization?: 'customer_approved' | 'warranty' | 'internal';
  cancellationReason?: string;
  qualityChecks?: QualityCheckResult[];
}

export type TransitionDenial =
  | 'invalid_transition'
  | 'role_not_permitted'
  | 'repair_not_authorized'
  | 'cancellation_reason_required'
  | 'quality_checks_missing'
  | 'quality_checks_failed';

export type TransitionDecision =
  | { allowed: true }
  | { allowed: false; reason: TransitionDenial };

export function canTransitionTicket(
  from: TicketStatus,
  to: TicketStatus,
  context: TransitionContext,
): TransitionDecision {
  if (!transitions[from].includes(to)) {
    return { allowed: false, reason: 'invalid_transition' };
  }

  const requiredCapability: Capability =
    to === 'in_repair'
      ? 'tickets.repair'
      : to === 'ready'
        ? 'quality.release'
        : to === 'delivered'
          ? 'tickets.close'
          : to === 'qc'
            ? 'quality.perform'
            : to === 'diagnosing'
              ? 'tickets.diagnose'
              : to === 'cancelled'
                ? 'tickets.close'
                : 'tickets.read';

  if (!hasCapability(context.role, requiredCapability)) {
    return { allowed: false, reason: 'role_not_permitted' };
  }
  if (to === 'in_repair' && !context.authorization) {
    return { allowed: false, reason: 'repair_not_authorized' };
  }
  if (to === 'cancelled' && !context.cancellationReason?.trim()) {
    return { allowed: false, reason: 'cancellation_reason_required' };
  }
  if (to === 'ready') {
    const requiredChecks = (context.qualityChecks ?? []).filter((check) => check.required);
    if (requiredChecks.length === 0) {
      return { allowed: false, reason: 'quality_checks_missing' };
    }
    if (requiredChecks.some((check) => check.result !== 'pass')) {
      return { allowed: false, reason: 'quality_checks_failed' };
    }
  }

  return { allowed: true };
}

export interface CaseParkingContext {
  summary: string;
  exclusions: string;
  exclusionReasons: string;
  nextHypothesis: string;
}

export function canParkCase(context: CaseParkingContext): boolean {
  return Object.values(context).every((value) => value.trim().length > 0);
}
