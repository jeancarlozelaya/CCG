/**
 * Phase 0 TDD — Dirty Dozen Security Spec Test Definitions
 * Validates that every adversarial payload in security_spec.md is rejected by firestore.rules.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: { uid: string; email: string; email_verified: boolean };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Assigned Admin Escalation',
    actor: { uid: 'sup-1', email: 'sup1@example.com', email_verified: true },
    operation: 'create',
    path: '/sup_usuarios/sup-1',
    payload: { uid: 'sup-1', nombre: 'Fake Admin', role: 'admin', estado: 'Activo' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Email Spoofing Without Verification',
    actor: { uid: 'attacker', email: 'jeancarlozelaya@gmail.com', email_verified: false },
    operation: 'list',
    path: '/sup_admins',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'PII Leak Attempt on Other User Email',
    actor: { uid: 'sup-1', email: 'sup1@example.com', email_verified: true },
    operation: 'get',
    path: '/sup_usuarios/sup-2/private/info',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-Supervisor Schedule Scraping',
    actor: { uid: 'sup-1', email: 'sup1@example.com', email_verified: true },
    operation: 'list',
    path: '/sup_programaciones',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Schedule Forgery for Another Supervisor',
    actor: { uid: 'sup-1', email: 'sup1@example.com', email_verified: true },
    operation: 'create',
    path: '/sup_programaciones/prog-forged',
    payload: { supervisorUid: 'sup-2', supervisor: 'Otro', proyecto: 'ECONO', estado: 'Programada' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Supervisor Editing Submitted Schedule Date/Project',
    actor: { uid: 'sup-1', email: 'sup1@example.com', email_verified: true },
    operation: 'update',
    path: '/sup_programaciones/prog-own',
    payload: { fechaProgramada: '2026-12-25', proyecto: 'CITY MALL' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Cancelling Schedule Without Mandatory Reason',
    actor: { uid: 'sup-1', email: 'sup1@example.com', email_verified: true },
    operation: 'update',
    path: '/sup_programaciones/prog-own',
    payload: { estado: 'Cancelada', motivoCancelacion: '' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Modifying Completed Schedule (Terminal State Lock)',
    actor: { uid: 'sup-1', email: 'sup1@example.com', email_verified: true },
    operation: 'update',
    path: '/sup_programaciones/prog-realizada',
    payload: { estado: 'Cancelada', motivoCancelacion: 'Intento post-cierre' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Closing Hallazgo Without After Photo',
    actor: { uid: 'sup-1', email: 'sup1@example.com', email_verified: true },
    operation: 'update',
    path: '/sup_hallazgos/HAL-1',
    payload: { estado: 'Cerrado', fotoDespuesUrl: '', accionCorrectiva: 'Listo', cerradoPor: 'Juan' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Shadow Field Injection on Report Create',
    actor: { uid: 'sup-1', email: 'sup1@example.com', email_verified: true },
    operation: 'create',
    path: '/sup_reportes/rep-shadow',
    payload: { reporteId: 'rep-shadow', supervisorUid: 'sup-1', isApproved: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'ID Poisoning with Invalid Document ID Characters',
    actor: { uid: 'sup-1', email: 'sup1@example.com', email_verified: true },
    operation: 'create',
    path: '/sup_reportes/bad id with spaces',
    payload: { reporteId: 'bad id with spaces', supervisorUid: 'sup-1' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client Timestamp Forgery on Create',
    actor: { uid: 'sup-1', email: 'sup1@example.com', email_verified: true },
    operation: 'create',
    path: '/sup_programaciones/prog-ts',
    payload: { supervisorUid: 'sup-1', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
];
