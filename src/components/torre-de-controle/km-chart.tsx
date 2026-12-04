/**
 * KmChart — Gráfico de barras "KM rodado nos últimos 12 meses" (Torre de Controle V1).
 *
 * Janela móvel com os 12 meses fechados mais recentes em relação ao período
 * filtrado no cabeçalho (ex.: Nov/25 – Out/26), dimensionado para caber
 * perfeitamente na segunda linha do grid Full HD (1920×1080) sem gerar scroll.
 *
 * Em telas estreitas (`< 640px`), exibe abreviações curtas (`Nov`, `Dez`...)
 * e permite tocar em qualquer barra para revelar o tooltip com mês/ano completo e KM.
 */

"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import type { BarraKm } from "@/types/torre-de-controle";
import { TorreCard } from "./torre-card";

interface KmChartProps {
  barras: BarraKm[];
  totalKm: number;
  className?: string;
}

const formatoNumero = new Intl.NumberFormat("pt-BR");

/** Extrai o mês curto de 3 letras (ex.: "Nov/25" → "Nov") para o eixo mobile */
function obterMesCurto(rotuloMes: string): string {
  return rotuloMes.split("/")[0] || rotuloMes;
}

export function KmChart({ barras, totalKm, className }: KmChartProps) {
  const [chaveAtiva, setChaveAtiva] = useState<string | null>(null);
  const maximo = Math.max(1, ...barras.map((b) => b.km));

  return (
    <TorreCard
      titulo="KM Rodado nos Últimos 12 Meses"
      className={className}
      corpoClassName="flex flex-col px-3 pb-2.5 sm:px-4"
      extraCabecalho={
        <strong className="shrink-0 whitespace-nowrap text-[11.5px] font-semibold tabular-nums text-[#1E1B4B]">
          {formatoNumero.format(totalKm)} km
        </strong>
      }
    >
      <div
        className="flex min-h-[148px] flex-1 items-end gap-1 pt-5 sm:min-h-0 sm:gap-1.5 sm:pt-1.5"
        onMouseLeave={() => setChaveAtiva(null)}
      >
        {barras.map((barra, indice) => {
          const ativa = chaveAtiva === barra.chave;
          const alinhamentoTooltip =
            indice <= 1
              ? "left-0"
              : indice >= barras.length - 2
                ? "right-0"
                : "left-1/2 -translate-x-1/2";

          return (
            <button
              key={barra.chave}
              type="button"
              onClick={() => setChaveAtiva((atual) => (atual === barra.chave ? null : barra.chave))}
              aria-pressed={ativa}
              aria-label={`${barra.mesCompleto}: ${formatoNumero.format(barra.km)} km`}
              className="group relative flex h-full flex-1 cursor-pointer flex-col items-center justify-end focus-visible:outline-none"
            >
              {/* Tooltip (hover no desktop, foco via teclado e toque no mobile) */}
              <span
                className={cn(
                  "pointer-events-none absolute -top-1 z-10 -translate-y-full whitespace-nowrap rounded-md bg-[#1E1B4B] px-1.5 py-0.5 text-[9.5px] font-semibold text-white shadow transition-opacity",
                  alinhamentoTooltip,
                  ativa
                    ? "opacity-100"
                    : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                )}
              >
                {barra.mesCompleto}: {formatoNumero.format(barra.km)} km
              </span>
              <span
                className={cn(
                  "w-full origin-bottom rounded-t-[4px] transition-[filter,box-shadow] duration-200 group-hover:brightness-90 group-focus-visible:ring-2 group-focus-visible:ring-[#4F46E5] animate-[barra-crescer_0.6s_ease-out_backwards]",
                  ativa && "brightness-90 ring-2 ring-[#4F46E5]/35"
                )}
                style={{
                  height: `${Math.max(8, (barra.km / maximo) * 100)}%`,
                  background: barra.destaque ? "#4F46E5" : "#C7D2FE",
                  animationDelay: `${indice * 30}ms`,
                }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-1 flex gap-0.5 sm:gap-1">
        {barras.map((barra) => {
          const ativa = chaveAtiva === barra.chave;
          return (
            <span
              key={barra.chave}
              className={cn(
                "flex-1 truncate text-center text-[8.5px] font-medium sm:text-[9px]",
                barra.destaque || ativa ? "font-bold text-[#4F46E5]" : "text-[#94A3B8]"
              )}
            >
              <span className="sm:hidden">{obterMesCurto(barra.mes)}</span>
              <span className="hidden sm:inline">{barra.mes}</span>
            </span>
          );
        })}
      </div>
    </TorreCard>
  );
}
