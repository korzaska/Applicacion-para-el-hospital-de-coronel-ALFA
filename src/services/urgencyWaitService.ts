import type { UrgencyLiveStatus, UrgencySummaryResponse } from '../types/hospital';

export async function fetchHospitalUrgencyStatus(
  dsscCode: number
): Promise<UrgencyLiveStatus> {
  const response = await fetch(`/api/urgencias/${dsscCode}`, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    let errorMessage = 'No se pudo consultar el estado en vivo de urgencias.';
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody?.error) {
        errorMessage = errBody.error;
      }
    } catch {
      // Ignore JSON parse errors on error response
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as UrgencyLiveStatus;
}

export async function fetchAllHospitalsUrgencySummary(): Promise<UrgencySummaryResponse> {
  const response = await fetch('/api/urgencias', {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error('No se pudo obtener el resumen de espera en urgencias.');
  }

  return (await response.json()) as UrgencySummaryResponse;
}

export function formatDsscTimestamp(isoString: string | null | undefined): string {
  if (!isoString) return 'Sin hora registrada';
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return 'Sin hora registrada';
  return parsed.toLocaleTimeString('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function describeDemandBand(
  banda: string | null | undefined
): { label: string; toneClass: string } {
  switch (banda) {
    case 'MENOS_DE_LO_HABITUAL':
      return {
        label: 'Menor demanda de lo habitual',
        toneClass: 'text-emerald-700',
      };
    case 'MAS_DE_LO_HABITUAL':
      return {
        label: 'Mayor demanda de lo habitual',
        toneClass: 'text-red-700',
      };
    case 'LO_HABITUAL':
      return {
        label: 'Demanda habitual para este horario',
        toneClass: 'text-sky-700',
      };
    default:
      return {
        label: 'Flujo operativo en curso',
        toneClass: 'text-slate-600',
      };
  }
}
