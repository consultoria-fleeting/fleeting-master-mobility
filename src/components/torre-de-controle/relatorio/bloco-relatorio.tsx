/**
 * Componentes base reutilizáveis dos 6 blocos do Relatório Gerencial da Frota:
 *
 * - `BlocoRelatorio`: cabeçalho numerado azul, nota explicativa, skeleton de carga,
 *   estado "Sem dados no período" e falha isolada por bloco (com ErrorBoundary próprio).
 * - `CardIndicadorRelatorio`: card limpo de métrica com destaque opcional no topo
 *   (`#13346E`), valor tabular e variação semântica (verde queda / vermelho alta).
 */

"use client";

import { Component, type ReactNode } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { classeVariacaoCusto, formatarVariacaoSinal } from "./relatorio-utils";

/* ========================================================= */
/*  ERROR BOUNDARY ISOLADO POR BLOCO                         */
/* ========================================================= */

interface BlocoErrorBoundaryProps {
  tituloBloco: string;
  children: ReactNode;
}

interface BlocoErrorBoundaryState {
  falhou: boolean;
}

class BlocoErrorBoundary extends Component<BlocoErrorBoundaryProps, BlocoErrorBoundaryState> {
  state: BlocoErrorBoundaryState = { falhou: false };

  static getDerivedStateFromError(): BlocoErrorBoundaryState {
    return { falhou: true };
  }

  render() {
    if (this.state.falhou) {
      return (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-[12px] text-[#9F1239]"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Não foi possível exibir o bloco {this.props.tituloBloco}. Os demais blocos seguem disponíveis.
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => this.setState({ falhou: false })}
            className="h-7 gap-1.5 border-[#FDA4AF] bg-white px-2.5 text-[11px] font-semibold text-[#9F1239] hover:bg-[#FFE4E6]"
          >
            <RefreshCw className="h-3 w-3" />
            Tentar novamente
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

/* ========================================================= */
/*  SKELETON DO BLOCO                                        */
/* ========================================================= */

interface BlocoSkeletonProps {
  qtdCards: number;
  comGrafico?: boolean;
  comTabela?: boolean;
}

function BlocoSkeleton({ qtdCards, comGrafico, comTabela }: BlocoSkeletonProps) {
  const classeGrade =
    qtdCards === 5
      ? "grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-5"
      : qtdCards === 3
        ? "grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3"
        : "grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4";

  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando bloco do relatório">
      <div className={cn("grid gap-2.5", classeGrade)}>
        {Array.from({ length: qtdCards }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-[8px] border border-[#E5E7EB] bg-white p-3.5"
          >
            <Skeleton className="h-2.5 w-24 bg-[#E2E8F0]" />
            <Skeleton className="mt-2.5 h-6 w-28 bg-[#E2E8F0]" />
            <Skeleton className="mt-2 h-2.5 w-32 bg-[#F1F5F9]" />
          </div>
        ))}
      </div>

      {comGrafico && (
        <div className="rounded-[8px] border border-[#E5E7EB] bg-white p-4">
          <Skeleton className="h-3.5 w-56 bg-[#E2E8F0]" />
          <Skeleton className="mt-3 h-44 w-full bg-[#F1F5F9]" />
        </div>
      )}

      {comTabela && (
        <div className="rounded-[8px] border border-[#E5E7EB] bg-white p-4">
          <Skeleton className="h-7 w-full bg-[#E2E8F0]" />
          <div className="mt-2 flex flex-col gap-2">
            <Skeleton className="h-5 w-full bg-[#F1F5F9]" />
            <Skeleton className="h-5 w-full bg-[#F1F5F9]" />
            <Skeleton className="h-5 w-full bg-[#F1F5F9]" />
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================================================= */
/*  BLOCO DO RELATÓRIO                                       */
/* ========================================================= */

interface BlocoRelatorioProps {
  /** Ex.: "1. Indicadores de custo" */
  titulo: string;
  /** Nota explicativa curta abaixo do título */
  nota: string;
  carregando?: boolean;
  vazio?: boolean;
  mensagemVazio?: string;
  erro?: string | null;
  onTentarNovamente?: () => void;
  skeletonQtdCards?: number;
  skeletonComGrafico?: boolean;
  skeletonComTabela?: boolean;
  children: ReactNode;
}

export function BlocoRelatorio({
  titulo,
  nota,
  carregando = false,
  vazio = false,
  mensagemVazio = "Sem dados no período selecionado.",
  erro = null,
  onTentarNovamente,
  skeletonQtdCards = 4,
  skeletonComGrafico = false,
  skeletonComTabela = false,
  children,
}: BlocoRelatorioProps) {
  return (
    <section className="flex flex-col gap-3 print:block print:space-y-2.5">
      <div className="relatorio-evitar-quebra-apos">
        <h2 className="border-b border-[#DCE3EE] pb-1.5 text-[14px] font-semibold tracking-[-0.01em] text-[#1D4ED8]">
          {titulo}
        </h2>
        <p className="mt-1.5 text-[11px] leading-relaxed text-[#64748B]">{nota}</p>
      </div>

      <BlocoErrorBoundary tituloBloco={titulo}>
        {carregando ? (
          <BlocoSkeleton
            qtdCards={skeletonQtdCards}
            comGrafico={skeletonComGrafico}
            comTabela={skeletonComTabela}
          />
        ) : erro ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-[12px] text-[#9F1239]"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {erro}
            </span>
            {onTentarNovamente && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onTentarNovamente}
                className="no-print h-7 gap-1.5 border-[#FDA4AF] bg-white px-2.5 text-[11px] font-semibold text-[#9F1239] hover:bg-[#FFE4E6]"
              >
                <RefreshCw className="h-3 w-3" />
                Tentar novamente
              </Button>
            )}
          </div>
        ) : vazio ? (
          <div className="rounded-[8px] border border-dashed border-[#CBD5E1] bg-white px-4 py-6 text-center text-[12px] text-[#64748B]">
            {mensagemVazio}
          </div>
        ) : (
          children
        )}
      </BlocoErrorBoundary>
    </section>
  );
}

/* ========================================================= */
/*  CARD DE INDICADOR DO RELATÓRIO                           */
/* ========================================================= */

interface CardIndicadorRelatorioProps {
  rotulo: string;
  valor: string;
  /** Texto de apoio neutro abaixo do valor (ex.: "96.800 km rodados no mês") */
  apoio?: string;
  /** Variação de custo destacada antes do apoio (verde quando cai, vermelho quando sobe) */
  variacaoCusto?: {
    percentual: number;
    textoComplementar: string;
  };
  /** Borda superior azul-marinho (`#13346E`), conforme protótipo */
  destaque?: boolean;
  className?: string;
}

export function CardIndicadorRelatorio({
  rotulo,
  valor,
  apoio,
  variacaoCusto,
  destaque = false,
  className,
}: CardIndicadorRelatorioProps) {
  return (
    <div
      className={cn(
        "relatorio-evitar-quebra flex min-w-0 flex-col justify-start gap-1 rounded-[8px] border border-[#E5E7EB] bg-white px-3.5 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] print:gap-0.5 print:px-2 print:py-2",
        destaque && "border-t-[3px] border-t-[#13346E]",
        className
      )}
    >
      <p className="text-[9px] font-semibold uppercase leading-[1.25] tracking-[0.03em] text-[#64748B] sm:text-[9.5px] print:text-[7.5px] print:leading-[1.2] print:tracking-[0.02em]">
        {rotulo}
      </p>

      <p className="whitespace-nowrap text-[18.5px] font-bold leading-tight tracking-[-0.02em] tabular-nums text-[#0F172A] sm:text-[19.5px] print:text-[13.5px]">
        {valor}
      </p>

      {variacaoCusto ? (
        <p className="text-[10px] leading-[1.35] text-[#64748B] sm:text-[10.5px] print:text-[8px] print:leading-[1.3]">
          <span className={cn("whitespace-nowrap font-semibold tabular-nums", classeVariacaoCusto(variacaoCusto.percentual))}>
            {formatarVariacaoSinal(variacaoCusto.percentual)}
          </span>{" "}
          {variacaoCusto.textoComplementar}
        </p>
      ) : apoio ? (
        <p className="text-[10px] leading-[1.35] text-[#64748B] sm:text-[10.5px] print:text-[8px] print:leading-[1.3]">
          {apoio}
        </p>
      ) : null}
    </div>
  );
}
