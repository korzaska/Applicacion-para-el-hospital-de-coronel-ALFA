import React, { useState } from 'react';
import {
  Accessibility,
  AlertCircle,
  ArrowRight,
  ArrowUpDown,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CornerUpLeft,
  CornerUpRight,
  MapPin,
  Navigation,
  Siren,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getDestinationsForHospital } from '../data/hospitalsIndex';
import type { ComputedRoute, HospitalDataset, MedicalProfile, RouteStep } from '../types/hospital';

interface StepByStepPanelProps {
  hospital: HospitalDataset;
  originId: string;
  destinationId: string;
  accessible: boolean;
  route: ComputedRoute | null;
  activeStepIndex: number;
  medicalProfile: MedicalProfile | null;
  isSignedIn: boolean;
  onChangeOrigin: (id: string) => void;
  onChangeDestination: (id: string) => void;
  onToggleAccessible: () => void;
  onSelectStep: (idx: number) => void;
  onSaveRoute: () => Promise<void>;
  onQuickEmergency: () => void;
}

function StepDirectionIcon({ action }: { action: RouteStep['action'] }) {
  switch (action) {
    case 'left':
      return <CornerUpLeft className="w-5 h-5" />;
    case 'right':
      return <CornerUpRight className="w-5 h-5" />;
    case 'elevator':
    case 'stairs':
      return <ArrowUpDown className="w-5 h-5" />;
    case 'ramp':
      return <Accessibility className="w-5 h-5" />;
    case 'arrive':
      return <CheckCircle2 className="w-5 h-5" />;
    case 'start':
      return <Navigation className="w-5 h-5" />;
    default:
      return <ArrowRight className="w-5 h-5" />;
  }
}

export function StepByStepPanel({
  hospital,
  originId,
  destinationId,
  accessible,
  route,
  activeStepIndex,
  medicalProfile,
  isSignedIn,
  onChangeOrigin,
  onChangeDestination,
  onToggleAccessible,
  onSelectStep,
  onSaveRoute,
  onQuickEmergency,
}: StepByStepPanelProps) {
  const [voiceActive, setVoiceActive] = useState(false);
  const [savingRoute, setSavingRoute] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const currentStep = route?.steps[activeStepIndex];
  const isEmergency = route?.destination.category === 'urgencia';

  const speakStep = (step: RouteStep | undefined) => {
    if (!step || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(`${step.instruction}. ${step.detail}`);
    utter.lang = 'es-CL';
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
  };

  const handleStepMove = (nextIdx: number) => {
    if (!route) return;
    const clamped = Math.max(0, Math.min(route.steps.length - 1, nextIdx));
    onSelectStep(clamped);
    if (voiceActive) {
      speakStep(route.steps[clamped]);
    }
  };

  const toggleVoice = () => {
    const next = !voiceActive;
    setVoiceActive(next);
    if (next && currentStep) {
      speakStep(currentStep);
    } else if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const handleSave = async () => {
    setSavingRoute(true);
    try {
      await onSaveRoute();
      setSavedFeedback(true);
      setTimeout(() => setSavedFeedback(false), 2500);
    } finally {
      setSavingRoute(false);
    }
  };

  const destinations = getDestinationsForHospital(hospital);
  const groupedDestinations = {
    urgencia: destinations.filter((d) => d.category === 'urgencia'),
    diagnostico: destinations.filter((d) => d.category === 'diagnostico'),
    especialidades: destinations.filter((d) => d.category === 'especialidades'),
    hospitalizacion: destinations.filter((d) => d.category === 'hospitalizacion'),
    banos: destinations.filter((d) => d.category === 'banos'),
    servicios: destinations.filter((d) => d.category === 'servicios' || d.kind === 'entrance'),
  };

  return (
    <aside className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
      {/* Origin & Destination Controls */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Navegación paso a paso</h2>
          <button
            type="button"
            onClick={onQuickEmergency}
            className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Siren className="w-3.5 h-3.5" />
            Triage Urgencias
          </button>
        </div>

        <div className="space-y-2.5">
          <label className="block">
            <span className="block text-xs font-medium text-slate-600 mb-1">Punto de partida (dónde estás)</span>
            <select
              value={originId}
              onChange={(e) => onChangeOrigin(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {destinations.map((n) => (
                <option key={n.id} value={n.id}>
                  Piso {n.floor} · {n.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="block text-xs font-medium text-slate-600 mb-1">Sala o unidad de destino</span>
            <select
              value={destinationId}
              onChange={(e) => onChangeDestination(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              <optgroup label="Salas de Emergencia y Urgencias">
                {groupedDestinations.urgencia.map((n) => (
                  <option key={n.id} value={n.id}>
                    Piso {n.floor} · {n.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Diagnóstico, Rayos y Laboratorio">
                {groupedDestinations.diagnostico.map((n) => (
                  <option key={n.id} value={n.id}>
                    Piso {n.floor} · {n.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Consultorios de Especialidades (CAE)">
                {groupedDestinations.especialidades.map((n) => (
                  <option key={n.id} value={n.id}>
                    Piso {n.floor} · {n.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Hospitalización y Maternidad">
                {groupedDestinations.hospitalizacion.map((n) => (
                  <option key={n.id} value={n.id}>
                    Piso {n.floor} · {n.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Baños para Pacientes">
                {groupedDestinations.banos.map((n) => (
                  <option key={n.id} value={n.id}>
                    Piso {n.floor} · {n.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Accesos, Admisión y Farmacia">
                {groupedDestinations.servicios.map((n) => (
                  <option key={n.id} value={n.id}>
                    Piso {n.floor} · {n.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
        </div>

        {/* Accessible Routing Toggle */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onToggleAccessible}
            aria-pressed={accessible}
            className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors flex items-center gap-2 whitespace-nowrap ${
              accessible
                ? 'bg-sky-50 border-sky-200 text-sky-900'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Accessibility className="w-4 h-4 shrink-0" />
            <span>{accessible ? 'Ruta accesible activa (sin escaleras)' : 'Incluir escaleras'}</span>
          </button>

          <button
            type="button"
            onClick={toggleVoice}
            aria-pressed={voiceActive}
            aria-label={voiceActive ? 'Desactivar guía por voz' : 'Activar guía por voz'}
            className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium border transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              voiceActive
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {voiceActive ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>Voz</span>
          </button>
        </div>
      </div>

      <hr className="border-slate-200" />

      {/* Route Summary & Active Turn Banner */}
      {route && currentStep ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular font-semibold text-slate-900">
                {route.totalDistanceMeters} m
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">~{route.estimatedMinutes} min</span>
              <span aria-hidden="true">·</span>
              <span>
                {route.floorsTraversed.length > 1
                  ? `Pisos ${route.floorsTraversed.join(' → ')}`
                  : `Piso ${route.floorsTraversed[0]}`}
              </span>
            </div>

            {isSignedIn && (
              <button
                type="button"
                disabled={savingRoute}
                onClick={handleSave}
                className="text-xs font-medium text-sky-700 hover:text-sky-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Bookmark className="w-3.5 h-3.5" />
                {savedFeedback ? 'Guardada' : savingRoute ? 'Guardando...' : 'Guardar'}
              </button>
            )}
          </div>

          {/* Active Step Highlight Box */}
          <div
            className={`rounded-xl p-4 border ${
              isEmergency
                ? 'bg-red-50 border-red-200 text-red-950'
                : 'bg-sky-50 border-sky-200 text-sky-950'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isEmergency ? 'bg-red-600 text-white' : 'bg-sky-600 text-white'
                }`}
              >
                <StepDirectionIcon action={currentStep.action} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium opacity-80 flex items-center gap-1.5">
                  <span className="font-mono-tabular">
                    Paso {activeStepIndex + 1}/{route.steps.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Piso {currentStep.floor}</span>
                  {currentStep.distanceMeters > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">{currentStep.distanceMeters} m</span>
                    </>
                  )}
                </div>
                <p className="text-sm font-semibold mt-1 leading-snug">{currentStep.instruction}</p>
                <p className="text-xs opacity-90 mt-1 leading-relaxed">{currentStep.detail}</p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 mt-3.5 pt-3 border-t border-black/10">
              <button
                type="button"
                onClick={() => handleStepMove(activeStepIndex - 1)}
                disabled={activeStepIndex === 0}
                className="min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/80 text-slate-900 border border-black/10 disabled:opacity-40 hover:bg-white transition-colors flex items-center gap-1 whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4" />
                Anterior
              </button>
              <button
                type="button"
                onClick={() => handleStepMove(activeStepIndex + 1)}
                disabled={activeStepIndex === route.steps.length - 1}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-40 transition-colors flex items-center gap-1 whitespace-nowrap ${
                  isEmergency ? 'bg-red-600 hover:bg-red-700' : 'bg-sky-600 hover:bg-sky-700'
                }`}
              >
                Siguiente paso
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Synced Medical History Quick Triage Card when heading to Urgencias */}
          {isEmergency && medicalProfile && (
            <div className="rounded-xl p-3.5 bg-slate-900 text-white space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-red-400" />
                  Tarjeta Clínica para Triage
                </span>
                <span className="font-mono-tabular">{medicalProfile.bloodType}</span>
              </div>
              <div className="text-xs text-slate-200 space-y-1">
                <p>
                  <span className="text-slate-400">Paciente:</span> {medicalProfile.fullName}
                  {medicalProfile.rut ? ` · RUT ${medicalProfile.rut}` : ''}
                </p>
                <p>
                  <span className="text-slate-400">Alergias:</span>{' '}
                  {medicalProfile.allergies.length > 0
                    ? medicalProfile.allergies.join(', ')
                    : 'Sin alergias registradas'}
                </p>
                {medicalProfile.medications.length > 0 && (
                  <p>
                    <span className="text-slate-400">Medicación:</span>{' '}
                    {medicalProfile.medications.join(', ')}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Complete Step-by-Step List */}
          <div className="space-y-1 max-h-[260px] overflow-y-auto pr-1">
            {route.steps.map((step, idx) => {
              const isCurrent = idx === activeStepIndex;
              const isPassed = idx < activeStepIndex;
              return (
                <button
                  key={`${step.nodeId}-${idx}`}
                  type="button"
                  onClick={() => handleStepMove(idx)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors flex items-start gap-3 ${
                    isCurrent
                      ? 'bg-slate-100 border-slate-300 text-slate-900'
                      : isPassed
                      ? 'bg-white border-transparent text-slate-400 hover:bg-slate-50'
                      : 'bg-white border-transparent text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-mono-tabular font-semibold flex items-center justify-center shrink-0 mt-0.5 ${
                      isCurrent
                        ? isEmergency
                          ? 'bg-red-600 text-white'
                          : 'bg-sky-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold leading-snug">{step.instruction}</p>
                    <p className="text-[11px] opacity-80 mt-0.5">
                      Piso {step.floor} · {step.corridorName}
                      {step.distanceMeters > 0 ? ` · ${step.distanceMeters} m` : ''}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="py-8 text-center text-sm text-slate-500 space-y-2">
          <MapPin className="w-6 h-6 mx-auto text-slate-400" />
          <p>Selecciona un origen y un destino para calcular las indicaciones interiores.</p>
        </div>
      )}
    </aside>
  );
}
