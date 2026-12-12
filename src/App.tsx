import React, { useEffect, useMemo, useState } from 'react';
import {
  FileHeart,
  LayoutGrid,
  Map as MapIcon,
  Navigation,
  Siren,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { IndoorMapCanvas } from './components/IndoorMapCanvas';
import { StepByStepPanel } from './components/StepByStepPanel';
import { DirectoryView } from './components/DirectoryView';
import { MedicalHistoryView } from './components/MedicalHistoryView';
import { HOSPITAL_INFO } from './data/coronelHospitalMap';
import { computeHospitalRoute, getNodeById } from './utils/pathfinding';
import {
  createSavedRoute,
  subscribeMedicalProfile,
  subscribeMedicalVisits,
  subscribeSavedRoutes,
} from './services/medicalSyncService';
import type {
  FloorNumber,
  HospitalNode,
  MedicalProfile,
  MedicalVisit,
  SavedRoute,
} from './types/hospital';

type AppTab = 'mapa' | 'salas' | 'historial';

function HospitalWayfinderShell() {
  const { user, authReady } = useAuth();

  const [activeTab, setActiveTab] = useState<AppTab>('mapa');
  const [activeFloor, setActiveFloor] = useState<FloorNumber>(1);
  const [originId, setOriginId] = useState<string>('ent_principal');
  const [destinationId, setDestinationId] = useState<string>('room_triage');
  const [accessible, setAccessible] = useState<boolean>(true);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [selectedNode, setSelectedNode] = useState<HospitalNode | null>(
    () => getNodeById('room_triage') ?? null
  );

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

  const route = useMemo(
    () => computeHospitalRoute(originId, destinationId, accessible),
    [originId, destinationId, accessible]
  );

  // Reset active step & align floor whenever origin/destination changes
  const handleSelectRouteEndpoints = (nextOrigin: string, nextDest: string) => {
    setOriginId(nextOrigin);
    setDestinationId(nextDest);
    setActiveStepIndex(0);
    const originNode = getNodeById(nextOrigin);
    if (originNode) setActiveFloor(originNode.floor);
    const destNode = getNodeById(nextDest);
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
    setActiveTab('mapa');
    handleSelectRouteEndpoints(originId, 'room_triage');
  };

  const handleNavigateToRoom = (roomId: string) => {
    setActiveTab('mapa');
    handleSelectRouteEndpoints(originId, roomId);
  };

  const handleLaunchSavedRoute = (orig: string, dest: string, acc: boolean) => {
    setAccessible(acc);
    setActiveTab('mapa');
    handleSelectRouteEndpoints(orig, dest);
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

  const quickShortcuts = [
    { id: 'room_triage', label: 'Triage Urgencias', urgent: true },
    { id: 'room_urg_adulto', label: 'Urgencia Adulto', urgent: true },
    { id: 'room_urg_ped', label: 'Urgencia Pediátrica', urgent: true },
    { id: 'room_rayos', label: 'Imagenología / Rayos X', urgent: false },
    { id: 'room_laboratorio', label: 'Laboratorio (Piso 2)', urgent: false },
    { id: 'room_farmacia', label: 'Farmacia', urgent: false },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20 md:pb-8">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('mapa')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display text-left"
          >
            RutaSalud Coronel
          </button>

          {/* Zone 2: Clean single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="Navegación principal">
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
              onClick={() => setActiveTab('historial')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'historial'
                  ? 'border-sky-600 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Historial Médico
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

        {activeTab === 'mapa' && (
          <>
            {/* Hospital Context & Synced Upcoming Appointment Strip */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-1">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 text-balance">
                  {HOSPITAL_INFO.name}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  {HOSPITAL_INFO.address} · Emergencias SAMU {HOSPITAL_INFO.emergencyPhone}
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

            {/* Quick-Tap Destination Shortcuts */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {quickShortcuts.map((sc) => {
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

        {activeTab === 'salas' && <DirectoryView onNavigateToRoom={handleNavigateToRoom} />}

        {activeTab === 'historial' && (
          <MedicalHistoryView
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
            RutaSalud Coronel · Hospital San José de Coronel
          </span>
        </div>
      </footer>

      {/* Mobile Bottom Thumb Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
        aria-label="Menú inferior"
      >
        <div className="grid grid-cols-3 h-14">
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
            onClick={() => setActiveTab('historial')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              activeTab === 'historial' ? 'text-sky-600 font-semibold' : 'text-slate-600'
            }`}
          >
            <FileHeart className="w-5 h-5" />
            <span>Mi Historial</span>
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
