import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Clock,
  ExternalLink,
  FileHeart,
  LayoutGrid,
  Map as MapIcon,
  Navigation,
  Siren,
  Users,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HospitalSelectorScreen } from './components/HospitalSelectorScreen';
import { IndoorMapCanvas } from './components/IndoorMapCanvas';
import { StepByStepPanel } from './components/StepByStepPanel';
import { DirectoryView } from './components/DirectoryView';
import { MedicalHistoryView } from './components/MedicalHistoryView';
import { EmergencyWaitView } from './components/EmergencyWaitView';
import { HOSPITALS, HOSPITAL_LIST, findHospitalByNodeId } from './data/hospitalsIndex';
import { computeHospitalRoute, getNodeById } from './utils/pathfinding';
import { fetchHospitalUrgencyStatus } from './services/urgencyWaitService';
import {
  createSavedRoute,
  subscribeMedicalProfile,
  subscribeMedicalVisits,
  subscribeSavedRoutes,
} from './services/medicalSyncService';
import type {
  FloorNumber,
  HospitalId,
  HospitalNode,
  MedicalProfile,
  MedicalVisit,
  SavedRoute,
  UrgencyLiveStatus,
} from './types/hospital';

type AppTab = 'mapa' | 'salas' | 'urgencias' | 'historial';

function HospitalWayfinderShell() {
  const { user, authReady } = useAuth();

  // Pre-entry hospital menu state (null = show pre-entry Hospital Selector menu)
  const [selectedHospitalId, setSelectedHospitalId] = useState<HospitalId | null>(null);
  const [preEntryHistoryOpen, setPreEntryHistoryOpen] = useState<boolean>(false);
  const [preEntryUrgencyHospitalId, setPreEntryUrgencyHospitalId] =
    useState<HospitalId | null>(null);

  const [activeTab, setActiveTab] = useState<AppTab>('mapa');
  const [activeFloor, setActiveFloor] = useState<FloorNumber>(1);
  const [originId, setOriginId] = useState<string>('ent_principal');
  const [destinationId, setDestinationId] = useState<string>('room_triage');
  const [accessible, setAccessible] = useState<boolean>(true);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [selectedNode, setSelectedNode] = useState<HospitalNode | null>(null);

  // Live DSSC urgency status for the active hospital banner
  const [liveUrgency, setLiveUrgency] = useState<UrgencyLiveStatus | null>(null);
  const [loadingUrgencyBanner, setLoadingUrgencyBanner] = useState<boolean>(false);

  // Synced Firebase data
  const [profile, setProfile] = useState<MedicalProfile | null>(null);
  const [visits, setVisits] = useState<MedicalVisit[]>([]);
  const [savedRoutes, setSavedRoutes] = useState<SavedRoute[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setProfile(null);
      setVisits([]);
      setSavedRoutes([]);
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    setSyncError(null);

    const unsubProfile = subscribeMedicalProfile(
      uid,
      (nextProfile) => {
        setProfile(nextProfile);
        if (nextProfile?.mobilityPreference === 'wheelchair') {
          setAccessible(true);
        }
        setLoadingData(false);
      },
      (err) => {
        setSyncError(err.message);
        setLoadingData(false);
      }
    );

    const unsubVisits = subscribeMedicalVisits(
      uid,
      (nextVisits) => {
        setVisits(nextVisits);
      },
      (err) => setSyncError(err.message)
    );

    const unsubRoutes = subscribeSavedRoutes(
      uid,
      (nextRoutes) => {
        setSavedRoutes(nextRoutes);
      },
      (err) => setSyncError(err.message)
    );

    return () => {
      unsubProfile();
      unsubVisits();
      unsubRoutes();
    };
  }, [authReady, uid]);

  const activeHospital = selectedHospitalId ? HOSPITALS[selectedHospitalId] : null;

  useEffect(() => {
    if (!activeHospital) {
      setLiveUrgency(null);
      return;
    }
    let cancelled = false;
    setLoadingUrgencyBanner(true);
    fetchHospitalUrgencyStatus(activeHospital.dsscCode)
      .then((res) => {
        if (!cancelled) setLiveUrgency(res);
      })
      .catch(() => {
        if (!cancelled) setLiveUrgency(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingUrgencyBanner(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeHospital?.dsscCode]);

  const route = useMemo(() => {
    if (!activeHospital) return null;
    return computeHospitalRoute(activeHospital, originId, destinationId, accessible);
  }, [activeHospital, originId, destinationId, accessible]);

  const enterHospital = (
    hospitalId: HospitalId,
    options?: {
      origin?: string;
      destination?: string;
      accessibleMode?: boolean;
      initialTab?: AppTab;
    }
  ) => {
    const hosp = HOSPITALS[hospitalId];
    const nextOrigin = options?.origin ?? hosp.defaultOriginId;
    const nextDest = options?.destination ?? hosp.defaultEmergencyRoomId;
    setSelectedHospitalId(hospitalId);
    setPreEntryHistoryOpen(false);
    setPreEntryUrgencyHospitalId(null);
    setActiveTab(options?.initialTab ?? 'mapa');
    setOriginId(nextOrigin);
    setDestinationId(nextDest);
    setActiveStepIndex(0);
    if (options?.accessibleMode !== undefined) {
      setAccessible(options.accessibleMode);
    }
    const originNode = getNodeById(hosp, nextOrigin);
    setActiveFloor(originNode?.floor ?? 1);
    setSelectedNode(getNodeById(hosp, nextDest) ?? null);
  };

  const handleSelectRouteEndpoints = (nextOrigin: string, nextDest: string) => {
    if (!activeHospital) return;
    setOriginId(nextOrigin);
    setDestinationId(nextDest);
    setActiveStepIndex(0);
    const originNode = getNodeById(activeHospital, nextOrigin);
    if (originNode) setActiveFloor(originNode.floor);
    const destNode = getNodeById(activeHospital, nextDest);
    if (destNode) setSelectedNode(destNode);
  };

  const handleSelectStep = (idx: number) => {
    setActiveStepIndex(idx);
    const step = route?.steps[idx];
    if (step) {
      setActiveFloor(step.floor);
    }
  };

  const handleQuickEmergency = () => {
    if (!activeHospital) return;
    setActiveTab('mapa');
    handleSelectRouteEndpoints(originId, activeHospital.defaultEmergencyRoomId);
  };

  const handleNavigateToRoom = (roomId: string) => {
    const targetHospital = findHospitalByNodeId(roomId);
    if (targetHospital && targetHospital.id !== selectedHospitalId) {
      enterHospital(targetHospital.id, { destination: roomId });
      return;
    }
    if (!activeHospital && targetHospital) {
      enterHospital(targetHospital.id, { destination: roomId });
      return;
    }
    setActiveTab('mapa');
    handleSelectRouteEndpoints(originId, roomId);
  };

  const handleLaunchSavedRoute = (orig: string, dest: string, acc: boolean) => {
    const targetHospital = findHospitalByNodeId(dest) ?? activeHospital ?? HOSPITAL_LIST[0];
    enterHospital(targetHospital.id, { origin: orig, destination: dest, accessibleMode: acc });
  };

  const handleSaveCurrentRoute = async () => {
    if (!uid || !route) return;
    await createSavedRoute(
      uid,
      route.origin.id,
      route.destination.id,
      route.destination.name,
      accessible
    );
  };

  const nextUpcomingVisit = useMemo(
    () => visits.find((v) => v.status === 'pendiente' || v.status === 'en_curso') ?? null,
    [visits]
  );

  // Pre-entry Emergency Wait View (before selecting a hospital)
  if (!activeHospital && preEntryUrgencyHospitalId) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setPreEntryUrgencyHospitalId(null)}
              className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
            >
              RutaSalud Biobío
            </button>
            <button
              type="button"
              onClick={() => setPreEntryUrgencyHospitalId(null)}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-sky-600 rounded-xl hover:bg-sky-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Elegir Hospital</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6">
          <EmergencyWaitView
            initialHospitalId={preEntryUrgencyHospitalId}
            onSelectHospital={(hospId) => setPreEntryUrgencyHospitalId(hospId)}
            onNavigateToTriage={(hospId) =>
              enterHospital(hospId, {
                destination: HOSPITALS[hospId].defaultEmergencyRoomId,
              })
            }
          />
        </main>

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

  // Pre-entry Medical History View (before selecting a hospital)
  if (!activeHospital && preEntryHistoryOpen) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setPreEntryHistoryOpen(false)}
              className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
            >
              RutaSalud Biobío
            </button>
            <button
              type="button"
              onClick={() => setPreEntryHistoryOpen(false)}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-sky-600 rounded-xl hover:bg-sky-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Elegir Hospital</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6">
          <MedicalHistoryView
            activeHospitalId={selectedHospitalId}
            profile={profile}
            visits={visits}
            savedRoutes={savedRoutes}
            loadingData={loadingData}
            onNavigateToRoom={handleNavigateToRoom}
            onLaunchSavedRoute={handleLaunchSavedRoute}
          />
        </main>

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

  // Pre-entry Hospital Selection Menu
  if (!activeHospital) {
    return (
      <HospitalSelectorScreen
        profile={profile}
        nextVisit={nextUpcomingVisit}
        isSignedIn={Boolean(user)}
        onSelectHospital={(hospId, startUrg) =>
          enterHospital(hospId, {
            destination: startUrg ? HOSPITALS[hospId].defaultEmergencyRoomId : undefined,
          })
        }
        onOpenMedicalHistory={() => setPreEntryHistoryOpen(true)}
        onOpenUrgencyWait={(hospId) => setPreEntryUrgencyHospitalId(hospId)}
        onNavigateToVisitRoom={handleNavigateToRoom}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20 md:pb-8">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setSelectedHospitalId(null)}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display text-left"
          >
            RutaSalud Biobío
          </button>

          {/* Zone 2: Clean single-line nav links (5 concise links) */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium"
            aria-label="Navegación principal"
          >
            <button
              type="button"
              onClick={() => setActiveTab('mapa')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'mapa'
                  ? 'border-sky-600 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Mapa Interior
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('salas')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'salas'
                  ? 'border-sky-600 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Salas y Pasillos
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('urgencias')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'urgencias'
                  ? 'border-sky-600 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Espera Urgencias
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('historial')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'historial'
                  ? 'border-sky-600 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Historial Médico
            </button>
            <button
              type="button"
              onClick={() => setSelectedHospitalId(null)}
              className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent text-slate-600 hover:text-slate-900 transition-colors"
            >
              Hospitales
            </button>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleQuickEmergency}
              className="min-h-[40px] px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Siren className="w-4 h-4" />
              <span>Ruta a Urgencias</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 sm:pt-6 space-y-5">
        {syncError && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
            Error de sincronización con historial médico: {syncError}
          </div>
        )}

        {/* Active Hospital Switcher Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Building2 className="w-4 h-4 text-sky-700 shrink-0" />
            <span className="font-semibold text-slate-900">{activeHospital.shortName}</span>
            <span aria-hidden="true">·</span>
            <span className="hidden sm:inline">{activeHospital.city}</span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {HOSPITAL_LIST.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => enterHospital(h.id, { initialTab: activeTab })}
                className={`min-h-[32px] px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  h.id === activeHospital.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {h.city}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'mapa' && (
          <>
            {/* Hospital Context & Synced Upcoming Appointment Strip */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-1">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 text-balance">
                  {activeHospital.name}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  {activeHospital.address} · Emergencias SAMU {activeHospital.emergencyPhone}
                </p>
              </div>

              {nextUpcomingVisit ? (
                <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-sky-700">
                      Próxima atención sincronizada · {nextUpcomingVisit.scheduledDate}
                    </p>
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {nextUpcomingVisit.title} — Piso {nextUpcomingVisit.floor}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleNavigateToRoom(nextUpcomingVisit.departmentNodeId)}
                    className="min-h-[36px] px-3 py-1.5 text-xs font-semibold bg-sky-600 text-white rounded-lg hover:bg-sky-700 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Ir ahora
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveTab('historial')}
                  className="self-start lg:self-auto min-h-[38px] px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  {user
                    ? 'Ver o agregar atenciones en Mi Historial'
                    : 'Sincronizar historial médico y citas'}
                </button>
              )}
            </div>

            {/* Live DSSC Emergency Wait Status Strip */}
            <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="font-semibold text-slate-900">
                  Espera en Urgencias (DSSC en vivo)
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                {loadingUrgencyBanner ? (
                  <span className="text-slate-500 font-mono-tabular">
                    Consultando sala de espera...
                  </span>
                ) : liveUrgency ? (
                  <>
                    <span className="inline-flex items-center gap-1 font-semibold text-red-700 font-mono-tabular">
                      <Users className="w-3.5 h-3.5" />
                      {liveUrgency.personas_esperando ?? '—'} esperando
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-700 font-mono-tabular">
                      {liveUrgency.personas_en_evaluacion ?? '—'} en evaluación
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-700 font-mono-tabular">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      {typeof liveUrgency.espera_referencial_min === 'number'
                        ? `Espera ref. ~${liveUrgency.espera_referencial_min} min`
                        : 'Según prioridad Triage'}
                    </span>
                  </>
                ) : (
                  <span className="text-slate-600">
                    Consulta la cola de atención en el portal DSSC
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('urgencias')}
                  className="min-h-[34px] px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Ver detalle de espera
                </button>
                <a
                  href={activeHospital.dsscPortalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[34px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>urgencias.dssc.cl</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Quick-Tap Destination Shortcuts */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {activeHospital.quickShortcuts.map((sc) => {
                const isSelected = destinationId === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleSelectRouteEndpoints(originId, sc.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? sc.urgent
                          ? 'bg-red-600 border-red-600 text-white'
                          : 'bg-sky-600 border-sky-600 text-white'
                        : sc.urgent
                        ? 'bg-red-50 border-red-200 text-red-800 hover:bg-red-100'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>

            {/* Primary 2-Column Workspace: Map Canvas + Turn-by-Turn Instructions */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8">
                <IndoorMapCanvas
                  hospital={activeHospital}
                  activeFloor={activeFloor}
                  onChangeFloor={setActiveFloor}
                  originId={originId}
                  destinationId={destinationId}
                  route={route}
                  activeStepIndex={activeStepIndex}
                  selectedNode={selectedNode}
                  onSelectNode={setSelectedNode}
                  onSetAsOrigin={(id) => handleSelectRouteEndpoints(id, destinationId)}
                  onSetAsDestination={(id) => handleSelectRouteEndpoints(originId, id)}
                />
              </div>

              <div className="lg:col-span-4">
                <StepByStepPanel
                  hospital={activeHospital}
                  originId={originId}
                  destinationId={destinationId}
                  accessible={accessible}
                  route={route}
                  activeStepIndex={activeStepIndex}
                  medicalProfile={profile}
                  isSignedIn={Boolean(user)}
                  onChangeOrigin={(id) => handleSelectRouteEndpoints(id, destinationId)}
                  onChangeDestination={(id) => handleSelectRouteEndpoints(originId, id)}
                  onToggleAccessible={() => {
                    setAccessible((prev) => !prev);
                    setActiveStepIndex(0);
                  }}
                  onSelectStep={handleSelectStep}
                  onSaveRoute={handleSaveCurrentRoute}
                  onQuickEmergency={handleQuickEmergency}
                />
              </div>
            </div>
          </>
        )}

        {activeTab === 'salas' && (
          <DirectoryView hospital={activeHospital} onNavigateToRoom={handleNavigateToRoom} />
        )}

        {activeTab === 'urgencias' && (
          <EmergencyWaitView
            initialHospitalId={activeHospital.id}
            onSelectHospital={(hospId) => enterHospital(hospId, { initialTab: 'urgencias' })}
            onNavigateToTriage={(hospId) =>
              enterHospital(hospId, {
                destination: HOSPITALS[hospId].defaultEmergencyRoomId,
                initialTab: 'mapa',
              })
            }
          />
        )}

        {activeTab === 'historial' && (
          <MedicalHistoryView
            activeHospitalId={selectedHospitalId}
            profile={profile}
            visits={visits}
            savedRoutes={savedRoutes}
            loadingData={loadingData}
            onNavigateToRoom={handleNavigateToRoom}
            onLaunchSavedRoute={handleLaunchSavedRoute}
          />
        )}
      </main>

      {/* Bottom Attribution Banner */}
      <footer className="mt-8 bg-slate-100 border-t border-slate-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="text-sm font-semibold text-black">
            Desarrollado por Ignacio Durán Alveal
          </span>
          <span className="text-xs font-medium text-black">
            RutaSalud Biobío · {activeHospital.shortName}
          </span>
        </div>
      </footer>

      {/* Mobile Bottom Thumb Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
        aria-label="Menú inferior"
      >
        <div className="grid grid-cols-5 h-14">
          <button
            type="button"
            onClick={() => setSelectedHospitalId(null)}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600"
          >
            <Building2 className="w-5 h-5" />
            <span>Hospitales</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mapa')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeTab === 'mapa' ? 'text-sky-600 font-semibold' : 'text-slate-600'
            }`}
          >
            <MapIcon className="w-5 h-5" />
            <span>Mapa</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('salas')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeTab === 'salas' ? 'text-sky-600 font-semibold' : 'text-slate-600'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span>Salas</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('urgencias')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeTab === 'urgencias' ? 'text-sky-600 font-semibold' : 'text-slate-600'
            }`}
          >
            <Users className="w-5 h-5" />
            <span>Espera</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('historial')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeTab === 'historial' ? 'text-sky-600 font-semibold' : 'text-slate-600'
            }`}
          >
            <FileHeart className="w-5 h-5" />
            <span>Historial</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <HospitalWayfinderShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
