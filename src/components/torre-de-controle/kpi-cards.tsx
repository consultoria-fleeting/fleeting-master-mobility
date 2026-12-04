/**
 * KpiCards — Linha com os 5 cards de KPI do topo da Torre de Controle.
 *
 * Cada card: label em caixa alta + ícone "i" (tooltip com a composição),
 * valor em destaque + complemento opcional + badge de variação na mesma linha,
 * e legenda concisa embaixo (layout compacto para caber em 1920×1080 sem scroll).
 *
 * Clicar no card abre um drawer amplo (Sheet do shadcn/ui) com cabeçalho Índigo
 * escuro, botão de fechar em destaque vermelho e detalhamento espaçado.
 */

"use client";

import { useState, type ReactNode } from "react";
import { ChevronRight, X } from "lucide-react";
import { InfoTooltip } from "@/components/info-tooltip";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import type { KpiTorre } from "@/types/torre-de-controle";
import { DeltaBadge } from "./delta-badge";

/** Conteúdo customizado do drawer, indexado pelo `id` do KPI */
export type ConteudosKpi = Partial<Record<string, ReactNode>>;

/* ---------- Card individual (compacto — padrão original) ---------- */

interface KpiCardProps {
  kpi: KpiTorre;
  indice: number;
  onAbrir: (kpi: KpiTorre) => void;
}

function KpiCard({ kpi, indice, onAbrir }: KpiCardProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      id={`kpi-${kpi.id}`}
      onClick={() => onAbrir(kpi)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onAbrir(kpi);
        }
      }}
      className="group relative flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-[14px] border border-[#E7E7F0] bg-white px-3 py-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C7D2FE] hover:shadow-[0_10px_30px_-14px_rgba(79,70,229,0.45)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] animate-fade-in min-[380px]:last:col-span-2 sm:px-4 md:last:col-span-1"
      style={{ animationDelay: `${indice * 50}ms`, animationFillMode: "backwards" }}
    >
      {/* Brilho sutil no hover */}
      <span className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full bg-[#4F46E5]/0 blur-2xl transition-colors duration-300 group-hover:bg-[#4F46E5]/10" />

      <div className="flex min-w-0 items-start gap-1">
        <span className="min-w-0 break-words text-[9.5px] font-semibold uppercase leading-[1.25] tracking-[0.07em] text-[#94A3B8] xl:line-clamp-2">
          {kpi.label}
        </span>
        <span
          className="inline-flex shrink-0 items-center leading-none"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          <InfoTooltip
            texto={kpi.tip}
            iconeClassName="h-3 w-3 text-[#A5B4FC] hover:text-[#4F46E5]"
            conteudoClassName="max-w-[260px] bg-[#1E1B4B] text-[#E0E7FF] leading-relaxed"
          />
        </span>
        <ChevronRight className="ml-auto hidden h-3.5 w-3.5 shrink-0 -translate-x-1 text-[#C7D2FE] opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100 sm:inline-block" />
      </div>

      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
        <span className="whitespace-nowrap text-[18.5px] font-bold leading-[1.12] tracking-tight tabular-nums text-[#1E1B4B] sm:text-[20px] 2xl:text-[23px]">
          {kpi.valor}
        </span>
        {kpi.sub && (
          <span className="whitespace-nowrap text-[11px] font-medium leading-none text-[#94A3B8]">
            {kpi.sub}
          </span>
        )}
        <DeltaBadge delta={kpi.delta} bom={kpi.bom} />
      </div>

      <p className="mt-1 break-words text-[10px] leading-snug text-[#94A3B8] sm:text-[10.5px] xl:line-clamp-2">
        {kpi.legenda}
      </p>
    </div>
  );
}

/* ---------- Drawer de detalhamento (amplo e arejado) ---------- */

interface KpiDrawerProps {
  kpi: KpiTorre | null;
  aberto: boolean;
  /** Conteúdo rico opcional (ex.: gráfico e composição no TCO do Mês) */
  conteudo?: ReactNode;
  onFechar: () => void;
}

function KpiDrawer({ kpi, aberto, conteudo, onFechar }: KpiDrawerProps) {
  const temConteudo = conteudo !== undefined;

  return (
    <Sheet open={aberto} onOpenChange={(estaAberto) => !estaAberto && onFechar()}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className={cn(
          "font-poppins gap-0 border-[#E7E7F0] bg-white p-0 data-[side=right]:w-full",
          // O Sheet base usa `data-[side=right]:w-3/4` e `data-[side=right]:sm:max-w-sm`; usamos a mesma variante para garantir precedência CSS
          temConteudo
            ? "data-[side=right]:sm:max-w-[760px]"
            : "data-[side=right]:sm:max-w-[480px]"
        )}
      >
        {kpi && (
          <>
            <SheetHeader className="relative shrink-0 gap-1.5 bg-[#1E1B4B] px-4 py-4 pr-14 text-white sm:px-6 sm:py-5 sm:pr-16">
              <SheetClose
                aria-label="Fechar detalhamento"
                title="Fechar (Esc)"
                className="absolute right-4 top-4 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#C7D2FE] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              >
                <X className="h-4 w-4" />
              </SheetClose>

              <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#A5B4FC]">
                Detalhamento
              </span>
              <SheetTitle className="text-[17px] font-semibold text-white sm:text-[18px]">
                {kpi.label}
              </SheetTitle>
              <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                <span className="text-[25px] font-bold leading-none tabular-nums text-white sm:text-[30px]">
                  {kpi.valor}
                </span>
                {kpi.sub && (
                  <span className="text-[13.5px] font-medium leading-none text-[#A5B4FC]">
                    {kpi.sub}
                  </span>
                )}
                <DeltaBadge
                  delta={kpi.delta}
                  bom={kpi.bom}
                  variante="escuro"
                  className="px-2 py-1 text-[11px]"
                />
              </div>
              <SheetDescription className="mt-0.5 text-[12px] text-[#C7D2FE] sm:text-[12.5px]">
                {kpi.legenda}
              </SheetDescription>
            </SheetHeader>

            <div className="rolagem-suave flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:gap-5 sm:p-6">
              <p className="rounded-xl border border-[#E0E7FF] bg-[#EEF2FF]/65 px-4 py-3.5 text-[13px] leading-relaxed text-[#334155]">
                {kpi.tip}
              </p>

              {temConteudo ? (
                conteudo
              ) : (
                <>
                  <ul className="divide-y divide-[#F1F1F6] rounded-xl border border-[#E7E7F0]">
                    {kpi.detalhes.map((detalhe) => (
                      <li
                        key={detalhe.label}
                        className="flex items-center justify-between gap-4 px-4 py-3.5 text-[13px]"
                      >
                        <span className="text-[#475569]">{detalhe.label}</span>
                        <span className="whitespace-nowrap font-semibold tabular-nums text-[#1E1B4B]">
                          {detalhe.valor}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {kpi.notaMetodologia && (
                    <div className="rounded-xl border border-[#C7D2FE] bg-[#EEF2FF]/75 px-4 py-3 text-[12.5px] leading-relaxed text-[#312E81]">
                      {kpi.notaMetodologia}
                    </div>
                  )}
                </>
              )}

              <p className="text-[11.5px] text-[#94A3B8]">
                Dados simulados · Comparativo considera sempre o mês fechado anterior.
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/* ---------- Linha de KPIs ---------- */

interface KpiCardsProps {
  kpis: KpiTorre[];
  /** Detalhamentos customizados por `id` do KPI (substituem a lista padrão do drawer) */
  conteudosPersonalizados?: ConteudosKpi;
}

export function KpiCards({ kpis, conteudosPersonalizados = {} }: KpiCardsProps) {
  // O KPI continua guardado ao fechar para o conteúdo não sumir durante a animação de saída
  const [kpiSelecionado, setKpiSelecionado] = useState<KpiTorre | null>(null);
  const [drawerAberto, setDrawerAberto] = useState(false);

  function abrirDrawer(kpi: KpiTorre) {
    setKpiSelecionado(kpi);
    setDrawerAberto(true);
  }

  return (
    <>
      <div className="grid shrink-0 grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 sm:gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((kpi, indice) => (
          <KpiCard key={kpi.id} kpi={kpi} indice={indice} onAbrir={abrirDrawer} />
        ))}
      </div>
      <KpiDrawer
        kpi={kpiSelecionado}
        aberto={drawerAberto}
        conteudo={kpiSelecionado ? conteudosPersonalizados[kpiSelecionado.id] : undefined}
        onFechar={() => setDrawerAberto(false)}
      />
    </>
  );
}
