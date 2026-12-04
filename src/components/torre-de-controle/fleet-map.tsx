/**
 * FleetMap — Mapa interativo da frota (Leaflet imperativo — Torre de Controle V1).
 *
 * Regras V1 implementadas:
 * - 5 status exclusivos cuja soma é igual ao total da frota exibido no bloco:
 *   1. Em Rota · 2. Parado · 3. Em Oficina (precedência máxima) ·
 *   4. Sem posição (há mais de 7 dias, marcador esmaecido) ·
 *   5. Sem telemetria (cidade de alocação do cadastro, marcador distinto).
 * - Clicar numa legenda (topo ou rodapé do mapa) filtra tanto o mapa quanto a
 *   lista lateral, preservando a busca por placa, condutor ou modelo.
 * - Respeita o escopo global de permissão/agrupamento e locadora do cabeçalho.
 *
 * IMPORTANTE (SSR): o Leaflet depende de `window`. Este componente DEVE ser
 * importado com `next/dynamic` e `{ ssr: false }`.
 */

"use client";

import "leaflet/dist/leaflet.css";
import "./mapa/fleet-map.css";

import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import {
  Crosshair,
  ListFilter,
  LoaderCircle,
  Maximize2,
  Minimize2,
  MousePointerClick,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  ComandoFocoMapa,
  ContagemStatus,
  EscopoFrotaFiltro,
  EstadoBrasil,
  FiltrosMapa,
  RegiaoBrasil,
  StatusVeiculo,
  VeiculoFrota,
} from "@/types/frota-mapa";
import { clusterMacroStates, clusterVehicles } from "./mapa/cluster";
import {
  ATRIBUICAO_OSM,
  criarContagemStatusVazia,
  ESCALA_REGIAO,
  LIMITES_BRASIL,
  LISTA_REGIOES,
  LISTA_STATUS,
  TILE_CONFIGS,
  ZOOM_FOCO_VEICULO,
  ZOOM_MAX_CLIQUE_CLUSTER,
  ZOOM_MICRO,
  type EstiloTile,
} from "./mapa/config";
import {
  fetchMacro,
  fetchVehicleByPlate,
  fetchVehiclesByMultipleStates,
} from "./mapa/dados-frota";
import {
  criarIconeCluster,
  criarIconeEstado,
  criarIconeGrupoEstados,
  criarIconeVeiculo,
  criarTooltipCluster,
  criarTooltipEstado,
  criarTooltipGrupoEstados,
  criarTooltipVeiculo,
} from "./mapa/marcadores";
import { FleetListSidebar } from "./mapa/fleet-list-sidebar";
import { MapControls } from "./mapa/map-controls";
import { MapFilterBar } from "./mapa/map-filter-bar";
import { MapLegend } from "./mapa/map-legend";
import { VehicleDrawer } from "./mapa/vehicle-drawer";

/* ========================================================= */
/*  HELPERS PUROS                                            */
/* ========================================================= */

const FILTROS_INICIAIS: FiltrosMapa = { busca: "", uf: "", status: "todos", categoria: "todas" };

/** Largura (px) do canvas abaixo da qual aplicamos enquadramento e clustering otimizados para mobile */
const LIMITE_LARGURA_MAPA_ESTREITO = 540;

function obterOpcoesFitBrasil(mapaEstreito: boolean): L.FitBoundsOptions {
  if (mapaEstreito) {
    return {
      paddingTopLeft: [14, 34],
      paddingBottomRight: [44, 26],
    };
  }
  return { padding: [8, 8] };
}

type PropriedadesUf = { uf: string };

/** Remove acentos e caixa para comparar textos na busca */
function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function filtrarVeiculos(veiculos: VeiculoFrota[], filtros: FiltrosMapa): VeiculoFrota[] {
  const termo = normalizar(filtros.busca.trim());
  return veiculos.filter((v) => {
    if (filtros.uf && v.state !== filtros.uf) return false;
    if (filtros.status !== "todos" && v.status !== filtros.status) return false;
    if (filtros.categoria !== "todas" && v.category !== filtros.categoria) return false;
    if (termo && !normalizar(`${v.plate} ${v.driver} ${v.model}`).includes(termo)) return false;
    return true;
  });
}

function contarPorStatus(veiculos: VeiculoFrota[]): ContagemStatus {
  const contagem = criarContagemStatusVazia();
  veiculos.forEach((v) => contagem[v.status]++);
  return contagem;
}

/* ========================================================= */
/*  COMPONENTE                                               */
/* ========================================================= */

interface FleetMapProps {
  /** Comando externo para focar um veículo (ex.: Assistente de IA, tabela de atenção) */
  comandoFoco?: ComandoFocoMapa | null;
  /** Escopo global vindo dos filtros de agrupamento/permissão e locadora do topo */
  escopo?: EscopoFrotaFiltro;
}

export function FleetMap({ comandoFoco = null, escopo }: FleetMapProps) {
  /* ---------- Refs do Leaflet ---------- */
  const containerRef = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<L.Map | null>(null);
  const geoRef = useRef<L.GeoJSON<PropriedadesUf> | null>(null);
  const camadaMacroRef = useRef<L.LayerGroup | null>(null);
  const camadaMicroRef = useRef<L.LayerGroup | null>(null);
  const ufsCarregandoRef = useRef<Set<string>>(new Set());
  const modoMacroRef = useRef(true);
  const estiloGeoRef = useRef<(feature?: Feature<Geometry, PropriedadesUf>) => L.PathOptions>(() => ({}));
  const ultimoTokenFocoRef = useRef<number | null>(null);

  /* ---------- Estado ---------- */
  const [mapaPronto, setMapaPronto] = useState(false);
  const [geoPronto, setGeoPronto] = useState(false);
  const [zoom, setZoom] = useState(4);
  const [ehMapaEstreito, setEhMapaEstreito] = useState(false);
  const [versaoViewport, setVersaoViewport] = useState(0);
  const [estados, setEstados] = useState<EstadoBrasil[]>([]);
  const [veiculosEscopo, setVeiculosEscopo] = useState<VeiculoFrota[]>([]);
  const [veiculosPorUf, setVeiculosPorUf] = useState<Record<string, VeiculoFrota[]>>({});
  const [ufsCarregando, setUfsCarregando] = useState<string[]>([]);
  const [filtros, setFiltros] = useState<FiltrosMapa>(FILTROS_INICIAIS);
  const [estiloTile, setEstiloTile] = useState<EstiloTile>("claro");
  const [veiculoSelecionado, setVeiculoSelecionado] = useState<VeiculoFrota | null>(null);
  const [veiculoDestacadoId, setVeiculoDestacadoId] = useState<string | null>(null);
  const [mensagemFoco, setMensagemFoco] = useState<string | null>(null);
  const [expandido, setExpandido] = useState(false);
  const [listaAbertaCompacto, setListaAbertaCompacto] = useState(false);

  const modoMacro = zoom < ZOOM_MICRO;
  const chaveEscopo = `${escopo?.perfilDemo ?? "filiais"}|${escopo?.agrupamento ?? "todos"}|${escopo?.locadora ?? "todas"}`;

  /* ---------- Dados derivados (100% consistentes entre Macro, Micro e Lista) ---------- */

  const veiculosCarregadosMicro = useMemo(
    () => Object.values(veiculosPorUf).flat(),
    [veiculosPorUf]
  );

  /** Lista completa filtrada (usada na lista lateral, nos contadores e na visão Macro com busca/status) */
  const listaFiltrada = useMemo(
    () => filtrarVeiculos(veiculosEscopo, filtros),
    [veiculosEscopo, filtros]
  );

  const pinosMicroFiltrados = useMemo(
    () => filtrarVeiculos(veiculosCarregadosMicro, filtros),
    [veiculosCarregadosMicro, filtros]
  );

  /** Contagem filtrada por UF na visão Macro (respeita status, categoria E busca por placa/condutor/modelo) */
  const contagemFiltradaPorUf = useMemo(() => {
    const mapaContagem: Record<string, number> = {};
    listaFiltrada.forEach((v) => {
      mapaContagem[v.state] = (mapaContagem[v.state] ?? 0) + 1;
    });
    return mapaContagem;
  }, [listaFiltrada]);

  /** Cor e contagem de cada região na visão Macro — acompanha o filtro de status e a busca (Ajuste #6) */
  const regioes = useMemo(() => {
    const totais = LISTA_REGIOES.map((regiao) => ({
      regiao,
      total: estados
        .filter((e) => e.regiao === regiao)
        .reduce((soma, e) => soma + (contagemFiltradaPorUf[e.uf] ?? 0), 0),
    })).sort((a, b) => b.total - a.total);
    return totais.map((item, i) => ({
      ...item,
      cor: ESCALA_REGIAO[Math.min(i, ESCALA_REGIAO.length - 1)],
    }));
  }, [estados, contagemFiltradaPorUf]);

  const corPorRegiao = useMemo(
    () => Object.fromEntries(regioes.map((r) => [r.regiao, r.cor])) as Record<RegiaoBrasil, string>,
    [regioes]
  );

  const totalFrota = veiculosEscopo.length;

  /**
   * Contagem exibida nas 5 legendas de status:
   * Sem busca/UF/categoria ativa, a soma dos 5 contadores é exatamente igual ao `totalFrota`.
   * Quando há busca por placa/condutor/modelo ou filtro de UF, reflete o recorte buscado.
   */
  const contagemStatus = useMemo<ContagemStatus>(() => {
    const baseSemStatus = filtrarVeiculos(veiculosEscopo, { ...filtros, status: "todos" });
    return contarPorStatus(baseSemStatus);
  }, [veiculosEscopo, filtros]);

  const visiveis = listaFiltrada.length;

  /* ---------- Ações de navegação ---------- */

  function voltarBrasil() {
    mapaRef.current?.flyToBounds(LIMITES_BRASIL, {
      ...obterOpcoesFitBrasil(ehMapaEstreito),
      duration: 0.9,
    });
  }

  function focarVeiculo(veiculo: VeiculoFrota, abrirDetalhe = false) {
    const mapa = mapaRef.current;
    if (!mapa) return;
    setVeiculoDestacadoId(veiculo.id);

    const centroAtual = mapa.getCenter();
    const jaNoLocal =
      Math.abs(centroAtual.lat - veiculo.lat) < 0.0005 &&
      Math.abs(centroAtual.lng - veiculo.lng) < 0.0005 &&
      mapa.getZoom() === ZOOM_FOCO_VEICULO;

    if (jaNoLocal) {
      if (abrirDetalhe) setVeiculoSelecionado(veiculo);
      return;
    }

    mapa.flyTo([veiculo.lat, veiculo.lng], ZOOM_FOCO_VEICULO, { duration: 1.4 });
    if (abrirDetalhe) mapa.once("moveend", () => setVeiculoSelecionado(veiculo));
  }

  function alterarUf(uf: string) {
    setFiltros((atual) => ({ ...atual, uf }));
    const estado = estados.find((e) => e.uf === uf);
    if (estado) mapaRef.current?.flyToBounds(estado.bounds, { padding: [24, 24], duration: 0.9 });
    else voltarBrasil();
  }

  function alternarStatusLegenda(status: StatusVeiculo) {
    setFiltros((atual) => ({
      ...atual,
      status: atual.status === status ? "todos" : status,
    }));
  }

  /* ========================================================= */
  /*  EFEITO 1 — Criação do mapa (uma única vez)               */
  /* ========================================================= */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const mapaEstreitoInicial = container.clientWidth > 0 && container.clientWidth < LIMITE_LARGURA_MAPA_ESTREITO;
    const mapa = L.map(container, { zoomControl: false, minZoom: 3, maxZoom: 18 });
    mapa.attributionControl.setPrefix(false);
    mapa.fitBounds(LIMITES_BRASIL, obterOpcoesFitBrasil(mapaEstreitoInicial));

    camadaMacroRef.current = L.layerGroup().addTo(mapa);
    camadaMicroRef.current = L.layerGroup().addTo(mapa);

    mapa.on("zoomend", () => setZoom(mapa.getZoom()));
    mapa.on("moveend", () => setVersaoViewport((versao) => versao + 1));

    mapaRef.current = mapa;
    setEhMapaEstreito(mapaEstreitoInicial);
    setZoom(mapa.getZoom());
    setMapaPronto(true);

    const observador = new ResizeObserver(() => {
      mapa.invalidateSize();
      const estreitoAtual =
        container.clientWidth > 0 && container.clientWidth < LIMITE_LARGURA_MAPA_ESTREITO;
      setEhMapaEstreito((anterior) => (anterior === estreitoAtual ? anterior : estreitoAtual));
    });
    observador.observe(container);

    let cancelado = false;

    import("./mapa/brasil-ufs.geo.json").then((modulo) => {
      if (cancelado) return;
      const dados = modulo.default as unknown as FeatureCollection<Geometry, PropriedadesUf>;
      const geo = L.geoJSON<PropriedadesUf>(dados, {
        style: (feature) => estiloGeoRef.current(feature),
        onEachFeature: (feature, camada) => {
          const caminho = camada as L.Path;
          camada.on({
            mouseover: () => {
              if (!modoMacroRef.current) return;
              caminho.setStyle({ weight: 2.2, fillOpacity: 1 });
            },
            mouseout: () => caminho.setStyle(estiloGeoRef.current(feature)),
            click: () => {
              if (!modoMacroRef.current) return;
              mapa.flyToBounds((camada as L.Polygon).getBounds(), { padding: [24, 24], duration: 0.9 });
            },
          });
        },
      }).addTo(mapa);
      geoRef.current = geo;
      setGeoPronto(true);
    });

    return () => {
      cancelado = true;
      observador.disconnect();
      mapa.remove();
      mapaRef.current = null;
      geoRef.current = null;
      camadaMacroRef.current = null;
      camadaMicroRef.current = null;
    };
  }, []);

  /* ========================================================= */
  /*  EFEITO 1B — Recarrega dados Macro quando o escopo muda   */
  /* ========================================================= */
  useEffect(() => {
    let cancelado = false;
    ufsCarregandoRef.current.clear();

    fetchMacro(escopo).then(({ estados: listaEstados, veiculosEscopo: frotaFiltrada }) => {
      if (cancelado) return;
      setVeiculosPorUf({});
      setUfsCarregando([]);
      setEstados(listaEstados);
      setVeiculosEscopo(frotaFiltrada);
    });

    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveEscopo]);

  /* ========================================================= */
  /*  EFEITO 2 — Camada base (tiles)                           */
  /* ========================================================= */
  useEffect(() => {
    const mapa = mapaRef.current;
    if (!mapa || !mapaPronto) return;
    const config = TILE_CONFIGS[estiloTile];
    const tiles = L.tileLayer(config.url, {
      className: config.className,
      attribution: ATRIBUICAO_OSM,
      maxZoom: 19,
    }).addTo(mapa);
    tiles.bringToBack();
    return () => {
      tiles.remove();
    };
  }, [estiloTile, mapaPronto]);

  /* ========================================================= */
  /*  EFEITO 3 — Estilo do coroplético conforme o modo         */
  /* ========================================================= */
  useEffect(() => {
    modoMacroRef.current = modoMacro;
    const ufParaRegiao = Object.fromEntries(estados.map((e) => [e.uf, e.regiao])) as Record<string, RegiaoBrasil>;

    estiloGeoRef.current = (feature) => {
      const regiao = feature ? ufParaRegiao[feature.properties.uf] : undefined;
      const cor = (regiao && corPorRegiao[regiao]) || "#E0E7FF";
      return modoMacro
        ? { className: "fm-uf-poligono", color: "#FFFFFF", weight: 1.2, opacity: 1, fillColor: cor, fillOpacity: 0.88 }
        : { className: "fm-uf-poligono", color: "#6366F1", weight: 1, opacity: 0.45, fillColor: cor, fillOpacity: 0.04 };
    };

    geoRef.current?.setStyle((feature) => estiloGeoRef.current(feature as Feature<Geometry, PropriedadesUf>));
  }, [modoMacro, corPorRegiao, estados, geoPronto]);

  /* ========================================================= */
  /*  EFEITO 4 — Carregamento por viewport (modo Micro)        */
  /* ========================================================= */
  useEffect(() => {
    const mapa = mapaRef.current;
    if (!mapa || !mapaPronto || zoom < ZOOM_MICRO || estados.length === 0) return;

    const limitesTela = mapa.getBounds();
    const pendentes = estados
      .filter((e) => e.vehicleCount > 0 && limitesTela.intersects(L.latLngBounds(e.bounds)))
      .map((e) => e.uf)
      .filter((uf) => !(uf in veiculosPorUf) && !ufsCarregandoRef.current.has(uf));

    if (pendentes.length === 0) return;

    pendentes.forEach((uf) => ufsCarregandoRef.current.add(uf));
    setUfsCarregando((atual) => [...atual, ...pendentes]);

    fetchVehiclesByMultipleStates(pendentes, escopo)
      .then((veiculos) => {
        setVeiculosPorUf((atual) => {
          const proximo = { ...atual };
          pendentes.forEach((uf) => {
            proximo[uf] = veiculos.filter((v) => v.state === uf);
          });
          return proximo;
        });
      })
      .finally(() => {
        pendentes.forEach((uf) => ufsCarregandoRef.current.delete(uf));
        setUfsCarregando((atual) => atual.filter((uf) => !pendentes.includes(uf)));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, versaoViewport, estados, veiculosPorUf, mapaPronto, chaveEscopo]);

  /* ========================================================= */
  /*  EFEITO 5 — Desenho dos marcadores                        */
  /* ========================================================= */
  const idSelecionado = veiculoSelecionado?.id ?? veiculoDestacadoId;

  useEffect(() => {
    const mapa = mapaRef.current;
    const camadaMacro = camadaMacroRef.current;
    const camadaMicro = camadaMicroRef.current;
    if (!mapa || !camadaMacro || !camadaMicro) return;

    camadaMacro.clearLayers();
    camadaMicro.clearLayers();

    if (modoMacro) {
      const distanciaMacroPx = ehMapaEstreito ? 48 : 0;
      const itensMacro = clusterMacroStates(estados, contagemFiltradaPorUf, zoom, distanciaMacroPx);

      itensMacro.forEach((item) => {
        if (item.isGroup) {
          L.marker([item.lat, item.lng], {
            icon: criarIconeGrupoEstados(item),
            riseOnHover: true,
          })
            .bindTooltip(criarTooltipGrupoEstados(item), {
              className: "fm-tooltip",
              direction: "top",
              offset: [0, -24],
            })
            .on("click", () =>
              mapa.flyToBounds(item.bounds, {
                padding: [32, 32],
                maxZoom: Math.max(zoom + 2, ZOOM_MICRO),
                duration: 0.9,
              })
            )
            .addTo(camadaMacro);
          return;
        }

        const { estado, total } = item;
        L.marker([estado.lat, estado.lng], {
          icon: criarIconeEstado(estado, total, ehMapaEstreito),
          riseOnHover: true,
        })
          .bindTooltip(criarTooltipEstado(estado, total), {
            className: "fm-tooltip",
            direction: "top",
            offset: [0, ehMapaEstreito ? -22 : -26],
          })
          .on("click", () =>
            mapa.flyToBounds(estado.bounds, {
              padding: ehMapaEstreito ? [28, 28] : [24, 24],
              duration: 0.9,
            })
          )
          .addTo(camadaMacro);
      });
      return;
    }

    const raioClusterMicro = ehMapaEstreito ? (zoom <= 9 ? 76 : 68) : 60;
    clusterVehicles(pinosMicroFiltrados, zoom, raioClusterMicro).forEach((item) => {
      if (item.isCluster) {
        L.marker([item.lat, item.lng], { icon: criarIconeCluster(item), riseOnHover: true })
          .bindTooltip(criarTooltipCluster(item), { className: "fm-tooltip", direction: "top", offset: [0, -22] })
          .on("click", () =>
            mapa.flyToBounds(item.bounds, {
              maxZoom: Math.min(zoom + 3, ZOOM_MAX_CLIQUE_CLUSTER),
              padding: [40, 40],
              duration: 0.8,
            })
          )
          .addTo(camadaMicro);
        return;
      }

      const veiculo = item.data;
      const selecionado = veiculo.id === idSelecionado;
      L.marker([item.lat, item.lng], {
        icon: criarIconeVeiculo(veiculo, zoom, selecionado),
        zIndexOffset: selecionado ? 1000 : veiculo.alerta ? 500 : 0,
        riseOnHover: true,
      })
        .bindTooltip(criarTooltipVeiculo(veiculo), { className: "fm-tooltip", direction: "top", offset: [0, -20] })
        .on("click", () => {
          setVeiculoDestacadoId(veiculo.id);
          setVeiculoSelecionado(veiculo);
        })
        .addTo(camadaMicro);
    });
  }, [modoMacro, zoom, ehMapaEstreito, estados, contagemFiltradaPorUf, pinosMicroFiltrados, idSelecionado, mapaPronto]);

  /* ========================================================= */
  /*  EFEITO 6 — Comando externo de foco (IA / tabelas)        */
  /* ========================================================= */
  useEffect(() => {
    if (!comandoFoco || !mapaPronto || ultimoTokenFocoRef.current === comandoFoco.token) return;
    ultimoTokenFocoRef.current = comandoFoco.token;

    let cancelado = false;
    fetchVehicleByPlate(comandoFoco.placa, escopo).then((veiculo) => {
      if (cancelado || !mapaRef.current) return;
      if (!veiculo) {
        setMensagemFoco(`Placa ${comandoFoco.placa} fora do escopo filtrado`);
        return;
      }
      setFiltros(FILTROS_INICIAIS);
      setMensagemFoco(`${veiculo.plate} · ${veiculo.model} em foco`);
      const mapa = mapaRef.current;
      setVeiculoDestacadoId(veiculo.id);
      mapa.flyTo([veiculo.lat, veiculo.lng], ZOOM_FOCO_VEICULO, { duration: 1.6 });
    });
    return () => {
      cancelado = true;
    };
  }, [comandoFoco, mapaPronto, escopo]);

  useEffect(() => {
    if (!mensagemFoco) return;
    const timer = setTimeout(() => setMensagemFoco(null), 3200);
    return () => clearTimeout(timer);
  }, [mensagemFoco]);

  useEffect(() => {
    if (!expandido) return;
    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === "Escape" && !veiculoSelecionado) setExpandido(false);
    }
    window.addEventListener("keydown", aoPressionarTecla);
    return () => window.removeEventListener("keydown", aoPressionarTecla);
  }, [expandido, veiculoSelecionado]);

  /* ========================================================= */
  /*  RENDER                                                   */
  /* ========================================================= */

  const somaContadores = LISTA_STATUS.reduce((soma, s) => soma + contagemStatus[s], 0);
  const textoToast =
    ufsCarregando.length > 0 ? `Carregando veículos · ${ufsCarregando.join(", ")}` : mensagemFoco;
  const mostrarLista = expandido || listaAbertaCompacto;

  return (
    <div className="relative min-h-[460px] md:h-full md:min-h-[360px]">
      {expandido && (
        <div
          className="fixed inset-0 z-40 bg-[#1E1B4B]/45 backdrop-blur-sm animate-fade-in"
          onClick={() => setExpandido(false)}
          aria-hidden
        />
      )}

      <section
        aria-label="Mapa de distribuição da frota"
        className={cn(
          "fm-mapa flex flex-col overflow-hidden rounded-2xl border border-[#E7E7F0] bg-white",
          modoMacro ? "fm-modo-macro" : "fm-modo-micro",
          expandido
            ? "fixed inset-2 z-50 shadow-2xl sm:inset-3 lg:inset-6"
            : "min-h-[460px] md:absolute md:inset-0 md:min-h-0"
        )}
      >
        {/* Cabeçalho */}
        <header className="flex items-center gap-2 px-3 pb-2 pt-3 sm:px-4 sm:pt-3.5">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <h2 className="truncate text-[13px] font-semibold text-[#1E1B4B]">
              Distribuição da Frota
            </h2>
            <span
              className="shrink-0 rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#4F46E5] sm:px-2.5 sm:text-[10.5px]"
              title={`Soma dos 5 status = ${somaContadores} veículos no escopo`}
            >
              {visiveis} / {totalFrota}
              <span className="hidden sm:inline"> veículos</span>
            </span>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              id="mapa-btn-lista"
              type="button"
              onClick={() => setListaAbertaCompacto((atual) => !atual)}
              aria-pressed={listaAbertaCompacto}
              aria-label={`Lista de veículos (${visiveis})`}
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded-lg border text-[11px] font-semibold transition-colors sm:h-auto sm:w-auto sm:gap-1.5 sm:px-2.5 sm:py-1",
                expandido && "md:hidden",
                listaAbertaCompacto
                  ? "border-[#C7D2FE] bg-[#EEF2FF] text-[#4F46E5]"
                  : "border-[#E7E7F0] bg-white text-[#64748B] hover:border-[#C7D2FE] hover:text-[#4F46E5]"
              )}
              title={`Exibir ou ocultar a lista de veículos (${visiveis}) sincronizada com os filtros do mapa`}
            >
              <ListFilter className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lista ({visiveis})</span>
            </button>

            <button
              id="mapa-btn-expandir"
              type="button"
              onClick={() => setExpandido((atual) => !atual)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#EEF2FF] hover:text-[#4F46E5]"
              aria-label={expandido ? "Recolher mapa" : "Expandir mapa"}
              title={expandido ? "Recolher (Esc)" : "Expandir mapa com lista completa"}
            >
              {expandido ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <div className="px-3 pb-2.5 sm:px-4">
          <MapFilterBar
            filtros={filtros}
            onFiltrosChange={setFiltros}
            onUfChange={alterarUf}
            estados={estados}
            contagemStatus={contagemStatus}
            expandido={expandido}
          />
        </div>

        <div className="flex min-h-0 flex-1 flex-col border-t border-[#E7E7F0] md:flex-row">
          {/* `isolate` cria um stacking context: as camadas do Leaflet (z-index 400+) não sobrepõem drawers e menus */}
          <div
            className={cn(
              "relative isolate min-h-0 flex-1",
              !expandido && "min-h-[320px] md:min-h-0"
            )}
          >
            <div ref={containerRef} className="absolute inset-0" />

            <MapControls
              estiloTile={estiloTile}
              onEstiloTileChange={setEstiloTile}
              onVoltarBrasil={voltarBrasil}
              onZoomIn={() => mapaRef.current?.zoomIn()}
              onZoomOut={() => mapaRef.current?.zoomOut()}
            />

            <MapLegend
              modoMacro={modoMacro}
              regioes={regioes}
              contagemStatus={contagemStatus}
              statusAtivo={filtros.status}
              onAlternarStatus={alternarStatusLegenda}
            />

            {modoMacro && (
              <div className="pointer-events-none absolute left-2 top-2 z-[500] inline-flex max-w-[calc(100%-3.75rem)] items-center gap-1.5 rounded-full bg-[#1E1B4B]/90 px-2.5 py-1 text-[10px] font-medium text-[#E0E7FF] shadow-md">
                <MousePointerClick className="h-3 w-3 shrink-0 text-[#A5B4FC]" />
                <span className="truncate sm:hidden">Toque em um grupo ou aproxime o zoom</span>
                <span className="hidden truncate sm:inline">
                  Clique em um estado ou aproxime o zoom para ver os pinos
                </span>
              </div>
            )}

            {textoToast && (
              <div
                role="status"
                className="absolute left-1/2 top-11 z-[500] inline-flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-2 truncate rounded-full border border-[#C7D2FE] bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#1E1B4B] shadow-lg backdrop-blur animate-fade-in"
              >
                {ufsCarregando.length > 0 ? (
                  <LoaderCircle className="h-3.5 w-3.5 shrink-0 animate-spin text-[#4F46E5]" />
                ) : (
                  <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#4F46E5]" />
                )}
                <span className="truncate">{textoToast}</span>
              </div>
            )}
          </div>

          {mostrarLista && (
            <FleetListSidebar
              veiculos={listaFiltrada}
              selecionadoId={idSelecionado}
              onSelecionar={(veiculo) => {
                containerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                focarVeiculo(veiculo, true);
              }}
              compacta={!expandido}
              onFecharMobile={() => setListaAbertaCompacto(false)}
              className={expandido && !listaAbertaCompacto ? "hidden md:flex" : undefined}
            />
          )}
        </div>
      </section>

      <VehicleDrawer
        veiculo={veiculoSelecionado}
        onFechar={() => setVeiculoSelecionado(null)}
        onCentralizar={(veiculo) => {
          setVeiculoSelecionado(null);
          focarVeiculo(veiculo);
        }}
      />
    </div>
  );
}
