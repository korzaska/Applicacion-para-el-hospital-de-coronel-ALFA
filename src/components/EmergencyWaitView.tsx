import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Clock,
  ExternalLink,
  Navigation,
  RefreshCw,
  Stethoscope,
  Users,
} from 'lucide-react';
import { HOSPITALS, HOSPITAL_LIST } from '../data/hospitalsIndex';
import {
  describeDemandBand,
  fetchHospitalUrgencyStatus,
  formatDsscTimestamp,
} from '../services/urgencyWaitService';
import type { HospitalId, TriageSeverityCode, UrgencyLiveStatus } from '../types/hospital';

interface EmergencyWaitViewProps {
  initialHospitalId: HospitalId;
  onSelectHospital?: (hospitalId: HospitalId) => void;
  onNavigateToTriage: (hospitalId: HospitalId) => void;
}

const SEVERITY_DETAILS: Record<
  TriageSeverityCode,
  { title: string; subtitle: string; barColor: string }
> = {
  C1: {
    title: 'C1 · Riesgo vital',
    subtitle: 'Atención inmediata sin espera',
    barColor: 'bg-red-600',
  },
  C2: {
    title: 'C2 · Urgencia mayor',
    subtitle: 'Prioridad alta de atención',
    barColor: 'bg-orange-500',
  },
  C3: {
    title: 'C3 · Urgencia mediana',
    subtitle: 'Evaluación médica programada por prioridad',
    barColor: 'bg-amber-500',
  },
  C4: {
    title: 'C4 · Baja complejidad',
    subtitle: 'Considera SAR o SAPU cercano si corresponde',
    barColor: 'bg-sky-600',
  },
  C5: {
    title: 'C5 · Atención general',
    subtitle: 'Recomendado resolver en CESFAM o SAPU',
    barColor: 'bg-slate-400',
  },
};

export function EmergencyWaitView({
  initialHospitalId,
  onSelectHospital,
  onNavigateToTriage,
}: EmergencyWaitViewProps) {
  const [hospitalId, setHospitalId] = useState<HospitalId>(initialHospitalId);
  const [data, setData] = useState<UrgencyLiveStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHospitalId(initialHospitalId);
  }, [initialHospitalId]);

  const hospital = HOSPITALS[hospitalId];

  const loadStatus = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const result = await fetchHospitalUrgencyStatus(hospital.dsscCode);
        setData(result);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'No fue posible consultar el estado en vivo de urgencias.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [hospital.dsscCode]
  );

  useEffect(() => {
    loadStatus(false);
  }, [loadStatus]);

  const handleSwitchHospital = (nextId: HospitalId) => {
    setHospitalId(nextId);
    onSelectHospital?.(nextId);
  };

  const demandInfo = describeDemandBand(data?.comparacion?.banda);
  const severityList = data?.por_gravedad ?? [];
  const inCareMap = new Map(
    (data?.por_gravedad_en_atencion ?? []).map((item) => [item.codigo, item])
  );
  const maxSeverityWait = Math.max(
    1,
    ...severityList.map((s) => (typeof s.cantidad === 'number' ? s.cantidad : 0))
  );

  return (
    <section className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Servicio de Salud Concepción</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">Recinto {hospital.dsscCode}</span>
              {data?.reporte?.datos_al && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    Actualizado {formatDsscTimestamp(data.reporte.datos_al)}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight text-balance">
              Personas en espera en Urgencias — {hospital.shortName}
            </h2>
            <p className="text-sm text-slate-600 max-w-2xl">
              Consulta en tiempo real cuántas personas esperan atención, cuántas están en evaluación o box y el tiempo referencial reportado por la red pública DSSC.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadStatus(true)}
              disabled={loading || refreshing}
              className="min-h-[42px] px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? 'Actualizando...' : 'Actualizar datos'}</span>
            </button>

            <a
              href={hospital.dsscPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[42px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span>Abrir urgencias.dssc.cl</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Segmented Hospital Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {HOSPITAL_LIST.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => handleSwitchHospital(h.id)}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  h.id === hospitalId
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {h.city}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigateToTriage(hospitalId)}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Navigation className="w-4 h-4" />
            <span>Ir al mapa de Triage Urgencias</span>
          </button>
        </div>
      </div>

      {/* Loading State */}
      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 animate-pulse"
            >
              <div className="h-3 w-28 bg-slate-200 rounded" />
              <div className="h-8 w-20 bg-slate-200 rounded" />
              <div className="h-3 w-36 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div className="bg-white border border-red-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-slate-900">
                No se pudo cargar la espera en línea para {hospital.shortName}
              </h3>
              <p className="text-sm text-slate-600">{error}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => loadStatus(false)}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-sky-600 rounded-xl hover:bg-sky-700 transition-colors whitespace-nowrap"
            >
              Reintentar consulta
            </button>
            <a
              href={hospital.dsscPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Ver directo en urgencias.dssc.cl</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Populated Live Dashboard */}
      {!loading && !error && data && (
        <>
          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Esperando atención</span>
                <Users className="w-4 h-4 text-red-600" />
              </div>
              <p className="text-3xl font-bold text-slate-900 font-mono-tabular">
                {data.personas_esperando ?? '—'}
              </p>
              <p className="text-xs text-slate-600">
                Personas categorizadas en sala de espera
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>En evaluación (Triage)</span>
                <Stethoscope className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-3xl font-bold text-slate-900 font-mono-tabular">
                {data.personas_en_evaluacion ?? '—'}
              </p>
              <p className="text-xs text-slate-600">
                Total en cola actual: {data.personas_en_cola ?? '—'} personas
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>En atención médica</span>
                <Users className="w-4 h-4 text-sky-600" />
              </div>
              <p className="text-3xl font-bold text-slate-900 font-mono-tabular">
                {data.personas_en_atencion ?? '—'}
              </p>
              <p className="text-xs text-slate-600">
                {typeof data.personas_atendidas_turno === 'number'
                  ? `${data.personas_atendidas_turno} atendidas en el turno`
                  : 'Pacientes dentro de box clínico'}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Espera referencial</span>
                <Clock className="w-4 h-4 text-slate-700" />
              </div>
              <p className="text-3xl font-bold text-slate-900 font-mono-tabular">
                {typeof data.espera_referencial_min === 'number'
                  ? `${data.espera_referencial_min} min`
                  : 'No disp.'}
              </p>
              <p className="text-xs text-slate-600 font-mono-tabular">
                {data.espera_referencial?.disponible &&
                data.espera_referencial.inferior_min !== null &&
                data.espera_referencial.superior_min !== null
                  ? `Rango habitual: ${data.espera_referencial.inferior_min}–${data.espera_referencial.superior_min} min`
                  : 'Según prioridad clínica Triage'}
              </p>
            </div>
          </div>

          {/* Comparison vs Historical Baseline */}
          {data.comparacion?.disponible && (
            <div className="bg-white border border-slate-200 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className={`text-sm font-semibold ${demandInfo.toneClass}`}>
                  {demandInfo.label}
                </p>
                <p className="text-xs text-slate-600">
                  En este horario suele haber alrededor de{' '}
                  <span className="font-semibold font-mono-tabular text-slate-900">
                    {data.comparacion.habitual_tipico ?? '—'}
                  </span>{' '}
                  personas en cola (rango típico entre{' '}
                  <span className="font-mono-tabular">
                    {data.comparacion.habitual_min ?? '—'}
                  </span>{' '}
                  y{' '}
                  <span className="font-mono-tabular">
                    {data.comparacion.habitual_max ?? '—'}
                  </span>
                  ).
                </p>
              </div>

              <div className="text-xs text-slate-500 font-mono-tabular shrink-0">
                Cola actual: {data.comparacion.valor_actual ?? data.personas_en_cola ?? '—'}
              </div>
            </div>
          )}

          {/* Adult vs Pediatric Unit Breakdown (when available) */}
          {data.por_unidad?.grupos && data.por_unidad.grupos.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">
                  Desglose por área de urgencia
                </h3>
                <p className="text-xs text-slate-500">
                  Separación entre atención de adultos y urgencia pediátrica reportada por el establecimiento.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
                {data.por_unidad.grupos.map((grupo) => {
                  const title =
                    grupo.clave === 'pediatrica'
                      ? 'Urgencia Pediátrica'
                      : grupo.clave === 'adulto'
                      ? 'Urgencia Adulto'
                      : `Unidad ${grupo.clave}`;

                  return (
                    <div key={grupo.clave} className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
                        <span className="text-xs text-slate-500 font-mono-tabular">
                          En cola: {grupo.personas_en_cola ?? '—'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-3 text-xs">
                        <div>
                          <p className="text-slate-500">Esperando</p>
                          <p className="text-lg font-bold text-slate-900 font-mono-tabular">
                            {grupo.personas_esperando ?? '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">En evaluación</p>
                          <p className="text-lg font-bold text-slate-900 font-mono-tabular">
                            {grupo.personas_en_evaluacion ?? '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">En atención</p>
                          <p className="text-lg font-bold text-slate-900 font-mono-tabular">
                            {grupo.personas_en_atencion ?? '—'}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Severity Breakdown Table (C1 - C5) */}
          {severityList.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Pacientes según categorización de gravedad (Triage)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    En los servicios de urgencia públicos se atiende por gravedad clínica, no por orden de llegada.
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {severityList.map((item) => {
                  const meta = SEVERITY_DETAILS[item.codigo];
                  const waitingCount = typeof item.cantidad === 'number' ? item.cantidad : 0;
                  const inCare = inCareMap.get(item.codigo)?.cantidad;
                  const barPercent = Math.round((waitingCount / maxSeverityWait) * 100);

                  return (
                    <div
                      key={item.codigo}
                      className="py-3.5 grid grid-cols-1 sm:grid-cols-12 items-center gap-3"
                    >
                      <div className="sm:col-span-5 space-y-0.5">
                        <p className="text-sm font-semibold text-slate-900">{meta.title}</p>
                        <p className="text-xs text-slate-500">{meta.subtitle}</p>
                      </div>

                      <div className="sm:col-span-4">
                        <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${meta.barColor} rounded-full`}
                            style={{ width: `${waitingCount > 0 ? Math.max(6, barPercent) : 0}%` }}
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-3 flex sm:justify-end items-center gap-4 text-xs">
                        <div className="text-left sm:text-right">
                          <span className="text-slate-500 block">Esperando</span>
                          <span className="text-sm font-bold text-slate-900 font-mono-tabular">
                            {item.suprimido ? 'Sup.' : item.cantidad ?? '—'}
                          </span>
                        </div>
                        <div className="text-left sm:text-right">
                          <span className="text-slate-500 block">En atención</span>
                          <span className="text-sm font-semibold text-slate-700 font-mono-tabular">
                            {typeof inCare === 'number' ? inCare : '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
