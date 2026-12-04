/**
 * Tabelas de atenção da Torre de Controle.
 *
 * - VeiculosAtencaoTabela: placa, modelo, condutor, pendência e status.
 * - CondutoresAtencaoTabela: nome, filial e status da CNH.
 *
 * Em telas estreitas (`< 640px`), substitui a tabela larga por cartões compactos
 * empilhados exibindo todos os campos sem exigir scroll horizontal oculto.
 * Em telas `>= 640px`, preserva integralmente a grade tabular desktop.
 *
 * Clicar em uma linha ou cartão dispara `onFocarVeiculo(placa)`, que centraliza o
 * veículo no mapa (para condutores, usa o veículo vinculado).
 */

"use client";

import { Crosshair } from "lucide-react";
import type {
  CondutorAtencao,
  StatusCnh,
  StatusPendencia,
  VeiculoAtencao,
} from "@/types/torre-de-controle";
import { TorreCard } from "./torre-card";
import { StatusBadge, type TomStatus } from "./status-badge";

const TOM_PENDENCIA: Record<StatusPendencia, TomStatus> = {
  Crítico: "perigo",
  Atenção: "alerta",
};

const TOM_CNH: Record<StatusCnh, TomStatus> = {
  "CNH Vencida": "perigo",
  "CNH com Impedimento": "indigo",
  "CNH à Vencer": "alerta",
};

/** O cabeçalho fica fixo e ganha uma sombra suave só depois que a lista é rolada */
const CLASSE_CABECALHO =
  "sticky top-0 z-[1] bg-white px-2 py-2 text-left text-[9.5px] font-semibold uppercase tracking-[0.07em] text-[#94A3B8] transition-shadow first:pl-4 last:pr-4 group-data-[rolado=true]/rolagem:shadow-[0_8px_10px_-10px_rgba(30,27,75,0.25)]";
const CLASSE_CELULA = "px-2 py-2.5 first:pl-4 last:pr-4";
const CLASSE_LINHA =
  "group cursor-pointer border-t border-[#F1F1F6] transition-colors hover:bg-[#F8F8FC] focus-visible:bg-[#EEF2FF] focus-visible:outline-none";

/** Estilo compartilhado dos cartões compactos exibidos em telas `< 640px` */
const CLASSE_CARTAO_MOBILE =
  "flex w-full cursor-pointer flex-col gap-1.5 rounded-xl border border-[#EFEFF5] bg-[#FAFAFD] px-3 py-2.5 text-left transition-colors hover:border-[#C7D2FE] hover:bg-[#F5F6FF] active:bg-[#EEF2FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]";

/** Torna a linha clicável e acessível via teclado */
function propsLinhaClicavel(acao: () => void) {
  return {
    tabIndex: 0,
    onClick: acao,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        acao();
      }
    },
  };
}

/* ========================================================= */
/*  VEÍCULOS                                                 */
/* ========================================================= */

interface VeiculosAtencaoTabelaProps {
  veiculos: VeiculoAtencao[];
  onFocarVeiculo: (placa: string) => void;
  className?: string;
}

export function VeiculosAtencaoTabela({ veiculos, onFocarVeiculo, className }: VeiculosAtencaoTabelaProps) {
  return (
    <TorreCard
      titulo="Veículos que Exigem Atenção"
      corIndicador="#E11D48"
      contador={veiculos.length}
      acao="Ver Todos"
      className={className}
      rolavel
    >
      {/* Visão em cartões empilhados para telas estreitas (< 640px) */}
      <ul className="flex flex-col gap-2 px-3 pb-3 pt-1 sm:hidden">
        {veiculos.length === 0 ? (
          <li className="py-6 text-center text-[12px] text-[#94A3B8]">
            Nenhum veículo exigindo atenção no recorte atual.
          </li>
        ) : (
          veiculos.map((v) => (
            <li key={v.placa}>
              <button
                type="button"
                onClick={() => onFocarVeiculo(v.placa)}
                title={`${v.filial} · ${v.km} · Revisão: ${v.revisao} — toque para ver no mapa`}
                className={CLASSE_CARTAO_MOBILE}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold tracking-wide text-[#1E1B4B]">
                    {v.placa}
                    <Crosshair className="h-3 w-3 shrink-0 text-[#6366F1]" aria-hidden />
                  </span>
                  <StatusBadge tom={TOM_PENDENCIA[v.status]}>{v.status}</StatusBadge>
                </div>

                <p className="text-[11.5px] leading-snug text-[#334155]">
                  <span className="font-medium">{v.modelo}</span>
                  <span className="text-[#94A3B8]"> · </span>
                  <span className="text-[#64748B]">{v.filial}</span>
                  {v.condutor && v.condutor !== "—" && (
                    <>
                      <span className="text-[#94A3B8]"> · </span>
                      <span className="text-[#64748B]">{v.condutor}</span>
                    </>
                  )}
                </p>

                <p className="text-[11.5px] leading-snug text-[#475569]">{v.pendencia}</p>
              </button>
            </li>
          ))
        )}
      </ul>

      {/* Visão tabular original (>= 640px) */}
      <table className="hidden w-full min-w-[460px] text-[12px] sm:table">
        <thead>
          <tr>
            <th className={CLASSE_CABECALHO}>Placa</th>
            <th className={CLASSE_CABECALHO}>Modelo</th>
            <th className={CLASSE_CABECALHO}>Condutor</th>
            <th className={CLASSE_CABECALHO}>Pendência</th>
            <th className={`${CLASSE_CABECALHO} text-right`}>Status</th>
          </tr>
        </thead>
        <tbody>
          {veiculos.map((v) => (
            <tr
              key={v.placa}
              className={CLASSE_LINHA}
              title={`${v.filial} · ${v.km} · Revisão: ${v.revisao} — clique para ver no mapa`}
              {...propsLinhaClicavel(() => onFocarVeiculo(v.placa))}
            >
              <td className={CLASSE_CELULA}>
                <span className="inline-flex items-center gap-1.5 font-bold tracking-wide text-[#1E1B4B]">
                  {v.placa}
                  <Crosshair className="h-3 w-3 text-[#4F46E5] opacity-0 transition-opacity group-hover:opacity-100" />
                </span>
              </td>
              <td className={`${CLASSE_CELULA} text-[#334155]`}>{v.modelo}</td>
              <td className={`${CLASSE_CELULA} text-[#334155]`}>{v.condutor}</td>
              <td className={`${CLASSE_CELULA} max-w-[150px] truncate text-[#64748B]`}>{v.pendencia}</td>
              <td className={`${CLASSE_CELULA} text-right`}>
                <StatusBadge tom={TOM_PENDENCIA[v.status]}>{v.status}</StatusBadge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TorreCard>
  );
}

/* ========================================================= */
/*  CONDUTORES                                               */
/* ========================================================= */

interface CondutoresAtencaoTabelaProps {
  condutores: CondutorAtencao[];
  onFocarVeiculo: (placa: string) => void;
  className?: string;
}

export function CondutoresAtencaoTabela({ condutores, onFocarVeiculo, className }: CondutoresAtencaoTabelaProps) {
  return (
    <TorreCard
      titulo="Condutores que Exigem Atenção"
      corIndicador="#D97706"
      contador={condutores.length}
      acao="Ver Todos"
      className={className}
      rolavel
    >
      {/* Visão em cartões empilhados para telas estreitas (< 640px) */}
      <ul className="flex flex-col gap-2 px-3 pb-3 pt-1 sm:hidden">
        {condutores.length === 0 ? (
          <li className="py-6 text-center text-[12px] text-[#94A3B8]">
            Nenhum condutor exigindo atenção no recorte atual.
          </li>
        ) : (
          condutores.map((c) => {
            const placaVinculada = c.veiculo.split(" · ")[0];
            return (
              <li key={c.nome}>
                <button
                  type="button"
                  onClick={() => onFocarVeiculo(placaVinculada)}
                  title={`CNH ${c.categoria} · ${c.validade} · ${c.veiculo} — toque para ver no mapa`}
                  className={CLASSE_CARTAO_MOBILE}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1E1B4B]">
                      {c.nome}
                      <Crosshair className="h-3 w-3 shrink-0 text-[#6366F1]" aria-hidden />
                    </span>
                    <StatusBadge tom={TOM_CNH[c.status]}>{c.status}</StatusBadge>
                  </div>

                  <p className="text-[11.5px] leading-snug text-[#64748B]">
                    <span className="font-medium text-[#334155]">{c.filial}</span>
                    <span className="text-[#94A3B8]"> · </span>
                    <span>{c.veiculo}</span>
                  </p>

                  <p className="text-[11px] leading-snug text-[#475569]">
                    CNH {c.categoria} · {c.validade}
                    {c.obs ? ` — ${c.obs}` : ""}
                  </p>
                </button>
              </li>
            );
          })
        )}
      </ul>

      {/* Visão tabular original (>= 640px) */}
      <table className="hidden w-full min-w-[380px] text-[12px] sm:table">
        <thead>
          <tr>
            <th className={CLASSE_CABECALHO}>Nome do Condutor</th>
            <th className={CLASSE_CABECALHO}>Filial</th>
            <th className={`${CLASSE_CABECALHO} text-right`}>Status da CNH</th>
          </tr>
        </thead>
        <tbody>
          {condutores.map((c) => {
            const placaVinculada = c.veiculo.split(" · ")[0];
            return (
              <tr
                key={c.nome}
                className={CLASSE_LINHA}
                title={`CNH ${c.categoria} · ${c.validade} · ${c.veiculo}\n${c.obs}`}
                {...propsLinhaClicavel(() => onFocarVeiculo(placaVinculada))}
              >
                <td className={`${CLASSE_CELULA} font-semibold text-[#1E1B4B]`}>{c.nome}</td>
                <td className={`${CLASSE_CELULA} text-[#334155]`}>{c.filial}</td>
                <td className={`${CLASSE_CELULA} text-right`}>
                  <StatusBadge tom={TOM_CNH[c.status]}>{c.status}</StatusBadge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </TorreCard>
  );
}
