import type { Timestamp } from 'firebase/firestore';

export type HospitalId = 'coronel' | 'concepcion' | 'lota';

export type FloorNumber = 1 | 2 | 3;

export type RoomCategory =
  | 'acceso'
  | 'urgencia'
  | 'diagnostico'
  | 'especialidades'
  | 'hospitalizacion'
  | 'servicios'
  | 'banos';

export type NodeKind =
  | 'entrance'
  | 'room'
  | 'corridor'
  | 'elevator'
  | 'stairs'
  | 'ramp';

export interface HospitalNode {
  id: string;
  floor: FloorNumber;
  x: number; // 0..1000 SVG coordinate space
  y: number; // 0..600 SVG coordinate space
  kind: NodeKind;
  name: string;
  shortCode?: string;
  category?: RoomCategory;
  corridorName?: string;
  description?: string;
  waitEstimate?: string;
  schedule?: string;
  width?: number;
  height?: number;
}

export interface HospitalEdge {
  id: string;
  from: string;
  to: string;
  distanceMeters: number;
  corridorLabel: string;
  accessible: boolean; // false for stairs
  isFloorTransition?: boolean;
  transitionType?: 'elevator' | 'stairs';
}

export interface FloorMeta {
  floor: FloorNumber;
  label: string;
  subtitle: string;
  wings: string[];
}

export interface ArchitecturalZone {
  floor: FloorNumber;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  tone: 'neutral' | 'emergency' | 'clinical' | 'corridor';
}

export interface HospitalDataset {
  id: HospitalId;
  dsscCode: number;
  dsscPortalUrl: string;
  name: string;
  shortName: string;
  city: string;
  address: string;
  emergencyPhone: string;
  complexity: string;
  compassLabel: string;
  defaultOriginId: string;
  defaultEmergencyRoomId: string;
  quickShortcuts: Array<{ id: string; label: string; urgent: boolean }>;
  floors: FloorMeta[];
  zones: ArchitecturalZone[];
  nodes: HospitalNode[];
  edges: HospitalEdge[];
}

export interface RouteStep {
  index: number;
  nodeId: string;
  nextNodeId?: string;
  floor: FloorNumber;
  instruction: string;
  detail: string;
  corridorName: string;
  distanceMeters: number;
  action:
    | 'start'
    | 'straight'
    | 'left'
    | 'right'
    | 'elevator'
    | 'stairs'
    | 'ramp'
    | 'arrive';
  x: number;
  y: number;
}

export interface ComputedRoute {
  origin: HospitalNode;
  destination: HospitalNode;
  nodeIds: string[];
  totalDistanceMeters: number;
  estimatedMinutes: number;
  accessible: boolean;
  steps: RouteStep[];
  floorsTraversed: FloorNumber[];
}

export type BloodType =
  | 'O+'
  | 'O-'
  | 'A+'
  | 'A-'
  | 'B+'
  | 'B-'
  | 'AB+'
  | 'AB-'
  | 'Desconocido';

export type MobilityPreference = 'standard' | 'wheelchair';

export type InsuranceType =
  | 'FONASA A'
  | 'FONASA B'
  | 'FONASA C'
  | 'FONASA D'
  | 'ISAPRE'
  | 'PRAIS'
  | 'Particular';

export interface MedicalProfile {
  uid: string;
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
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type VisitPriority = 'rutina' | 'preferente' | 'urgencia';
export type VisitStatus = 'pendiente' | 'en_curso' | 'completada' | 'cancelada';

export interface MedicalVisit {
  id: string;
  ownerId: string;
  title: string;
  departmentNodeId: string;
  departmentName: string;
  floor: FloorNumber;
  doctorName: string;
  scheduledDate: string;
  notes: string;
  priority: VisitPriority;
  status: VisitStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SavedRoute {
  id: string;
  ownerId: string;
  originNodeId: string;
  destinationNodeId: string;
  destinationName: string;
  accessible: boolean;
  createdAt?: Timestamp;
}

export type TriageSeverityCode = 'C1' | 'C2' | 'C3' | 'C4' | 'C5';

export interface UrgencySeverityCount {
  codigo: TriageSeverityCode;
  cantidad: number | null;
  suprimido: boolean;
  banda: string | null;
  motivo: string | null;
}

export interface UrgencyUnitGroup {
  clave: 'adulto' | 'pediatrica' | string;
  unidades: number[];
  personas_esperando: number | null;
  personas_en_evaluacion: number | null;
  personas_en_cola: number | null;
  personas_en_atencion: number | null;
  por_gravedad?: UrgencySeverityCount[];
  por_gravedad_en_atencion?: UrgencySeverityCount[];
}

export interface UrgencyLiveStatus {
  establecimiento: {
    codigo: number;
    nombre: string;
    comuna: string;
    tipo: string;
  };
  personas_esperando: number | null;
  personas_en_evaluacion: number | null;
  personas_en_cola: number | null;
  personas_en_atencion: number | null;
  personas_atendidas_turno?: number | null;
  espera_referencial_min: number | null;
  actualizado_en: string | null;
  stale: boolean;
  officialUrl?: string;
  por_gravedad?: UrgencySeverityCount[];
  por_gravedad_en_atencion?: UrgencySeverityCount[];
  espera_referencial?: {
    disponible: boolean;
    inferior_min: number | null;
    superior_min: number | null;
    n_base: number | null;
    oficial_min: number | null;
    motivo_no_disponible: string | null;
  };
  reporte?: {
    estado: string;
    datos_al: string | null;
    edad_min: number | null;
  };
  comparacion?: {
    disponible: boolean;
    banda: 'LO_HABITUAL' | 'MENOS_DE_LO_HABITUAL' | 'MAS_DE_LO_HABITUAL' | string | null;
    valor_actual: number | null;
    habitual_min: number | null;
    habitual_tipico: number | null;
    habitual_max: number | null;
  };
  por_unidad?: {
    cubre_total: boolean;
    grupos: UrgencyUnitGroup[];
  } | null;
}

export interface UrgencySummaryResponse {
  hospitals: Record<string, UrgencyLiveStatus | null>;
  errors: Record<string, string>;
  fetchedAt: string;
}

