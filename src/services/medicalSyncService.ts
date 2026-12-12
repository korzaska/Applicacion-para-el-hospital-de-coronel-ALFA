import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  limit,
  orderBy,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  BloodType,
  FloorNumber,
  InsuranceType,
  MedicalProfile,
  MedicalVisit,
  MobilityPreference,
  SavedRoute,
  VisitPriority,
  VisitStatus,
} from '../types/hospital';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  fullNameMax: 120,
  rutMax: 20,
  rutPattern: /^$|^[0-9kK.\-]+$/,
  phoneMax: 30,
  phonePattern: /^$|^[0-9+\-\s()]+$/,
  contactNameMax: 100,
  idPattern: /^[a-zA-Z0-9_\-]+$/,
  allergiesMaxItems: 15,
  conditionsMaxItems: 15,
  medicationsMaxItems: 20,
  listItemMaxChars: 100,
  visitTitleMax: 120,
  doctorNameMax: 100,
  notesMax: 500,
  scheduledDateMax: 32,
  departmentNameMax: 100,
};

function sanitizeStringList(items: string[], maxItems: number): string[] {
  return items
    .map((s) => s.trim().slice(0, FIELD_LIMITS.listItemMaxChars))
    .filter((s) => s.length > 0)
    .slice(0, maxItems);
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
}

export async function ensureUserAccountDoc(uid: string, displayName: string): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const cleanName = (displayName || 'Paciente').trim().slice(0, FIELD_LIMITS.fullNameMax) || 'Paciente';
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: cleanName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMedicalProfile(
  uid: string,
  onData: (profile: MedicalProfile | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/medicalProfile/summary`;
  const ref = doc(db, 'users', uid, 'medicalProfile', 'summary');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onData(snap.data() as MedicalProfile);
      } else {
        onData(null);
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );
}

export interface MedicalProfileInput {
  fullName: string;
  rut: string;
  bloodType: BloodType;
  allergies: string[];
  chronicConditions: string[];
  medications: string[];
  emergencyContactName: string;
  emergencyContactPhone: string;
  mobilityPreference: MobilityPreference;
  insurance: InsuranceType;
}

export async function saveMedicalProfile(
  uid: string,
  input: MedicalProfileInput,
  existsAlready: boolean
): Promise<void> {
  const path = `users/${uid}/medicalProfile/summary`;
  const ref = doc(db, 'users', uid, 'medicalProfile', 'summary');

  const cleanRut = input.rut.trim().slice(0, FIELD_LIMITS.rutMax);
  if (!FIELD_LIMITS.rutPattern.test(cleanRut)) {
    throw new Error('El RUT solo puede contener números, puntos, guión y la letra K.');
  }
  const cleanPhone = input.emergencyContactPhone.trim().slice(0, FIELD_LIMITS.phoneMax);
  if (!FIELD_LIMITS.phonePattern.test(cleanPhone)) {
    throw new Error('El teléfono de emergencia solo puede contener dígitos, espacios, + y guiones.');
  }

  const cleanFullName = input.fullName.trim().slice(0, FIELD_LIMITS.fullNameMax) || 'Paciente';

  const editableFields = {
    fullName: cleanFullName,
    rut: cleanRut,
    bloodType: input.bloodType,
    allergies: sanitizeStringList(input.allergies, FIELD_LIMITS.allergiesMaxItems),
    chronicConditions: sanitizeStringList(input.chronicConditions, FIELD_LIMITS.conditionsMaxItems),
    medications: sanitizeStringList(input.medications, FIELD_LIMITS.medicationsMaxItems),
    emergencyContactName: input.emergencyContactName.trim().slice(0, FIELD_LIMITS.contactNameMax),
    emergencyContactPhone: cleanPhone,
    mobilityPreference: input.mobilityPreference,
    insurance: input.insurance,
  };

  try {
    if (existsAlready) {
      await updateDoc(ref, {
        ...editableFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        ...editableFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existsAlready ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export function subscribeMedicalVisits(
  uid: string,
  onData: (visits: MedicalVisit[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/medicalVisits`;
  const q = query(
    collection(db, 'users', uid, 'medicalVisits'),
    where('ownerId', '==', uid),
    orderBy('scheduledDate', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as MedicalVisit);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );
}

export interface CreateMedicalVisitInput {
  title: string;
  departmentNodeId: string;
  departmentName: string;
  floor: FloorNumber;
  doctorName: string;
  scheduledDate: string;
  notes: string;
  priority: VisitPriority;
  status?: VisitStatus;
}

export async function createMedicalVisit(uid: string, input: CreateMedicalVisitInput): Promise<string> {
  const visitId = generateSafeId('vis');
  const path = `users/${uid}/medicalVisits/${visitId}`;
  const ref = doc(db, 'users', uid, 'medicalVisits', visitId);

  const payload = {
    id: visitId,
    ownerId: uid,
    title: input.title.trim().slice(0, FIELD_LIMITS.visitTitleMax) || 'Atención Médica',
    departmentNodeId: input.departmentNodeId.trim().slice(0, 64),
    departmentName: input.departmentName.trim().slice(0, FIELD_LIMITS.departmentNameMax),
    floor: Math.min(3, Math.max(1, Math.round(input.floor))) as FloorNumber,
    doctorName: input.doctorName.trim().slice(0, FIELD_LIMITS.doctorNameMax),
    scheduledDate: input.scheduledDate.trim().slice(0, FIELD_LIMITS.scheduledDateMax),
    notes: input.notes.trim().slice(0, FIELD_LIMITS.notesMax),
    priority: input.priority,
    status: input.status ?? 'pendiente',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    return visitId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function transitionMedicalVisitStatus(
  uid: string,
  visitId: string,
  status: VisitStatus
): Promise<void> {
  const path = `users/${uid}/medicalVisits/${visitId}`;
  const ref = doc(db, 'users', uid, 'medicalVisits', visitId);
  try {
    await updateDoc(ref, {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMedicalVisit(uid: string, visitId: string): Promise<void> {
  const path = `users/${uid}/medicalVisits/${visitId}`;
  const ref = doc(db, 'users', uid, 'medicalVisits', visitId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSavedRoutes(
  uid: string,
  onData: (routes: SavedRoute[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/savedRoutes`;
  const q = query(
    collection(db, 'users', uid, 'savedRoutes'),
    where('ownerId', '==', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as SavedRoute);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    }
  );
}

export async function createSavedRoute(
  uid: string,
  originNodeId: string,
  destinationNodeId: string,
  destinationName: string,
  accessible: boolean
): Promise<string> {
  const routeId = generateSafeId('rte');
  const path = `users/${uid}/savedRoutes/${routeId}`;
  const ref = doc(db, 'users', uid, 'savedRoutes', routeId);
  try {
    await setDoc(ref, {
      id: routeId,
      ownerId: uid,
      originNodeId: originNodeId.slice(0, 64),
      destinationNodeId: destinationNodeId.slice(0, 64),
      destinationName: destinationName.slice(0, 100),
      accessible,
      createdAt: serverTimestamp(),
    });
    return routeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSavedRoute(uid: string, routeId: string): Promise<void> {
  const path = `users/${uid}/savedRoutes/${routeId}`;
  const ref = doc(db, 'users', uid, 'savedRoutes', routeId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleCoronelVisits(uid: string): Promise<void> {
  const samples: CreateMedicalVisitInput[] = [
    {
      title: 'Control Cardiología y ECG',
      departmentNodeId: 'room_cardiologia',
      departmentName: 'Cardiología y Electrocardiograma',
      floor: 2,
      doctorName: 'Dra. Carolina Méndez',
      scheduledDate: '2026-12-14 09:30',
      notes: 'Traer examen de perfil lipídico previo y registro de presión arterial.',
      priority: 'preferente',
      status: 'pendiente',
    },
    {
      title: 'Toma de Muestras Laboratorio',
      departmentNodeId: 'room_laboratorio',
      departmentName: 'Laboratorio Clínico y Toma de Muestras',
      floor: 2,
      doctorName: 'Tecnólogo Médico',
      scheduledDate: '2026-12-13 08:00',
      notes: 'Presentarse en ayunas de 8 a 10 horas.',
      priority: 'rutina',
      status: 'pendiente',
    },
    {
      title: 'Atención Triage Urgencias',
      departmentNodeId: 'room_triage',
      departmentName: 'Triage / Selector de Demanda (ESI)',
      floor: 1,
      doctorName: 'Equipo Urgencia Adulto',
      scheduledDate: '2026-11-22 21:15',
      notes: 'Episodio febril y control respiratorio resuelto sin complicaciones.',
      priority: 'urgencia',
      status: 'completada',
    },
  ];

  for (const item of samples) {
    await createMedicalVisit(uid, item);
  }
}
