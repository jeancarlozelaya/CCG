# Supervision Module — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default Deny**: Every unmatched path is denied (`allow read, write: if false`).
2. **Verified Identity**: All authenticated writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Admin Authority**: Bootstrapped admin (`jeancarlozelaya@gmail.com` with `email_verified == true`) or UID present in `/sup_admins/{uid}`. Users can never self-assign `role: 'admin'`.
4. **PII Isolation**: User emails live exclusively in `/sup_usuarios/{uid}/private/info`, readable/writable only by `isOwner(uid)` or `isAdmin()`.
5. **Owner Scoping on Queries**: Supervisors can only `list`/`get` their own `sup_programaciones`, `sup_reportes` (where `eliminado == false`), and `sup_hallazgos` (`resource.data.supervisorUid == request.auth.uid`). Admins have full visibility.
6. **Schedule State Locks**:
   - Once `estado == 'Realizada'`, no user (including Admin on delete) can delete it, and supervisors cannot modify it.
   - Supervisors cannot edit or delete submitted `sup_programaciones`; they may only cancel (`estado: 'Cancelada'` with `motivoCancelacion.size() >= 3`) or mark as completed (`estado: 'Realizada'`) when submitting a report.
7. **Mandatory After Photo on Closing Hallazgo**: Setting `estado == 'Cerrado'` on `sup_hallazgos` requires `fotoDespuesUrl.size() >= 10`, `accionCorrectiva.size() >= 2`, and `cerradoPor.size() >= 2`.
8. **Temporal & Structural Integrity**: Every `create` enforces `createdAt == request.time && updatedAt == request.time` and exact key sets (`hasAll` + `hasOnly`); every `update` enforces `createdAt == existing().createdAt && updatedAt == request.time` and action-scoped `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Assigned Admin Escalation**: Supervisor creates `/sup_usuarios/{ownUid}` with `role: "admin"`.
2. **Email Spoofing Without Verification**: Unverified token (`email_verified: false`) with `email: "jeancarlozelaya@gmail.com"` attempts to read `/sup_admins`.
3. **PII Leak Attempt**: Supervisor A attempts `get` on `/sup_usuarios/{supervisorBUid}/private/info`.
4. **Cross-Supervisor Schedule Scraping**: Supervisor A attempts `list` on `/sup_programaciones` without filtering `supervisorUid == ownUid`.
5. **Schedule Forgery**: Supervisor A attempts `create` on `/sup_programaciones/prog-1` with `supervisorUid: "otherUid"`.
6. **Supervisor Editing Submitted Schedule**: Supervisor A attempts `update` on own `sup_programaciones` changing `fechaProgramada` or `proyecto`.
7. **Cancelling Without Reason**: Supervisor A attempts `update` on own `sup_programaciones` setting `estado: "Cancelada"` with `motivoCancelacion: ""`.
8. **Modifying Completed Schedule**: Supervisor A attempts `update` on own `sup_programaciones` where `existing().estado == "Realizada"`.
9. **Closing Hallazgo Without After Photo**: Supervisor A attempts `update` on own `sup_hallazgos` setting `estado: "Cerrado"` with `fotoDespuesUrl: ""`.
10. **Shadow Field Injection**: Supervisor A attempts `create` on `/sup_reportes/rep-1` with extra ghost field `isApproved: true`.
11. **ID Poisoning**: Authenticated user attempts `create` on `/sup_reportes/` with doc ID `"bad id with spaces and / slashes"`.
12. **Client Timestamp Forgery**: Authenticated user attempts `create` on `/sup_programaciones/prog-2` with client-supplied `createdAt: Timestamp(2020-01-01)`.
