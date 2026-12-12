import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Clock,
  ExternalLink,
  FileHeart,
  MapPin,
  Navigation,
  Phone,
  Siren,
  Users,
} from 'lucide-react';
import { HOSPITAL_LIST, findHospitalByNodeId } from '../data/hospitalsIndex';
import { fetchAllHospitalsUrgencySummary } from '../services/urgencyWaitService';
import type {
  HospitalId,
  MedicalProfile,
  MedicalVisit,
  UrgencyLiveStatus,
} from '../types/hospital';

interface HospitalSelectorScreenProps {
  profile: MedicalProfile | null;
  nextVisit: MedicalVisit | null;
  isSignedIn: boolean;
  onSelectHospital: (hospitalId: HospitalId, startEmergency?: boolean) => void;
  onOpenMedicalHistory: () => void;
  onOpenUrgencyWait: (hospitalId: HospitalId) => void;
  onNavigateToVisitRoom: (roomId: string) => void;
}

export function HospitalSelectorScreen({
  profile,
  nextVisit,
  isSignedIn,
  onSelectHospital,
  onOpenMedicalHistory,
  onOpenUrgencyWait,
  onNavigateToVisitRoom,
}: HospitalSelectorScreenProps) {
  const visitHospital = nextVisit ? findHospitalByNodeId(nextVisit.departmentNodeId) : undefined;
  const [liveByCode, setLiveByCode] = useState<Record<string, UrgencyLiveStatus | null>>({});
  const [loadingLive, setLoadingLive] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    fetchAllHospitalsUrgencySummary()
      .then((res) => {
        if (!cancelled) {
          setLiveByCode(res.hospitals ?? {});
        }
      })
      .catch(() => {
        // Silent fallback: cards still render official DSSC link and button
      })
      .finally(() => {
        if (!cancelled) setLoadingLive(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean Top Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display">
            RutaSalud Biobío
          </span>

          <div className="hidden md:flex items-center gap-6 text-sm text-slate-600">
            <button
              type="button"
              onClick={() => onOpenUrgencyWait('coronel')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Espera en Urgencias
            </button>
            <span className="whitespace-nowrap text-slate-400">
              Coronel · Concepción · Lota
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenMedicalHistory}
            className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <FileHeart className="w-4 h-4" />
            <span>{isSignedIn ? 'Mi Historial Médico' : 'Sincronizar Historial'}</span>
          </button>
        </div>
      </header>

      {/* Main Selection Menu */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold text-sky-700 tracking-wide">
              Navegación interior hospitalaria
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance">
              Elige el hospital que necesitas recorrer
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Selecciona tu establecimiento para ver los planos por piso, consultar cuántas personas esperan en urgencias en vivo y recibir indicaciones paso a paso sincronizadas con tu historial médico.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenUrgencyWait('coronel')}
            className="self-start lg:self-auto min-h-[44px] px-4 py-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Users className="w-4 h-4 text-red-600" />
            <span>Consultar espera en urgencias (DSSC)</span>
          </button>
        </div>

        {/* Synced Upcoming Visit Shortcut if logged in */}
        {nextVisit && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-sky-700 font-medium">
                <span>Próxima hora sincronizada</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{nextVisit.scheduledDate}</span>
                {visitHospital && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{visitHospital.shortName}</span>
                  </>
                )}
              </div>
              <p className="text-base font-semibold text-slate-900">
                {nextVisit.title} — {nextVisit.departmentName} (Piso {nextVisit.floor})
              </p>
              {profile && (
                <p className="text-xs text-slate-500">
                  Paciente: {profile.fullName} · Grupo {profile.bloodType} ·{' '}
                  {profile.mobilityPreference === 'wheelchair'
                    ? 'Ruta accesible activada'
                    : 'Ruta estándar'}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigateToVisitRoom(nextVisit.departmentNodeId)}
              className="min-h-[44px] px-4 py-2.5 text-xs font-semibold text-white bg-sky-600 rounded-xl hover:bg-sky-700 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <Navigation className="w-4 h-4" />
              <span>Ir directo a mi sala</span>
            </button>
          </div>
        )}

        {/* 3 Complete Hospital Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {HOSPITAL_LIST.map((hospital) => {
            const roomCount = hospital.nodes.filter((n) => n.kind === 'room').length;
            const emergencyCount = hospital.nodes.filter(
              (n) => n.category === 'urgencia' && n.kind === 'room'
            ).length;
            const liveStatus = liveByCode[String(hospital.dsscCode)] ?? null;

            return (
              <article
                key={hospital.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-6 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 shrink-0">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold text-slate-700 font-mono-tabular">
                      {hospital.city}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-xl font-bold text-slate-900 leading-snug text-balance">
                      {hospital.shortName}
                    </h2>
                    <p className="text-xs font-medium text-slate-500">{hospital.name}</p>
                    <p className="text-xs text-slate-600 pt-1">{hospital.complexity}</p>
                  </div>

                  {/* Unboxed tabular stats */}
                  <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>{hospital.address}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="font-mono-tabular">{hospital.emergencyPhone}</span>
                    </div>
                    <div className="pt-1 flex flex-wrap items-center gap-2 text-slate-700 font-medium">
                      <span className="font-mono-tabular">{hospital.floors.length} pisos</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{roomCount} salas y unidades</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-red-700">
                        {emergencyCount} áreas urgencia
                      </span>
                    </div>
                  </div>

                  {/* Live DSSC Emergency Wait Row */}
                  <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-slate-500">
                      <span>Urgencia en línea (DSSC)</span>
                      <a
                        href={hospital.dsscPortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-sky-700 hover:underline font-medium whitespace-nowrap"
                      >
                        <span>Portal</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    {loadingLive ? (
                      <p className="text-slate-400 font-mono-tabular">Consultando espera...</p>
                    ) : liveStatus ? (
                      <div className="flex flex-wrap items-center gap-2 text-slate-900 font-semibold font-mono-tabular">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-red-600" />
                          {liveStatus.personas_esperando ?? '—'} esperando
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                          <Clock className="w-3.5 h-3.5 text-slate-500" />
                          {typeof liveStatus.espera_referencial_min === 'number'
                            ? `~${liveStatus.espera_referencial_min} min ref.`
                            : 'Según Triage'}
                        </span>
                      </div>
                    ) : (
                      <p className="text-slate-500">
                        Consulta disponibilidad en el portal oficial DSSC.
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="pt-4 border-t border-slate-100 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => onSelectHospital(hospital.id, false)}
                    className="w-full min-h-[44px] px-4 py-2.5 bg-sky-600 text-white text-sm font-semibold rounded-xl hover:bg-sky-700 transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <span>Ingresar al mapa interior</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenUrgencyWait(hospital.id)}
                    className="w-full min-h-[40px] px-4 py-2 bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold rounded-xl hover:bg-slate-100 transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <Users className="w-4 h-4 text-sky-700" />
                    <span>Ver personas en espera en urgencia</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectHospital(hospital.id, true)}
                    className="w-full min-h-[40px] px-4 py-2 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl hover:bg-red-100 transition-colors inline-flex items-center justify-center gap-2"
                  >
                    <Siren className="w-4 h-4" />
                    <span>Ir directo a Triage Urgencias</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </main>

      {/* Bottom Attribution Banner */}
      <footer className="mt-8 bg-slate-100 border-t border-slate-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="text-sm font-semibold text-black">
            Desarrollado por Ignacio Durán Alveal
          </span>
          <span className="text-xs font-medium text-black">
            RutaSalud Biobío · Coronel · Concepción · Lota
          </span>
        </div>
      </footer>
    </div>
  );
}
