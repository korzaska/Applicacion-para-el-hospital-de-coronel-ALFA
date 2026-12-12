import type { HospitalDataset, HospitalId, HospitalNode } from '../types/hospital';
import {
  ARCHITECTURAL_ZONES,
  FLOOR_METADATA,
  HOSPITAL_EDGES,
  HOSPITAL_INFO,
  HOSPITAL_NODES,
} from './coronelHospitalMap';
import { CONCEPCION_HOSPITAL } from './concepcionHospitalMap';
import { LOTA_HOSPITAL } from './lotaHospitalMap';

export const CORONEL_HOSPITAL: HospitalDataset = {
  id: 'coronel',
  dsscCode: 118105,
  dsscPortalUrl: 'https://urgencias.dssc.cl/consulta/recinto/118105',
  name: HOSPITAL_INFO.name,
  shortName: 'Hospital de Coronel',
  city: 'Coronel',
  address: HOSPITAL_INFO.address,
  emergencyPhone: HOSPITAL_INFO.emergencyPhone,
  complexity: 'Mediana complejidad · Red Servicio de Salud Concepción',
  compassLabel: 'Norte · Av. Manuel Montt (Sur)',
  defaultOriginId: 'ent_principal',
  defaultEmergencyRoomId: 'room_triage',
  quickShortcuts: [
    { id: 'room_triage', label: 'Triage Urgencias', urgent: true },
    { id: 'room_urg_adulto', label: 'Urgencia Adulto', urgent: true },
    { id: 'room_urg_ped', label: 'Urgencia Pediátrica', urgent: true },
    { id: 'room_rayos', label: 'Imagenología / Rayos X', urgent: false },
    { id: 'room_laboratorio', label: 'Laboratorio (Piso 2)', urgent: false },
    { id: 'room_farmacia', label: 'Farmacia', urgent: false },
    { id: 'room_banos_p1_hall', label: 'Baños Pacientes', urgent: false },
  ],
  floors: FLOOR_METADATA,
  zones: ARCHITECTURAL_ZONES,
  nodes: HOSPITAL_NODES,
  edges: HOSPITAL_EDGES,
};

export const HOSPITALS: Record<HospitalId, HospitalDataset> = {
  coronel: CORONEL_HOSPITAL,
  concepcion: CONCEPCION_HOSPITAL,
  lota: LOTA_HOSPITAL,
};

export const HOSPITAL_LIST: HospitalDataset[] = [
  CORONEL_HOSPITAL,
  CONCEPCION_HOSPITAL,
  LOTA_HOSPITAL,
];

export function getDestinationsForHospital(hospital: HospitalDataset): HospitalNode[] {
  return hospital.nodes.filter((n) => n.kind === 'room' || n.kind === 'entrance');
}

export function findHospitalByNodeId(nodeId: string): HospitalDataset | undefined {
  return HOSPITAL_LIST.find((h) => h.nodes.some((n) => n.id === nodeId));
}
