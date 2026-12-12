# Especificación de Seguridad Firestore — RutaSalud Coronel

## 1. Invariantes de Datos

1. **Propiedad Estricta y Aislamiento de PII**: Todo documento bajo `/users/{userId}` (incluyendo `medicalProfile`, `medicalVisits` y `savedRoutes`) contiene información clínica sensible (PII/PHI). Solo el usuario autenticado con correo verificado cuyo `request.auth.uid == userId` puede leer (`get`/`list`) o escribir (`create`/`update`/`delete`). No existen lecturas globales `isSignedIn()`.
2. **Integridad de Identidad**: En creación, `uid` / `ownerId` debe coincidir exactamente con `request.auth.uid` y `userId` de la ruta. En actualización, `uid` / `ownerId` y `createdAt` son inmutables.
3. **Integridad Temporal**: `createdAt` en creación y `updatedAt` en actualización deben ser exactamente `request.time` (generados por `serverTimestamp()`).
4. **Bloqueo de Estado Terminal**: Una visita médica con estado `completada` o `cancelada` no admite modificaciones posteriores.
5. **Integridad de Arreglos y Límites de Tamaño**: `allergies` (`<= 15`), `chronicConditions` (`<= 15`), `medications` (`<= 20`) tienen límites máximos y verificación de tipo en el primer elemento si no están vacíos. Todas las cadenas de texto y IDs tienen límites de longitud y expresiones regulares validadas.
6. **Validación de IDs de Ruta**: Todo `{userId}`, `{profileId}`, `{visitId}`, `{routeId}` se valida con `isValidId()`.

## 2. Los 12 Payloads Maliciosos ("Dirty Dozen")

1. **Spoofing de Propietario en Creación**: Usuario A intenta crear `/users/userB/medicalVisits/v1` con `ownerId: "userA"` -> `PERMISSION_DENIED`.
2. **Spoofing de `ownerId` en Subcolección Propia**: Usuario A intenta crear `/users/userA/medicalVisits/v1` con `ownerId: "userB"` -> `PERMISSION_DENIED`.
3. **Lectura Cruzada de PII**: Usuario B intenta hacer `get` o `list` sobre `/users/userA/medicalProfile/summary` -> `PERMISSION_DENIED`.
4. **Campo Fantasma (Shadow Field)**: Usuario A intenta inyectar `isAdmin: true` o `verifiedClinician: true` en `medicalProfile/summary` -> `PERMISSION_DENIED` (bloqueado por `hasOnly`).
5. **Falsificación de Timestamp**: Usuario A envía `createdAt: new Date(2020, 0, 1)` en lugar de `serverTimestamp()` -> `PERMISSION_DENIED`.
6. **Mutación de Estado Terminal**: Usuario A intenta cambiar una visita que ya está en estado `completada` nuevamente a `pendiente` -> `PERMISSION_DENIED`.
7. **Inyección de ID Malicioso**: Usuario A intenta crear un documento con `visitId` de 500 caracteres o caracteres inválidos (`../../admin`) -> `PERMISSION_DENIED`.
8. **Desbordamiento de Arreglo (DoW)**: Usuario A intenta guardar `allergies` con 25 elementos o un elemento numérico `[123]` -> `PERMISSION_DENIED`.
9. **Envenenamiento de Valores (Value Poisoning)**: Usuario A intenta actualizar `bloodType` a `"INVALID_TYPE"` o `notes` a una cadena de 5000 caracteres -> `PERMISSION_DENIED`.
10. **Mutación de Campo Inmutable**: Usuario A intenta cambiar `ownerId` o `createdAt` durante un `update` en `medicalVisits` -> `PERMISSION_DENIED`.
11. **Usuario No Verificado**: Token con `email_verified: false` intenta crear o actualizar su `medicalProfile` -> `PERMISSION_DENIED`.
12. **Piso Fuera de Rango**: Usuario A intenta crear `medicalVisits` con `floor: 99` o `floor: "piso 1"` -> `PERMISSION_DENIED`.
