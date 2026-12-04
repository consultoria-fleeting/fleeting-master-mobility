/**
 * Clustering em grade de pixels (modo Micro) e por proximidade em pixels (modo Macro).
 *
 * - `clusterVehicles`: projeta cada veículo em Mercator, agrupa por célula de `raio` px
 *   no zoom atual e devolve clusters (com contagem nos 5 status oficiais) ou veículos isolados.
 * - `clusterMacroStates`: agrupa bolhas de UFs cuja distância projetada em pixels no zoom
 *   atual seja menor que `distanciaMinimaPx`, evitando sobreposição entre SP, PR, SC, RS,
 *   MG, GO e DF em viewports estreitos (mobile).
 */

import type {
  ContagemStatus,
  EstadoBrasil,
  EstadoContagemMacro,
  ItemCluster,
  ItemMacroEstado,
  LimitesGeo,
  StatusVeiculo,
  VeiculoFrota,
} from "@/types/frota-mapa";
import { criarContagemStatusVazia, ZOOM_SEM_CLUSTER } from "./config";

/** Projeção Mercator normalizada (0..1) */
function latLngParaPonto(lat: number, lng: number) {
  const seno = Math.sin((lat * Math.PI) / 180);
  return {
    x: (lng + 180) / 360,
    y: 0.5 - (0.25 * Math.log((1 + seno) / (1 - seno))) / Math.PI,
  };
}

/** Projeta uma coordenada geográfica para pixels globais no `zoom` informado */
function latLngParaPixel(lat: number, lng: number, zoom: number) {
  const tamanhoMundo = 256 * Math.pow(2, zoom);
  const { x, y } = latLngParaPonto(lat, lng);
  return { x: x * tamanhoMundo, y: y * tamanhoMundo };
}

interface GrupoMacroAcumulador {
  itens: EstadoContagemMacro[];
  total: number;
  somaLatPonderada: number;
  somaLngPonderada: number;
  lat: number;
  lng: number;
  px: number;
  py: number;
}

function criarAcumuladorMacro(item: EstadoContagemMacro, zoom: number): GrupoMacroAcumulador {
  const { lat, lng } = item.estado;
  const pixel = latLngParaPixel(lat, lng, zoom);
  return {
    itens: [item],
    total: item.total,
    somaLatPonderada: lat * item.total,
    somaLngPonderada: lng * item.total,
    lat,
    lng,
    px: pixel.x,
    py: pixel.y,
  };
}

function fundirAcumuladoresMacro(
  destino: GrupoMacroAcumulador,
  origem: GrupoMacroAcumulador,
  zoom: number
) {
  destino.itens.push(...origem.itens);
  destino.total += origem.total;
  destino.somaLatPonderada += origem.somaLatPonderada;
  destino.somaLngPonderada += origem.somaLngPonderada;
  destino.lat = destino.somaLatPonderada / destino.total;
  destino.lng = destino.somaLngPonderada / destino.total;
  const pixel = latLngParaPixel(destino.lat, destino.lng, zoom);
  destino.px = pixel.x;
  destino.py = pixel.y;
}

function calcularLimitesGrupoEstados(itens: EstadoContagemMacro[]): LimitesGeo {
  let sul = Infinity;
  let oeste = Infinity;
  let norte = -Infinity;
  let leste = -Infinity;

  for (const { estado } of itens) {
    const [[eSul, eOeste], [eNorte, eLeste]] = estado.bounds;
    if (eSul < sul) sul = eSul;
    if (eOeste < oeste) oeste = eOeste;
    if (eNorte > norte) norte = eNorte;
    if (eLeste > leste) leste = eLeste;
  }

  return [
    [sul, oeste],
    [norte, leste],
  ];
}

/**
 * Agrupa estados próximos em pixels no modo Macro.
 * Quando `distanciaMinimaPx <= 0`, devolve cada estado isolado (comportamento desktop).
 */
export function clusterMacroStates(
  estados: EstadoBrasil[],
  contagemPorUf: Record<string, number>,
  zoom: number,
  distanciaMinimaPx = 48
): ItemMacroEstado[] {
  const ativos: EstadoContagemMacro[] = estados
    .map((estado) => ({ estado, total: contagemPorUf[estado.uf] ?? 0 }))
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total || a.estado.uf.localeCompare(b.estado.uf));

  if (distanciaMinimaPx <= 0) {
    return ativos.map(({ estado, total }) => ({
      isGroup: false,
      estado,
      total,
      lat: estado.lat,
      lng: estado.lng,
    }));
  }

  const limiteQuadrado = distanciaMinimaPx * distanciaMinimaPx;
  const grupos: GrupoMacroAcumulador[] = [];

  for (const item of ativos) {
    const pixel = latLngParaPixel(item.estado.lat, item.estado.lng, zoom);
    let maisProximo: GrupoMacroAcumulador | null = null;
    let menorDistQuadrada = limiteQuadrado;

    for (const grupo of grupos) {
      const dx = pixel.x - grupo.px;
      const dy = pixel.y - grupo.py;
      const distQuadrada = dx * dx + dy * dy;
      if (distQuadrada < menorDistQuadrada) {
        menorDistQuadrada = distQuadrada;
        maisProximo = grupo;
      }
    }

    if (maisProximo) {
      fundirAcumuladoresMacro(maisProximo, criarAcumuladorMacro(item, zoom), zoom);
    } else {
      grupos.push(criarAcumuladorMacro(item, zoom));
    }
  }

  // Passada de convergência: garante que nenhum par de centróides resultantes fique sobreposto
  let houveFusao = true;
  while (houveFusao) {
    houveFusao = false;
    for (let i = 0; i < grupos.length; i++) {
      for (let j = i + 1; j < grupos.length; j++) {
        const dx = grupos[i].px - grupos[j].px;
        const dy = grupos[i].py - grupos[j].py;
        if (dx * dx + dy * dy < limiteQuadrado) {
          fundirAcumuladoresMacro(grupos[i], grupos[j], zoom);
          grupos.splice(j, 1);
          houveFusao = true;
          break;
        }
      }
      if (houveFusao) break;
    }
  }

  return grupos.map((grupo): ItemMacroEstado => {
    const itensOrdenados = [...grupo.itens].sort(
      (a, b) => b.total - a.total || a.estado.uf.localeCompare(b.estado.uf)
    );

    if (itensOrdenados.length === 1) {
      const unico = itensOrdenados[0];
      return {
        isGroup: false,
        estado: unico.estado,
        total: unico.total,
        lat: unico.estado.lat,
        lng: unico.estado.lng,
      };
    }

    return {
      isGroup: true,
      estados: itensOrdenados,
      total: grupo.total,
      lat: grupo.lat,
      lng: grupo.lng,
      bounds: calcularLimitesGrupoEstados(itensOrdenados),
    };
  });
}

interface CelulaGrade {
  veiculos: VeiculoFrota[];
  somaLat: number;
  somaLng: number;
  statusCounts: ContagemStatus;
}

export function clusterVehicles(
  veiculos: VeiculoFrota[],
  zoom: number,
  raio = 60
): ItemCluster[] {
  if (zoom >= ZOOM_SEM_CLUSTER) {
    return veiculos.map((v) => ({ isCluster: false, data: v, lat: v.lat, lng: v.lng }));
  }

  const tamanhoMundo = 256 * Math.pow(2, zoom);
  const grade = new Map<string, CelulaGrade>();

  for (const v of veiculos) {
    const { x, y } = latLngParaPonto(v.lat, v.lng);
    const chave = `${Math.floor((x * tamanhoMundo) / raio)}_${Math.floor((y * tamanhoMundo) / raio)}`;
    let celula = grade.get(chave);
    if (!celula) {
      celula = {
        veiculos: [],
        somaLat: 0,
        somaLng: 0,
        statusCounts: criarContagemStatusVazia(),
      };
      grade.set(chave, celula);
    }
    celula.veiculos.push(v);
    celula.somaLat += v.lat;
    celula.somaLng += v.lng;
    celula.statusCounts[v.status]++;
  }

  return [...grade.values()].map((c): ItemCluster => {
    if (c.veiculos.length === 1) {
      const v = c.veiculos[0];
      return { isCluster: false, data: v, lat: v.lat, lng: v.lng };
    }
    const lats = c.veiculos.map((v) => v.lat);
    const lngs = c.veiculos.map((v) => v.lng);
    const statusDominante = (Object.entries(c.statusCounts) as [StatusVeiculo, number][])
      .sort((a, b) => b[1] - a[1])[0][0];

    return {
      isCluster: true,
      count: c.veiculos.length,
      lat: c.somaLat / c.veiculos.length,
      lng: c.somaLng / c.veiculos.length,
      bounds: [
        [Math.min(...lats), Math.min(...lngs)],
        [Math.max(...lats), Math.max(...lngs)],
      ],
      statusCounts: c.statusCounts,
      dominantStatus: statusDominante,
    };
  });
}
