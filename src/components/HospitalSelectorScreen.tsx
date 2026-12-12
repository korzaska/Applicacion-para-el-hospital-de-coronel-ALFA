import React from 'react';
import {
  ArrowRight,
  Building2,
  FileHeart,
  MapPin,
  Navigation,
  Phone,
  Siren,
} from 'lucide-react';
import { HOSPITAL_LIST, findHospitalByNodeId } from '../data/hospitalsIndex';
import type { HospitalId, MedicalProfile, MedicalVisit } from '../types/hospital';

interface HospitalSelectorScreenProps {
  profile: MedicalProfile | null;
  nextVisit: MedicalVisit | null;
  isSignedIn: boolean;
  onSelectHospital: (hospitalId: HospitalId, startEmergency?: boolean) => void;
  onOpenMedicalHistory: () => void;
  onNavigateToVisitRoom: (roomId: string) => void;
}

export function HospitalSelectorScreen({
  profile,
  nextVisit,
  isSignedIn,
  onSelectHospital,
  onOpenMedicalHistory,
  onNavigateToVisitRoom,
}: HospitalSelectorScreenProps) {
  const visitHospital = nextVisit ? findHospitalByNodeId(nextVisit.departmentNodeId) : undefined;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean Top Bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display">
            RutaSalud Biobío
          </span>

          <div className="hidden md:flex items-center gap-6 text-sm text-slate-600">
            <span className="whitespace-nowrap">Red Asistencial · Coronel, Concepción y Lota</span>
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
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-semibold text-sky-700 tracking-wide">
            Navegación interior hospitalaria
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight text-balance">
            Elige el hospital que necesitas recorrer
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Selecciona tu establecimiento para ver los planos por piso, ubicar pasillos y salas de emergencia, y recibir indicaciones paso a paso sincronizadas con tu historial médico.
          </p>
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
            const emergencyCount = hospital.nodes.filter((n) => n.category === 'urgencia' && n.kind === 'room').length;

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
                    onClick={() => onSelectHospital(hospital.id, true)}
                    className="w-full min-h-[42px] px-4 py-2 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl hover:bg-red-100 transition-colors inline-flex items-center justify-center gap-2"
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
