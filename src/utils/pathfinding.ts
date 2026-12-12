import { HOSPITAL_EDGES, HOSPITAL_NODES } from '../data/coronelHospitalMap';
import type { ComputedRoute, FloorNumber, HospitalEdge, HospitalNode, RouteStep } from '../types/hospital';

const nodeMap = new Map<string, HospitalNode>(HOSPITAL_NODES.map((n) => [n.id, n]));

function buildAdjacency(accessibleOnly: boolean): Map<string, Array<{ to: string; edge: HospitalEdge }>> {
  const adj = new Map<string, Array<{ to: string; edge: HospitalEdge }>>();
  for (const node of HOSPITAL_NODES) {
    adj.set(node.id, []);
  }
  for (const edge of HOSPITAL_EDGES) {
    if (accessibleOnly && !edge.accessible) continue;
    adj.get(edge.from)?.push({ to: edge.to, edge });
    adj.get(edge.to)?.push({ to: edge.from, edge });
  }
  return adj;
}

function getTurnDirection(prev: HospitalNode, curr: HospitalNode, next: HospitalNode): 'straight' | 'left' | 'right' {
  const v1x = curr.x - prev.x;
  const v1y = curr.y - prev.y;
  const v2x = next.x - curr.x;
  const v2y = next.y - curr.y;

  const len1 = Math.hypot(v1x, v1y);
  const len2 = Math.hypot(v2x, v2y);
  if (len1 < 1 || len2 < 1) return 'straight';

  const dot = (v1x * v2x + v1y * v2y) / (len1 * len2);
  const cross = v1x * v2y - v1y * v2x;

  if (dot > 0.82) return 'straight';
  // In SVG coordinates (y goes down), positive cross product means turning right relative to travel vector
  return cross > 0 ? 'right' : 'left';
}

export function computeHospitalRoute(
  originId: string,
  destinationId: string,
  accessibleOnly: boolean
): ComputedRoute | null {
  const origin = nodeMap.get(originId);
  const destination = nodeMap.get(destinationId);
  if (!origin || !destination) return null;

  if (originId === destinationId) {
    return {
      origin,
      destination,
      nodeIds: [originId],
      totalDistanceMeters: 0,
      estimatedMinutes: 0,
      accessible: accessibleOnly,
      floorsTraversed: [origin.floor],
      steps: [
        {
          index: 0,
          nodeId: origin.id,
          floor: origin.floor,
          instruction: `Ya te encuentras en ${destination.name}`,
          detail: destination.description ?? `Piso ${destination.floor} · ${destination.corridorName ?? ''}`,
          corridorName: destination.corridorName ?? destination.name,
          distanceMeters: 0,
          action: 'arrive',
          x: destination.x,
          y: destination.y,
        },
      ],
    };
  }

  const adj = buildAdjacency(accessibleOnly);
  const dist = new Map<string, number>();
  const prevNode = new Map<string, string | null>();
  const prevEdge = new Map<string, HospitalEdge | null>();
  const unvisited = new Set<string>(HOSPITAL_NODES.map((n) => n.id));

  for (const n of HOSPITAL_NODES) {
    dist.set(n.id, Infinity);
    prevNode.set(n.id, null);
    prevEdge.set(n.id, null);
  }
  dist.set(originId, 0);

  while (unvisited.size > 0) {
    let current: string | null = null;
    let bestDist = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < bestDist) {
        bestDist = d;
        current = id;
      }
    }

    if (current === null || bestDist === Infinity) break;
    if (current === destinationId) break;

    unvisited.delete(current);
    const neighbors = adj.get(current) ?? [];
    for (const { to, edge } of neighbors) {
      if (!unvisited.has(to)) continue;
      // Slightly prefer elevator in accessible mode or penalize unnecessary floor switches
      const alt = bestDist + edge.distanceMeters;
      if (alt < (dist.get(to) ?? Infinity)) {
        dist.set(to, alt);
        prevNode.set(to, current);
        prevEdge.set(to, edge);
      }
    }
  }

  if ((dist.get(destinationId) ?? Infinity) === Infinity) {
    return null;
  }

  const pathIds: string[] = [];
  const edgesUsed: HospitalEdge[] = [];
  let walk: string | null = destinationId;
  while (walk) {
    pathIds.unshift(walk);
    const e = prevEdge.get(walk);
    if (e) edgesUsed.unshift(e);
    walk = prevNode.get(walk) ?? null;
  }

  const steps: RouteStep[] = [];
  const floorsSet = new Set<FloorNumber>();
  pathIds.forEach((id) => {
    const n = nodeMap.get(id);
    if (n) floorsSet.add(n.floor);
  });

  // Step 0: Start
  const firstEdge = edgesUsed[0];
  steps.push({
    index: 0,
    nodeId: origin.id,
    nextNodeId: pathIds[1],
    floor: origin.floor,
    instruction: `Inicia el recorrido desde ${origin.name}`,
    detail: `Avanza ${firstEdge.distanceMeters} m hacia ${firstEdge.corridorLabel} (Piso ${origin.floor}).`,
    corridorName: firstEdge.corridorLabel,
    distanceMeters: firstEdge.distanceMeters,
    action: 'start',
    x: origin.x,
    y: origin.y,
  });

  // Intermediate nodes
  for (let i = 1; i < pathIds.length - 1; i++) {
    const prev = nodeMap.get(pathIds[i - 1])!;
    const curr = nodeMap.get(pathIds[i])!;
    const next = nodeMap.get(pathIds[i + 1])!;
    const nextEdge = edgesUsed[i];

    if (nextEdge.isFloorTransition) {
      const goingUp = next.floor > curr.floor;
      const verb = goingUp ? 'Sube' : 'Baja';
      const isElev = nextEdge.transitionType === 'elevator';
      steps.push({
        index: steps.length,
        nodeId: curr.id,
        nextNodeId: next.id,
        floor: curr.floor,
        instruction: `${verb} por ${isElev ? 'el Ascensor Central (Accesible)' : 'la Escalera Principal'} al Piso ${next.floor}`,
        detail: isElev
          ? `Ingresa al ascensor en Piso ${curr.floor} y selecciona Piso ${next.floor}.`
          : `Usa la escalera del ala central hasta llegar al Piso ${next.floor}.`,
        corridorName: nextEdge.corridorLabel,
        distanceMeters: nextEdge.distanceMeters,
        action: isElev ? 'elevator' : 'stairs',
        x: curr.x,
        y: curr.y,
      });
      continue;
    }

    if (edgesUsed[i - 1]?.isFloorTransition) {
      steps.push({
        index: steps.length,
        nodeId: curr.id,
        nextNodeId: next.id,
        floor: curr.floor,
        instruction: `Sal en Piso ${curr.floor} y sigue por ${nextEdge.corridorLabel}`,
        detail: `Camina ${nextEdge.distanceMeters} m en dirección a ${next.name}.`,
        corridorName: nextEdge.corridorLabel,
        distanceMeters: nextEdge.distanceMeters,
        action: 'straight',
        x: curr.x,
        y: curr.y,
      });
      continue;
    }

    if (curr.kind === 'ramp') {
      steps.push({
        index: steps.length,
        nodeId: curr.id,
        nextNodeId: next.id,
        floor: curr.floor,
        instruction: `Cruza la Rampa Accesible hacia ${nextEdge.corridorLabel}`,
        detail: `Pendiente suave sin escalones (${nextEdge.distanceMeters} m) hacia el ala de destino.`,
        corridorName: curr.corridorName ?? nextEdge.corridorLabel,
        distanceMeters: nextEdge.distanceMeters,
        action: 'ramp',
        x: curr.x,
        y: curr.y,
      });
      continue;
    }

    const turn = getTurnDirection(prev, curr, next);
    const turnLabel =
      turn === 'left'
        ? 'Gira a la izquierda'
        : turn === 'right'
        ? 'Gira a la derecha'
        : 'Continúa recto';

    steps.push({
      index: steps.length,
      nodeId: curr.id,
      nextNodeId: next.id,
      floor: curr.floor,
      instruction: `${turnLabel} hacia ${nextEdge.corridorLabel}`,
      detail: `Avanza ${nextEdge.distanceMeters} m hasta el siguiente punto (${next.shortCode ?? next.name}).`,
      corridorName: nextEdge.corridorLabel,
      distanceMeters: nextEdge.distanceMeters,
      action: turn,
      x: curr.x,
      y: curr.y,
    });
  }

  // Final arrival step
  steps.push({
    index: steps.length,
    nodeId: destination.id,
    floor: destination.floor,
    instruction: `Has llegado a ${destination.name}`,
    detail: destination.description ?? `Ubicación: Piso ${destination.floor} · Código ${destination.shortCode ?? ''}`,
    corridorName: destination.corridorName ?? `Piso ${destination.floor}`,
    distanceMeters: 0,
    action: 'arrive',
    x: destination.x,
    y: destination.y,
  });

  const totalDistanceMeters = edgesUsed.reduce((acc, e) => acc + e.distanceMeters, 0);
  const walkingSpeedMetersPerMin = accessibleOnly ? 48 : 60;
  const floorPenaltyMin = (floorsSet.size - 1) * 0.6;
  const estimatedMinutes = Math.max(1, Math.round(totalDistanceMeters / walkingSpeedMetersPerMin + floorPenaltyMin));

  return {
    origin,
    destination,
    nodeIds: pathIds,
    totalDistanceMeters,
    estimatedMinutes,
    accessible: accessibleOnly,
    steps,
    floorsTraversed: Array.from(floorsSet).sort(),
  };
}

export function getNodeById(id: string): HospitalNode | undefined {
  return nodeMap.get(id);
}
