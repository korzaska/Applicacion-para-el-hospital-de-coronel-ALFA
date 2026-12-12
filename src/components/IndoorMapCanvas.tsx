import React, { useMemo, useState } from 'react';
import {
  Accessibility,
  ArrowUpDown,
  Compass,
  Cross,
  LocateFixed,
  Maximize2,
  Stethoscope,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ComputedRoute, FloorNumber, HospitalDataset, HospitalNode } from '../types/hospital';

interface IndoorMapCanvasProps {
  hospital: HospitalDataset;
  activeFloor: FloorNumber;
  onChangeFloor: (floor: FloorNumber) => void;
  originId: string;
  destinationId: string;
  route: ComputedRoute | null;
  activeStepIndex: number;
  selectedNode: HospitalNode | null;
  onSelectNode: (node: HospitalNode) => void;
  onSetAsOrigin: (nodeId: string) => void;
  onSetAsDestination: (nodeId: string) => void;
}

export function IndoorMapCanvas({
  hospital,
  activeFloor,
  onChangeFloor,
  originId,
  destinationId,
  route,
  activeStepIndex,
  selectedNode,
  onSelectNode,
  onSetAsOrigin,
  onSetAsDestination,
}: IndoorMapCanvasProps) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const floorZones = useMemo(
    () => hospital.zones.filter((z) => z.floor === activeFloor),
    [hospital, activeFloor]
  );

  const floorNodes = useMemo(
    () => hospital.nodes.filter((n) => n.floor === activeFloor),
    [hospital, activeFloor]
  );

  const floorEdges = useMemo(() => {
    const idsOnFloor = new Set(floorNodes.map((n) => n.id));
    return hospital.edges.filter((e) => idsOnFloor.has(e.from) && idsOnFloor.has(e.to));
  }, [hospital, floorNodes]);

  const nodeById = useMemo(() => new Map(hospital.nodes.map((n) => [n.id, n])), [hospital]);

  // Build polyline segments for the active route on the currently viewed floor
  const routeSegmentsOnFloor = useMemo(() => {
    if (!route || route.nodeIds.length < 2) return [];
    const segments: Array<{ x1: number; y1: number; x2: number; y2: number; completed: boolean }> = [];
    const activeNodeId = route.steps[activeStepIndex]?.nodeId;
    const activePathIdx = activeNodeId ? route.nodeIds.indexOf(activeNodeId) : 0;

    for (let i = 0; i < route.nodeIds.length - 1; i++) {
      const a = nodeById.get(route.nodeIds[i]);
      const b = nodeById.get(route.nodeIds[i + 1]);
      if (!a || !b) continue;
      if (a.floor === activeFloor && b.floor === activeFloor) {
        segments.push({
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          completed: i < activePathIdx,
        });
      }
    }
    return segments;
  }, [route, activeFloor, activeStepIndex, nodeById]);

  const currentStep = route?.steps[activeStepIndex];
  const isEmergencyDest = route?.destination.category === 'urgencia';
  const floorInfo = hospital.floors.find((f) => f.floor === activeFloor);

  const handleZoomIn = () => setZoom((z) => Math.min(2.1, Number((z + 0.2).toFixed(2))));
  const handleZoomOut = () => setZoom((z) => Math.max(0.8, Number((z - 0.2).toFixed(2))));
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, [data-room-node]')) return;
    setDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setPan({
      x: Math.max(-280, Math.min(280, e.clientX - dragStart.x)),
      y: Math.max(-180, Math.min(180, e.clientY - dragStart.y)),
    });
  };

  const handlePointerUp = () => setDragging(false);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
      {/* Floor Selector & Metadata Header */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl" role="tablist" aria-label="Pisos del hospital">
          {hospital.floors.map((f) => {
            const isActive = f.floor === activeFloor;
            const hasRouteOnFloor = route?.floorsTraversed.includes(f.floor);
            return (
              <button
                key={f.floor}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onChangeFloor(f.floor)}
                className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{f.label}</span>
                {hasRouteOnFloor && !isActive && (
                  <span className="text-[11px] font-normal text-sky-700">· Ruta</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="font-medium text-slate-700">{floorInfo?.subtitle}</span>
          {route && currentStep && currentStep.floor !== activeFloor && (
            <button
              type="button"
              onClick={() => onChangeFloor(currentStep.floor)}
              className="px-2.5 py-1 text-xs font-medium text-sky-700 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
            >
              Volver a Piso {currentStep.floor}
            </button>
          )}
        </div>
      </div>

      {/* Interactive SVG Blueprint Viewport */}
      <div
        className={`relative w-full h-[380px] sm:h-[460px] lg:h-[540px] bg-slate-50 overflow-hidden select-none ${
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        {/* Subtle Architectural Grid */}
        <div
          className="absolute inset-0 pointer-events-none opacity-40"
          style={{
            backgroundImage:
              'linear-gradient(to right, #e2e8f0 1px, transparent 1px), linear-gradient(to bottom, #e2e8f0 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        {/* Zoom Controls */}
        <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5 bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Acercar mapa"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Alejar mapa"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Restablecer vista del plano"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>

        {/* Compass North Indicator */}
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 px-2.5 py-1.5 bg-white/95 border border-slate-200 rounded-lg text-[11px] font-medium text-slate-600 pointer-events-none">
          <Compass className="w-3.5 h-3.5 text-slate-500" />
          <span>{hospital.compassLabel}</span>
        </div>

        <svg
          viewBox="0 0 1000 590"
          className="w-full h-full"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: dragging ? 'none' : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {/* Outer Building Footprint */}
          <rect
            x="28"
            y="24"
            width="944"
            height="542"
            rx="18"
            fill="#ffffff"
            stroke="#cbd5e1"
            strokeWidth="2"
          />

          {/* Wing & Corridor Zones */}
          {floorZones.map((zone, idx) => {
            if (zone.tone === 'corridor') {
              return (
                <g key={`z-${idx}`}>
                  <rect
                    x={zone.x}
                    y={zone.y}
                    width={zone.width}
                    height={zone.height}
                    rx="6"
                    fill="#f1f5f9"
                    stroke="#cbd5e1"
                    strokeWidth="1"
                  />
                </g>
              );
            }
            const fillMap = {
              neutral: '#f8fafc',
              clinical: '#f0f9ff',
              emergency: '#fef2f2',
            };
            const strokeMap = {
              neutral: '#e2e8f0',
              clinical: '#bae6fd',
              emergency: '#fecaca',
            };
            const textMap = {
              neutral: '#475569',
              clinical: '#0369a1',
              emergency: '#b91c1c',
            };
            return (
              <g key={`z-${idx}`}>
                <rect
                  x={zone.x}
                  y={zone.y}
                  width={zone.width}
                  height={zone.height}
                  rx="12"
                  fill={fillMap[zone.tone]}
                  stroke={strokeMap[zone.tone]}
                  strokeWidth="1.2"
                />
                <text
                  x={zone.x + 14}
                  y={zone.y + 22}
                  fill={textMap[zone.tone]}
                  fontSize="11"
                  fontWeight="600"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {zone.label}
                </text>
              </g>
            );
          })}

          {/* Corridor Centerlines */}
          {floorEdges.map((edge) => {
            const a = nodeById.get(edge.from);
            const b = nodeById.get(edge.to);
            if (!a || !b) return null;
            return (
              <line
                key={edge.id}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="#cbd5e1"
                strokeWidth="3"
                strokeLinecap="round"
              />
            );
          })}

          {/* Corridor Waypoint Labels */}
          {floorNodes
            .filter((n) => n.kind === 'corridor' || n.kind === 'ramp')
            .map((n) => (
              <g key={n.id}>
                <circle cx={n.x} cy={n.y} r="4" fill="#94a3b8" />
                {n.kind === 'ramp' && (
                  <text
                    x={n.x}
                    y={n.y - 12}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#047857"
                  >
                    Rampa Accesible
                  </text>
                )}
              </g>
            ))}

          {/* Active Route Path Overlay */}
          {routeSegmentsOnFloor.map((seg, idx) => (
            <g key={`rseg-${idx}`}>
              <line
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke={isEmergencyDest ? '#dc2626' : '#0284c7'}
                strokeWidth="7"
                strokeLinecap="round"
                strokeOpacity={seg.completed ? 0.3 : 0.95}
              />
              {!seg.completed && (
                <line
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke="#ffffff"
                  strokeWidth="2"
                  strokeDasharray="6 8"
                  strokeLinecap="round"
                />
              )}
            </g>
          ))}

          {/* Rooms, Entrances, Elevators & Stairs */}
          {floorNodes
            .filter((n) => n.kind !== 'corridor' && n.kind !== 'ramp')
            .map((node) => {
              const w = node.width ?? 130;
              const h = node.height ?? 58;
              const x = node.x - w / 2;
              const y = node.y - h / 2;
              const isOrigin = node.id === originId;
              const isDest = node.id === destinationId;
              const isSelected = selectedNode?.id === node.id;
              const isUrg = node.category === 'urgencia';
              const isRestroom = node.category === 'banos';
              const isConnector = node.kind === 'elevator' || node.kind === 'stairs';

              let fill = '#ffffff';
              let stroke = '#94a3b8';
              let titleColor = '#0f172a';

              if (isUrg) {
                fill = '#fff1f2';
                stroke = '#f87171';
                titleColor = '#991b1b';
              } else if (isRestroom) {
                fill = '#f0fdfa';
                stroke = '#2dd4bf';
                titleColor = '#115e59';
              } else if (node.kind === 'entrance') {
                fill = '#ecfdf5';
                stroke = '#34d399';
                titleColor = '#065f46';
              } else if (isConnector) {
                fill = node.kind === 'elevator' ? '#eff6ff' : '#f8fafc';
                stroke = node.kind === 'elevator' ? '#60a5fa' : '#94a3b8';
              }

              if (isDest) {
                stroke = isUrg ? '#dc2626' : '#0284c7';
              } else if (isOrigin) {
                stroke = '#059669';
              }

              return (
                <g
                  key={node.id}
                  data-room-node={node.id}
                  onClick={() => onSelectNode(node)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.name}, Piso ${node.floor}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectNode(node);
                    }
                  }}
                >
                  {(isDest || isSelected) && (
                    <rect
                      x={x - 4}
                      y={y - 4}
                      width={w + 8}
                      height={h + 8}
                      rx="13"
                      fill="none"
                      stroke={isDest ? (isUrg ? '#dc2626' : '#0284c7') : '#0f172a'}
                      strokeWidth="2"
                      strokeDasharray={isDest ? undefined : '4 3'}
                    />
                  )}
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx="10"
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isOrigin || isDest ? '2.5' : '1.4'}
                  />
                  {/* Short Code Header */}
                  <text
                    x={node.x}
                    y={y + 17}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill={isUrg ? '#b91c1c' : '#64748b'}
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {node.shortCode ?? ''}
                    {isOrigin ? ' · ORIGEN' : isDest ? ' · DESTINO' : ''}
                  </text>
                  {/* Room Name (wrapped cleanly in max 2 lines) */}
                  <foreignObject x={x + 6} y={y + 21} width={w - 12} height={h - 24}>
                    <div
                      className="w-full h-full flex items-center justify-center text-center leading-tight font-semibold px-0.5"
                      style={{
                        fontSize: isConnector ? '10px' : '10.5px',
                        color: titleColor,
                        fontFamily: 'var(--font-display)',
                      }}
                    >
                      {node.name}
                    </div>
                  </foreignObject>
                </g>
              );
            })}

          {/* Live User Position Marker for Active Step */}
          {currentStep && currentStep.floor === activeFloor && (
            <g transform={`translate(${currentStep.x}, ${currentStep.y})`} className="pointer-events-none">
              <circle
                r="16"
                fill={isEmergencyDest ? '#dc2626' : '#0284c7'}
                fillOpacity="0.18"
              />
              <circle
                r="9"
                fill={isEmergencyDest ? '#dc2626' : '#0284c7'}
                stroke="#ffffff"
                strokeWidth="3"
              />
              <g transform="translate(0, -24)">
                <rect x="-42" y="-12" width="84" height="20" rx="6" fill="#0f172a" />
                <text
                  x="0"
                  y="2"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="600"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Paso {currentStep.index + 1} · Aquí
                </text>
              </g>
            </g>
          )}
        </svg>
      </div>

      {/* Selected Room Quick Action Strip + Map Legend */}
      <div className="px-4 py-3 border-t border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {selectedNode ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono-tabular font-semibold text-slate-700">
                  {selectedNode.shortCode ?? `P${selectedNode.floor}`}
                </span>
                <span aria-hidden="true">·</span>
                <span>Piso {selectedNode.floor}</span>
                {selectedNode.schedule && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{selectedNode.schedule}</span>
                  </>
                )}
              </div>
              <p className="text-sm font-semibold text-slate-900 truncate mt-0.5">{selectedNode.name}</p>
              {selectedNode.description && (
                <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">{selectedNode.description}</p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSetAsOrigin(selectedNode.id)}
                className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                Estoy aquí
              </button>
              <button
                type="button"
                onClick={() => onSetAsDestination(selectedNode.id)}
                className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Stethoscope className="w-3.5 h-3.5" />
                Ir a esta sala
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Cross className="w-3.5 h-3.5 text-red-600" />
              Salas de Urgencia
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-teal-50 border border-teal-400 inline-block" aria-hidden="true" />
              Baños Pacientes
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Accessibility className="w-3.5 h-3.5 text-sky-600" />
              Ascensor / Rampa Accesible
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              Escaleras
            </span>
            <span className="text-slate-500">Toca cualquier sala en el plano para ver detalles o iniciar ruta</span>
          </div>
        )}
      </div>
    </div>
  );
}
