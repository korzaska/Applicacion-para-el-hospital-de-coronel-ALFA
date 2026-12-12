import React, { useMemo, useState } from 'react';
import { Navigation, Search, Siren } from 'lucide-react';
import { getDestinationsForHospital } from '../data/hospitalsIndex';
import type { FloorNumber, HospitalDataset, HospitalNode, RoomCategory } from '../types/hospital';

interface DirectoryViewProps {
  hospital: HospitalDataset;
  onNavigateToRoom: (roomId: string) => void;
}

const CATEGORY_LABELS: Record<'all' | RoomCategory, string> = {
  all: 'Todas las áreas',
  urgencia: 'Urgencias y Críticos',
  diagnostico: 'Diagnóstico e Imágenes',
  especialidades: 'Consultorios CAE',
  hospitalizacion: 'Hospitalización',
  banos: 'Baños Pacientes',
  servicios: 'Admisión y Farmacia',
  acceso: 'Accesos',
};

export function DirectoryView({ hospital, onNavigateToRoom }: DirectoryViewProps) {
  const [search, setSearch] = useState('');
  const [floorFilter, setFloorFilter] = useState<'all' | FloorNumber>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | RoomCategory>('all');

  const destinations = useMemo(() => getDestinationsForHospital(hospital), [hospital]);

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return destinations.filter((room) => {
      if (floorFilter !== 'all' && room.floor !== floorFilter) return false;
      if (categoryFilter !== 'all' && room.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        room.name.toLowerCase().includes(q) ||
        (room.shortCode ?? '').toLowerCase().includes(q) ||
        (room.corridorName ?? '').toLowerCase().includes(q) ||
        (room.description ?? '').toLowerCase().includes(q)
      );
    });
  }, [destinations, search, floorFilter, categoryFilter]);

  const handleRoomClick = (room: HospitalNode) => {
    onNavigateToRoom(room.id);
  };

  return (
    <section className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 text-balance">
              Salas, Pasillos y Unidades — {hospital.shortName}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Encuentra cualquier box de urgencia, policlínico o unidad de hospitalización y obtén indicaciones paso a paso desde tu ubicación.
            </p>
          </div>
          <div className="w-full md:w-80 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar sala, pasillo o código..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(['all', 1, 2, 3] as const).map((f) => (
              <button
                key={String(f)}
                type="button"
                onClick={() => setFloorFilter(f)}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  floorFilter === f
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f === 'all' ? 'Todos los pisos' : `Piso ${f}`}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'urgencia', 'banos', 'diagnostico', 'especialidades', 'hospitalizacion', 'servicios'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {filteredRooms.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <p className="text-base font-semibold text-slate-900">No encontramos salas con ese filtro</p>
          <p className="text-sm text-slate-600">Prueba buscando otro término o restablece los filtros de piso y categoría.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFloorFilter('all');
              setCategoryFilter('all');
            }}
            className="mt-2 min-h-[40px] px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            Ver todas las salas
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRooms.map((room) => {
            const isUrg = room.category === 'urgencia';
            return (
              <div
                key={room.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular font-semibold text-slate-800">
                        {room.shortCode ?? `P${room.floor}`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Piso {room.floor}</span>
                      <span aria-hidden="true">·</span>
                      <span>{room.corridorName}</span>
                    </div>
                    {isUrg && (
                      <span className="inline-flex items-center gap-1 font-semibold text-red-700 shrink-0">
                        <Siren className="w-3.5 h-3.5" />
                        Urgencia
                      </span>
                    )}
                  </div>

                  <h3 className="text-base font-semibold text-slate-900 leading-snug">{room.name}</h3>
                  {room.description && (
                    <p className="text-sm text-slate-600 leading-relaxed">{room.description}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-500">{room.schedule ?? 'Horario institucional'}</span>
                  <button
                    type="button"
                    onClick={() => handleRoomClick(room)}
                    className={`min-h-[40px] px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      isUrg
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'bg-sky-600 text-white hover:bg-sky-700'
                    }`}
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Cómo llegar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
