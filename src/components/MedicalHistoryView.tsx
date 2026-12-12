import React, { useEffect, useState } from 'react';
import {
  Accessibility,
  CalendarPlus,
  Check,
  HeartPulse,
  LogIn,
  LogOut,
  Navigation,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  HOSPITAL_LIST,
  HOSPITALS,
  findHospitalByNodeId,
  getDestinationsForHospital,
} from '../data/hospitalsIndex';
import { useAuth } from '../context/AuthContext';
import {
  createMedicalVisit,
  deleteMedicalVisit,
  deleteSavedRoute,
  FIELD_LIMITS,
  saveMedicalProfile,
  seedSampleCoronelVisits,
  transitionMedicalVisitStatus,
} from '../services/medicalSyncService';
import type {
  BloodType,
  FloorNumber,
  HospitalId,
  InsuranceType,
  MedicalProfile,
  MedicalVisit,
  MobilityPreference,
  SavedRoute,
  VisitPriority,
  VisitStatus,
} from '../types/hospital';

interface MedicalHistoryViewProps {
  activeHospitalId?: HospitalId | null;
  profile: MedicalProfile | null;
  visits: MedicalVisit[];
  savedRoutes: SavedRoute[];
  loadingData: boolean;
  onNavigateToRoom: (roomId: string) => void;
  onLaunchSavedRoute: (originId: string, destinationId: string, accessible: boolean) => void;
}

const BLOOD_TYPES: BloodType[] = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Desconocido'];
const INSURANCES: InsuranceType[] = [
  'FONASA A',
  'FONASA B',
  'FONASA C',
  'FONASA D',
  'ISAPRE',
  'PRAIS',
  'Particular',
];

const STATUS_LABEL: Record<VisitStatus, string> = {
  pendiente: 'Pendiente',
  en_curso: 'En curso',
  completada: 'Completada',
  cancelada: 'Cancelada',
};

const PRIORITY_LABEL: Record<VisitPriority, string> = {
  rutina: 'Rutina',
  preferente: 'Preferente',
  urgencia: 'Urgencia',
};

function parseCommaList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function MedicalHistoryView({
  activeHospitalId,
  profile,
  visits,
  savedRoutes,
  loadingData,
  onNavigateToRoom,
  onLaunchSavedRoute,
}: MedicalHistoryViewProps) {
  const { user, authReady, signingIn, authError, loginWithGoogle, logout } = useAuth();

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [rut, setRut] = useState('');
  const [bloodType, setBloodType] = useState<BloodType>('O+');
  const [insurance, setInsurance] = useState<InsuranceType>('FONASA B');
  const [mobilityPreference, setMobilityPreference] = useState<MobilityPreference>('standard');
  const [allergiesText, setAllergiesText] = useState('');
  const [conditionsText, setConditionsText] = useState('');
  const [medicationsText, setMedicationsText] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Visit creation form state
  const [showVisitForm, setShowVisitForm] = useState(false);
  const [visitTitle, setVisitTitle] = useState('');
  const [visitHospitalId, setVisitHospitalId] = useState<HospitalId>(activeHospitalId ?? 'coronel');
  const [visitDeptId, setVisitDeptId] = useState(() => {
    const h = HOSPITALS[activeHospitalId ?? 'coronel'];
    return h.defaultEmergencyRoomId;
  });
  const [visitDoctor, setVisitDoctor] = useState('');
  const [visitDate, setVisitDate] = useState('2026-12-15 09:00');
  const [visitPriority, setVisitPriority] = useState<VisitPriority>('rutina');
  const [visitNotes, setVisitNotes] = useState('');
  const [savingVisit, setSavingVisit] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [visitFilter, setVisitFilter] = useState<'all' | 'pendiente' | 'completada'>('all');

  const visitHospitalRooms = getDestinationsForHospital(HOSPITALS[visitHospitalId]).filter(
    (d) => d.kind === 'room'
  );

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setRut(profile.rut);
      setBloodType(profile.bloodType);
      setInsurance(profile.insurance);
      setMobilityPreference(profile.mobilityPreference);
      setAllergiesText(profile.allergies.join(', '));
      setConditionsText(profile.chronicConditions.join(', '));
      setMedicationsText(profile.medications.join(', '));
      setEmergencyContactName(profile.emergencyContactName);
      setEmergencyContactPhone(profile.emergencyContactPhone);
    } else if (user) {
      setFullName(user.displayName ?? '');
    }
  }, [profile, user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    setProfileNotice(null);
    try {
      await saveMedicalProfile(
        user.uid,
        {
          fullName,
          rut,
          bloodType,
          insurance,
          mobilityPreference,
          allergies: parseCommaList(allergiesText),
          chronicConditions: parseCommaList(conditionsText),
          medications: parseCommaList(medicationsText),
          emergencyContactName,
          emergencyContactPhone,
        },
        Boolean(profile)
      );
      setProfileNotice({
        type: 'ok',
        text: 'Historial clínico sincronizado en la nube y vinculado al mapa de movilidad.',
      });
    } catch (err) {
      setProfileNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'No pudimos guardar el perfil.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const dept = visitHospitalRooms.find((d) => d.id === visitDeptId);
    if (!dept) return;

    setSavingVisit(true);
    try {
      await createMedicalVisit(user.uid, {
        title: visitTitle,
        departmentNodeId: dept.id,
        departmentName: dept.name,
        floor: dept.floor as FloorNumber,
        doctorName: visitDoctor,
        scheduledDate: visitDate,
        notes: visitNotes,
        priority: visitPriority,
      });
      setVisitTitle('');
      setVisitDoctor('');
      setVisitNotes('');
      setShowVisitForm(false);
    } finally {
      setSavingVisit(false);
    }
  };

  const handleSeedSamples = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedSampleCoronelVisits(user.uid);
    } finally {
      setSeeding(false);
    }
  };

  const filteredVisits = visits.filter((v) => {
    if (visitFilter === 'pendiente') return v.status === 'pendiente' || v.status === 'en_curso';
    if (visitFilter === 'completada') return v.status === 'completada' || v.status === 'cancelada';
    return true;
  });

  if (!authReady) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-600">
        Verificando sesión de sincronización...
      </div>
    );
  }

  if (!user) {
    return (
      <section className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 space-y-6">
        <div className="space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700">
            <HeartPulse className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 text-balance">
            Sincroniza tu historial médico con los mapas hospitalarios del Biobío
          </h1>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Conecta tu cuenta de Google para guardar de forma privada tu ficha clínica resumida (alergias, grupo sanguíneo, medicamentos, previsión y movilidad accesible) junto con tus horas médicas en Coronel, Concepción y Lota.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 text-sm">
          <div className="space-y-1">
            <p className="font-semibold text-slate-900">1. Ruteo automático</p>
            <p className="text-xs text-slate-600 leading-relaxed">
              Tus controles médicos quedan vinculados directamente a su sala y piso en Hospital San José de Coronel.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-slate-900">2. Tarjeta Triage</p>
            <p className="text-xs text-slate-600 leading-relaxed">
              Al ir a Urgencias, tus alergias y grupo sanguíneo se muestran al instante para agilizar la atención.
            </p>
          </div>
          <div className="space-y-1">
            <p className="font-semibold text-slate-900">3. Acceso exclusivo</p>
            <p className="text-xs text-slate-600 leading-relaxed">
              Solo tú puedes leer y actualizar tus datos clínicos protegidos por Firebase Authentication.
            </p>
          </div>
        </div>

        {authError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {authError}
          </div>
        )}

        <div className="pt-2">
          <button
            type="button"
            onClick={loginWithGoogle}
            disabled={signingIn}
            className="min-h-[48px] px-6 py-3 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors inline-flex items-center gap-2.5 disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" />
            {signingIn ? 'Conectando con Google...' : 'Conectar cuenta con Google'}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {/* Account Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName ?? 'Usuario'}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-sky-100 text-sky-800 flex items-center justify-center font-semibold shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-emerald-700 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Historial sincronizado en la nube</span>
            </div>
            <p className="text-sm font-semibold text-slate-900 truncate">
              {user.displayName ?? user.email}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <LogOut className="w-3.5 h-3.5" />
          Cerrar sesión
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Clinical Summary Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900">Ficha Clínica Resumida</h2>
            <p className="text-xs text-slate-600">
              Tus datos se mantienen privados y activan alertas rápidas en Triage y rutas accesibles en el mapa.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block sm:col-span-2">
              <span className="block text-xs font-medium text-slate-700 mb-1">Nombre completo</span>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.fullNameMax}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-700 mb-1">RUT</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.rutMax}
                placeholder="12.345.678-9"
                value={rut}
                onChange={(e) => setRut(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-700 mb-1">Grupo sanguíneo</span>
              <select
                value={bloodType}
                onChange={(e) => setBloodType(e.target.value as BloodType)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {BLOOD_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-700 mb-1">Previsión</span>
              <select
                value={insurance}
                onChange={(e) => setInsurance(e.target.value as InsuranceType)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {INSURANCES.map((ins) => (
                  <option key={ins} value={ins}>
                    {ins}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-700 mb-1">Movilidad en mapa</span>
              <select
                value={mobilityPreference}
                onChange={(e) => setMobilityPreference(e.target.value as MobilityPreference)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="standard">Estándar (escaleras o ascensor)</option>
                <option value="wheelchair">Accesible (solo ascensor y rampas)</option>
              </select>
            </label>

            <label className="block sm:col-span-2">
              <span className="block text-xs font-medium text-slate-700 mb-1">
                Alergias (separadas por coma)
              </span>
              <input
                type="text"
                placeholder="Ej. Penicilina, Dipirona, Látex"
                value={allergiesText}
                onChange={(e) => setAllergiesText(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="block text-xs font-medium text-slate-700 mb-1">
                Condiciones crónicas (separadas por coma)
              </span>
              <input
                type="text"
                placeholder="Ej. Hipertensión arterial, Asma"
                value={conditionsText}
                onChange={(e) => setConditionsText(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="block text-xs font-medium text-slate-700 mb-1">
                Medicamentos habituales (separados por coma)
              </span>
              <input
                type="text"
                placeholder="Ej. Losartán 50 mg, Salbutamol"
                value={medicationsText}
                onChange={(e) => setMedicationsText(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-700 mb-1">Contacto de emergencia</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.contactNameMax}
                placeholder="Nombre completo"
                value={emergencyContactName}
                onChange={(e) => setEmergencyContactName(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-medium text-slate-700 mb-1">Teléfono emergencia</span>
              <input
                type="tel"
                maxLength={FIELD_LIMITS.phoneMax}
                placeholder="+56 9 1234 5678"
                value={emergencyContactPhone}
                onChange={(e) => setEmergencyContactPhone(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm font-mono-tabular bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </label>
          </div>

          {profileNotice && (
            <div
              className={`p-3 rounded-xl text-xs ${
                profileNotice.type === 'ok'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}
            >
              {profileNotice.text}
            </div>
          )}

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full min-h-[44px] px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors disabled:opacity-60"
          >
            {savingProfile ? 'Sincronizando ficha...' : 'Guardar ficha clínica'}
          </button>
        </form>

        {/* Right Column: Visits & Saved Routes */}
        <div className="lg:col-span-7 space-y-6">
          {/* Medical Visits Section */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Horas Médicas y Atenciones en Red Biobío
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Registra tus citas o urgencias en Coronel, Concepción o Lota y obtén la ruta directa a la sala correspondiente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowVisitForm((v) => !v)}
                className="min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-sky-600 text-white rounded-xl hover:bg-sky-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {showVisitForm ? 'Cerrar formulario' : 'Agregar atención'}
              </button>
            </div>

            {showVisitForm && (
              <form
                onSubmit={handleCreateVisit}
                className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block sm:col-span-2">
                    <span className="block text-xs font-medium text-slate-700 mb-1">Motivo o especialidad</span>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.visitTitleMax}
                      placeholder="Ej. Control Traumatología / Radiografía"
                      value={visitTitle}
                      onChange={(e) => setVisitTitle(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs font-medium text-slate-700 mb-1">Hospital</span>
                    <select
                      value={visitHospitalId}
                      onChange={(e) => {
                        const nextH = e.target.value as HospitalId;
                        setVisitHospitalId(nextH);
                        const rooms = getDestinationsForHospital(HOSPITALS[nextH]).filter(
                          (d) => d.kind === 'room'
                        );
                        if (rooms[0]) setVisitDeptId(rooms[0].id);
                      }}
                      className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {HOSPITAL_LIST.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.shortName}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-xs font-medium text-slate-700 mb-1">Sala de destino</span>
                    <select
                      value={visitDeptId}
                      onChange={(e) => setVisitDeptId(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      {visitHospitalRooms.map((d) => (
                        <option key={d.id} value={d.id}>
                          Piso {d.floor} · {d.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-xs font-medium text-slate-700 mb-1">Fecha y hora</span>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.scheduledDateMax}
                      placeholder="2026-12-15 09:30"
                      value={visitDate}
                      onChange={(e) => setVisitDate(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 text-sm font-mono-tabular bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs font-medium text-slate-700 mb-1">Profesional tratante</span>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.doctorNameMax}
                      placeholder="Dr./Dra. (opcional)"
                      value={visitDoctor}
                      onChange={(e) => setVisitDoctor(e.target.value)}
                      className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </label>

                  <label className="block">
                    <span className="block text-xs font-medium text-slate-700 mb-1">Prioridad</span>
                    <select
                      value={visitPriority}
                      onChange={(e) => setVisitPriority(e.target.value as VisitPriority)}
                      className="w-full min-h-[40px] px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    >
                      <option value="rutina">Rutina</option>
                      <option value="preferente">Preferente</option>
                      <option value="urgencia">Urgencia</option>
                    </select>
                  </label>

                  <label className="block sm:col-span-2">
                    <span className="block text-xs font-medium text-slate-700 mb-1">Indicaciones clínicas</span>
                    <textarea
                      rows={2}
                      maxLength={FIELD_LIMITS.notesMax}
                      placeholder="Ej. Venir en ayunas, traer órdenes médicas..."
                      value={visitNotes}
                      onChange={(e) => setVisitNotes(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </label>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowVisitForm(false)}
                    className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingVisit}
                    className="min-h-[38px] px-4 py-1.5 text-xs font-semibold text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:opacity-60"
                  >
                    {savingVisit ? 'Guardando...' : 'Guardar hora médica'}
                  </button>
                </div>
              </form>
            )}

            {/* Status Filter Tabs */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'pendiente', label: 'Próximas / En curso' },
                  { id: 'completada', label: 'Historial cerrado' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setVisitFilter(tab.id)}
                  className={`min-h-[34px] px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    visitFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {loadingData ? (
              <div className="space-y-3 py-4">
                <div className="h-16 bg-slate-100 rounded-xl animate-pulse" />
                <div className="h-16 bg-slate-100 rounded-xl animate-pulse" />
              </div>
            ) : filteredVisits.length === 0 ? (
              <div className="py-8 text-center space-y-3 border border-dashed border-slate-200 rounded-xl">
                <CalendarPlus className="w-7 h-7 text-slate-400 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900">Aún no tienes atenciones registradas</p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Agrega una hora médica o carga ejemplos reales del Hospital de Coronel para probar el ruteo automático.
                  </p>
                </div>
                {visits.length === 0 && (
                  <button
                    type="button"
                    onClick={handleSeedSamples}
                    disabled={seeding}
                    className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-60"
                  >
                    {seeding ? 'Cargando atenciones...' : 'Cargar atenciones de ejemplo'}
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredVisits.map((visit) => {
                  const isTerminal = visit.status === 'completada' || visit.status === 'cancelada';
                  const visitHosp = findHospitalByNodeId(visit.departmentNodeId);
                  return (
                    <div key={visit.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono-tabular font-medium text-slate-800">
                              {visit.scheduledDate}
                            </span>
                            {visitHosp && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-slate-700">{visitHosp.city}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>Piso {visit.floor}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                visit.priority === 'urgencia'
                                  ? 'font-semibold text-red-700'
                                  : 'text-slate-600'
                              }
                            >
                              {PRIORITY_LABEL[visit.priority]}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-700">
                              {STATUS_LABEL[visit.status]}
                            </span>
                          </div>
                          <h3 className="text-sm font-semibold text-slate-900">{visit.title}</h3>
                          <p className="text-xs text-slate-600">
                            {visit.departmentName}
                            {visit.doctorName ? ` · ${visit.doctorName}` : ''}
                          </p>
                          {visit.notes && <p className="text-xs text-slate-500">{visit.notes}</p>}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onNavigateToRoom(visit.departmentNodeId)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Navigation className="w-3.5 h-3.5" />
                            Cómo llegar
                          </button>

                          {!isTerminal && (
                            <button
                              type="button"
                              onClick={() =>
                                transitionMedicalVisitStatus(user.uid, visit.id, 'completada')
                              }
                              title="Marcar atención como completada"
                              className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Completar
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => deleteMedicalVisit(user.uid, visit.id)}
                            aria-label="Eliminar registro"
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Saved Frequent Routes */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Rutas Guardadas</h2>
            {savedRoutes.length === 0 ? (
              <p className="text-xs text-slate-500">
                Cuando calcules una ruta en el mapa interior, presiona &ldquo;Guardar&rdquo; para acceder rápido al llegar al hospital.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {savedRoutes.map((rt) => {
                  const routeHosp = findHospitalByNodeId(rt.destinationNodeId);
                  return (
                  <div key={rt.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{rt.destinationName}</p>
                      <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                        {routeHosp && (
                          <>
                            <span className="font-medium text-slate-700">{routeHosp.shortName}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        {rt.accessible && (
                          <span className="inline-flex items-center gap-1 text-sky-700">
                            <Accessibility className="w-3.5 h-3.5" />
                            Ruta accesible
                          </span>
                        )}
                        {!rt.accessible && <span>Ruta estándar</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onLaunchSavedRoute(rt.originNodeId, rt.destinationNodeId, rt.accessible)
                        }
                        className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 transition-colors whitespace-nowrap"
                      >
                        Iniciar ruta
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSavedRoute(user.uid, rt.id)}
                        aria-label="Eliminar ruta guardada"
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
