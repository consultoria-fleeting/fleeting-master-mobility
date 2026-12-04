/**
 * RelatorioGerencialModal — Relatório Gerencial da Frota (FLEET-2358).
 *
 * Aberto pelo botão "Relatório Gerencial" da Torre de Controle herdando o mês
 * fechado e os filtros ativos no painel (sem seletor interno de período).
 *
 * Estrutura fiel ao protótipo homologado (6 blocos na ordem oficial):
 *   1. Indicadores de custo (5 cards + gráfico TCO mensal c/ linha ano anterior + tabela acumulado)
 *   2. Abastecimento e consumo (4 cards)
 *   3. Manutenção (4 cards + gráfico mensal Preventiva × Corretiva)
 *   4. Multas (4 cards + gráfico horizontal por gravidade, sem tabela)
 *   5. Sinistros (3 cards + tabela de ocorrências)
 *   6. Inventário de veículos e condutores (5 cards + gráfico horizontal por categoria)
 *   + Rodapé "Definições dos indicadores" (sempre aberto na exportação em PDF A4 retrato).
 *
 * Preparado para integração futura com a API da FLEET-2357 (estados de skeleton,
 * "sem dados no período" e falha isolada por bloco sem derrubar o relatório).
 *
 * TODO(security): em produção, os dados consolidados devem ser retornados pelo
 * backend já filtrados pelo escopo de permissão extraído do JWT autenticado.
 */

"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { BlocoRelatorioId } from "@/types/relatorio-gerencial";
import type { FiltrosTorre } from "@/types/torre-de-controle";
import type { DadosTorreConsolidados } from "./mock-data";
import { BarrasHorizontaisRelatorio } from "./relatorio/barras-horizontais-relatorio";
import { BlocoRelatorio, CardIndicadorRelatorio } from "./relatorio/bloco-relatorio";
import {
  GraficoManutencaoMensalRelatorio,
  GraficoTcoMensalRelatorio,
} from "./relatorio/graficos-relatorio";
import { LogoFleeting } from "./relatorio/logo-fleeting";
import { obterDadosRelatorioGerencial } from "./relatorio/mock-relatorio-gerencial";
import {
  classeVariacaoCusto,
  formatarDecimal1,
  formatarInteiro,
  formatarMoedaCentavos,
  formatarMoedaInteira,
  formatarVariacaoSinal,
} from "./relatorio/relatorio-utils";

interface RelatorioGerencialModalProps {
  aberto: boolean;
  onOpenChange: (aberto: boolean) => void;
  dados: DadosTorreConsolidados;
  filtros: FiltrosTorre;
  /** Estado opcional de carregamento global (integração futura com FLEET-2357) */
  carregando?: boolean;
  /** Erros isolados por bloco (integração futura com FLEET-2357) */
  errosPorBloco?: Partial<Record<BlocoRelatorioId, string>>;
  onTentarNovamenteBloco?: (bloco: BlocoRelatorioId) => void;
}

export function RelatorioGerencialModal({
  aberto,
  onOpenChange,
  dados,
  filtros,
  carregando = false,
  errosPorBloco = {},
  onTentarNovamenteBloco,
}: RelatorioGerencialModalProps) {
  const [definicoesAbertas, setDefinicoesAbertas] = useState(true);

  const relatorio = useMemo(
    () => obterDadosRelatorioGerencial(dados, filtros),
    [dados, filtros]
  );

  function exportarEmPdf() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }

  const { custos, abastecimento, manutencao, multas, sinistros, inventario } = relatorio;

  return (
    <Dialog open={aberto} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="font-poppins flex h-[95dvh] w-[calc(100%-0.75rem)] max-w-[1020px] flex-col gap-0 overflow-hidden rounded-xl border border-[#CBD5E1]/90 bg-[#F4F6FA] p-0 text-[#1E293B] shadow-[0_28px_80px_-20px_rgba(15,23,42,0.55)] ring-0 sm:h-[92dvh] sm:w-[calc(100%-3rem)] sm:rounded-2xl print:static print:inset-auto print:h-auto print:w-full print:max-w-none print:translate-x-0 print:translate-y-0 print:overflow-visible print:rounded-none print:border-0 print:bg-white print:shadow-none"
      >
        <div
          id="relatorio-gerencial-print"
          className="flex h-full min-h-0 flex-col overflow-hidden bg-[#F4F6FA] print:h-auto print:overflow-visible print:bg-white"
        >
          {/* Barra superior fixa de ações (oculta na impressão PDF) */}
          <header className="no-print flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-3.5 py-2.5 sm:px-6">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <span className="text-[13px] font-bold text-[#13346E]">Relatório Gerencial</span>
              <span className="text-[11.5px] text-[#64748B]">{relatorio.mesReferenciaRotulo}</span>
              <span className="hidden text-[11.5px] text-[#64748B] sm:inline">
                {relatorio.escopoToolbarRotulo}
              </span>
              <span className="hidden text-[11px] text-[#94A3B8] md:inline">dados simulados</span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button
                id="btn-exportar-relatorio-pdf"
                type="button"
                onClick={exportarEmPdf}
                className="h-8 gap-1.5 rounded-[6px] border border-[#13346E] bg-[#13346E] px-3 text-[11.5px] font-semibold text-white hover:bg-[#0D2552]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Exportar PDF</span>
              </Button>

              <DialogClose
                aria-label="Fechar relatório gerencial"
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-[#D1D5DB] bg-white px-3 text-[11.5px] font-medium text-[#1E293B] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13346E]/30"
              >
                <span>Fechar</span>
                <X className="h-3.5 w-3.5 text-[#475569]" />
              </DialogClose>
            </div>
          </header>

          {/* Corpo rolável do documento */}
          <div className="rolagem-suave min-h-0 flex-1 overflow-y-auto print:block print:overflow-visible">
            <article className="mx-auto flex w-full max-w-[920px] flex-col gap-7 px-3.5 pb-12 pt-5 sm:px-6 sm:pt-7 print:block print:max-w-none print:space-y-4 print:px-0 print:py-0">
              {/* Cabeçalho institucional (logo Fleeting + tagline + título + 2 cards fixos) */}
              <div className="relatorio-evitar-quebra flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#E5E7EB] border-b-[2.5px] border-b-[#13346E] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:px-6 sm:py-4">
                  <LogoFleeting />
                  <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#13346E] sm:text-[10.5px]">
                    TECNOLOGIA GERANDO RESULTADOS
                  </span>
                </div>

                <DialogTitle className="mt-5 text-[21px] font-bold tracking-[-0.02em] text-[#13346E] sm:text-[23px] print:mt-4 print:text-[19px]">
                  Relatório Gerencial da Frota
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Consolidação gerencial da frota referente a {relatorio.mesReferenciaRotulo}.
                </DialogDescription>

                {/* Dois cards compactos lado a lado, sem texto de apoio */}
                <div className="mt-3 grid w-full max-w-[360px] grid-cols-2 gap-2.5 print:grid-cols-2">
                  <div className="rounded-[6px] border border-[#E5E7EB] border-l-[3px] border-l-[#13346E] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <p className="text-[8.5px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                      Mês de referência
                    </p>
                    <p className="mt-0.5 text-[13px] font-bold text-[#13346E]">
                      {relatorio.mesReferenciaRotulo}
                    </p>
                  </div>

                  <div className="rounded-[6px] border border-[#E5E7EB] border-l-[3px] border-l-[#13346E] bg-white px-3 py-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                    <p className="text-[8.5px] font-semibold uppercase tracking-[0.06em] text-[#64748B]">
                      Total da frota ativa
                    </p>
                    <p className="mt-0.5 text-[13px] font-bold tabular-nums text-[#13346E]">
                      {formatarInteiro(relatorio.totalFrotaAtiva)}{" "}
                      {relatorio.totalFrotaAtiva === 1 ? "veículo" : "veículos"}
                    </p>
                  </div>
                </div>
              </div>

              {/* ================================================= */}
              {/* 1. INDICADORES DE CUSTO                           */}
              {/* ================================================= */}
              <BlocoRelatorio
                titulo="1. Indicadores de custo"
                nota="TCO (custo total de propriedade) é a soma de locação, combustível, manutenção, multas e sinistros. A variação é comparada ao mês anterior."
                carregando={carregando}
                vazio={relatorio.semDadosNoPeriodo}
                erro={errosPorBloco.custos}
                onTentarNovamente={
                  onTentarNovamenteBloco ? () => onTentarNovamenteBloco("custos") : undefined
                }
                skeletonQtdCards={5}
                skeletonComGrafico
                skeletonComTabela
              >
                <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 lg:grid-cols-5 print:grid-cols-5 print:gap-1.5">
                  <CardIndicadorRelatorio
                    rotulo="TCO do mês"
                    valor={formatarMoedaInteira(custos.tcoMes)}
                    destaque
                    variacaoCusto={{
                      percentual: custos.variacaoTcoMes,
                      textoComplementar: `vs. mês anterior (${formatarMoedaInteira(custos.tcoMesAnterior)})`,
                    }}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Custo por km"
                    valor={formatarMoedaCentavos(custos.custoPorKmMes)}
                    apoio={`${formatarInteiro(custos.kmRodadosMes)} km rodados no mês`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Custo médio por veículo"
                    valor={formatarMoedaInteira(custos.custoMedioPorVeiculo)}
                    apoio={`${formatarInteiro(custos.veiculosAtivosMes)} veículos ativos no mês`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="TCO acumulado no ano"
                    valor={formatarMoedaInteira(custos.tcoAcumuladoAno)}
                    destaque
                    variacaoCusto={{
                      percentual: custos.variacaoTcoAno,
                      textoComplementar: `vs. mesmo período de\u00A0${relatorio.anoAnterior}`,
                    }}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Custo por km no ano"
                    valor={formatarMoedaCentavos(custos.custoPorKmAno)}
                    apoio={`${formatarInteiro(custos.kmRodadosAno)} km rodados no ano`}
                    className="min-[380px]:last:col-span-2 lg:last:col-span-1 print:last:col-span-1"
                  />
                </div>

                <GraficoTcoMensalRelatorio
                  ano={relatorio.ano}
                  anoAnterior={relatorio.anoAnterior}
                  dados={custos.evolucaoMensal}
                />

                {/* Tabela do acumulado por componente — cartões compactos em < 640px, tabela em >= 640px e PDF */}
                <div className="flex flex-col gap-2 sm:hidden print:hidden">
                  {custos.tabelaAcumulado.map((linha) => (
                    <div
                      key={linha.id}
                      className="rounded-[8px] border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[12px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F172A]">{linha.componente}</span>
                        <span className="font-bold tabular-nums text-[#0F172A]">
                          {formatarMoedaInteira(linha.acumuladoAtual)}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] text-[#64748B]">
                        <span>
                          {relatorio.anoAnterior}:{" "}
                          <strong className="font-medium tabular-nums text-[#334155]">
                            {formatarMoedaInteira(linha.mesmoPeriodoAnterior)}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-2 tabular-nums">
                          <strong className={classeVariacaoCusto(linha.variacaoPercentual)}>
                            {formatarVariacaoSinal(linha.variacaoPercentual)}
                          </strong>
                          <span>· {formatarDecimal1(linha.participacaoPercentual)}% do TCO</span>
                        </span>
                      </div>
                    </div>
                  ))}
                  <div className="rounded-[8px] border border-[#13346E] bg-[#EEF2FA] px-3.5 py-2.5 text-[12px]">
                    <div className="flex items-center justify-between gap-2 font-bold text-[#13346E]">
                      <span>TCO total</span>
                      <span className="tabular-nums">
                        {formatarMoedaInteira(custos.tcoAcumuladoAno)}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#334155]">
                      <span>
                        {relatorio.anoAnterior}:{" "}
                        <strong className="tabular-nums">
                          {formatarMoedaInteira(custos.tcoAcumuladoAnoAnterior)}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-2 tabular-nums">
                        <strong className={classeVariacaoCusto(custos.variacaoTcoAno)}>
                          {formatarVariacaoSinal(custos.variacaoTcoAno)}
                        </strong>
                        <span>· 100,0%</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="relatorio-evitar-quebra hidden overflow-hidden rounded-[8px] border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:block print:block">
                  <table className="w-full border-collapse text-[11.5px]">
                    <thead>
                      <tr className="bg-[#13346E] text-white">
                        <th className="px-3.5 py-2.5 text-left font-semibold">Componente</th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">
                          Acumulado {relatorio.ano}
                        </th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">
                          Mesmo período {relatorio.anoAnterior}
                        </th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">Variação</th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">
                          Participação no TCO
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {custos.tabelaAcumulado.map((linha) => (
                        <tr
                          key={linha.id}
                          className="relatorio-evitar-quebra border-t border-[#F1F5F9] odd:bg-white even:bg-[#F8FAFC]"
                        >
                          <td className="px-3.5 py-2 font-medium text-[#1E293B]">
                            {linha.componente}
                          </td>
                          <td className="px-3.5 py-2 text-right tabular-nums text-[#0F172A]">
                            {formatarMoedaInteira(linha.acumuladoAtual)}
                          </td>
                          <td className="px-3.5 py-2 text-right tabular-nums text-[#475569]">
                            {formatarMoedaInteira(linha.mesmoPeriodoAnterior)}
                          </td>
                          <td
                            className={cn(
                              "px-3.5 py-2 text-right font-semibold tabular-nums",
                              classeVariacaoCusto(linha.variacaoPercentual)
                            )}
                          >
                            {formatarVariacaoSinal(linha.variacaoPercentual)}
                          </td>
                          <td className="px-3.5 py-2 text-right tabular-nums text-[#334155]">
                            {formatarDecimal1(linha.participacaoPercentual)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="relatorio-evitar-quebra border-t-2 border-[#13346E] bg-[#F1F5F9] font-bold text-[#0F172A]">
                        <td className="px-3.5 py-2.5">TCO total</td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums">
                          {formatarMoedaInteira(custos.tcoAcumuladoAno)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums">
                          {formatarMoedaInteira(custos.tcoAcumuladoAnoAnterior)}
                        </td>
                        <td
                          className={cn(
                            "px-3.5 py-2.5 text-right tabular-nums",
                            classeVariacaoCusto(custos.variacaoTcoAno)
                          )}
                        >
                          {formatarVariacaoSinal(custos.variacaoTcoAno)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums">100,0%</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </BlocoRelatorio>

              {/* ================================================= */}
              {/* 2. ABASTECIMENTO E CONSUMO                        */}
              {/* ================================================= */}
              <BlocoRelatorio
                titulo="2. Abastecimento e consumo"
                nota="Consumo médio (km/l) = quilometragem rodada no período ÷ litros abastecidos."
                carregando={carregando}
                vazio={relatorio.semDadosNoPeriodo}
                erro={errosPorBloco.abastecimento}
                onTentarNovamente={
                  onTentarNovamenteBloco
                    ? () => onTentarNovamenteBloco("abastecimento")
                    : undefined
                }
                skeletonQtdCards={4}
              >
                <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 lg:grid-cols-4 print:grid-cols-4">
                  <CardIndicadorRelatorio
                    rotulo="Gasto com combustível no mês"
                    valor={formatarMoedaInteira(abastecimento.gastoCombustivelMes)}
                    apoio={`${formatarInteiro(abastecimento.litrosMes)} litros`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Preço médio do litro no mês"
                    valor={formatarMoedaCentavos(abastecimento.precoMedioLitroMes)}
                    apoio={`No ano: ${formatarMoedaCentavos(abastecimento.precoMedioLitroAno)}`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Consumo médio no mês"
                    valor={`${formatarDecimal1(abastecimento.consumoMedioMes)} km/l`}
                    apoio={`No ano: ${formatarDecimal1(abastecimento.consumoMedioAno)} km/l`}
                    destaque
                  />
                  <CardIndicadorRelatorio
                    rotulo="Combustível acumulado no ano"
                    valor={formatarMoedaInteira(abastecimento.combustivelAcumuladoAno)}
                    apoio={`${formatarInteiro(abastecimento.litrosAno)} litros no ano`}
                  />
                </div>
              </BlocoRelatorio>

              {/* ================================================= */}
              {/* 3. MANUTENÇÃO                                     */}
              {/* ================================================= */}
              <BlocoRelatorio
                titulo="3. Manutenção"
                nota="Ordens de serviço (OS) de manutenção preventiva e corretiva. Uma frota saudável concentra a maior parte das OS em preventivas."
                carregando={carregando}
                vazio={relatorio.semDadosNoPeriodo}
                erro={errosPorBloco.manutencao}
                onTentarNovamente={
                  onTentarNovamenteBloco ? () => onTentarNovamenteBloco("manutencao") : undefined
                }
                skeletonQtdCards={4}
                skeletonComGrafico
              >
                <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 lg:grid-cols-4 print:grid-cols-4">
                  <CardIndicadorRelatorio
                    rotulo="Custo de manutenção no mês"
                    valor={formatarMoedaInteira(manutencao.custoMes)}
                    apoio={`${manutencao.osPreventivasMes} preventivas e ${manutencao.osCorretivasMes} corretivas`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Custo de manutenção no ano"
                    valor={formatarMoedaInteira(manutencao.custoAno)}
                    apoio={`${formatarInteiro(manutencao.totalOsAno)} OS no ano`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="OS preventivas no ano"
                    valor={`${formatarDecimal1(manutencao.percentualPreventivasAno)}%`}
                    apoio="do total de OS"
                  />
                  <CardIndicadorRelatorio
                    rotulo="Tempo médio em oficina"
                    valor={`${formatarDecimal1(manutencao.tempoMedioOficinaDias)} dias`}
                    apoio="média do ano por OS"
                  />
                </div>

                <GraficoManutencaoMensalRelatorio
                  ano={relatorio.ano}
                  dados={manutencao.evolucaoMensal}
                />
              </BlocoRelatorio>

              {/* ================================================= */}
              {/* 4. MULTAS                                         */}
              {/* ================================================= */}
              <BlocoRelatorio
                titulo="4. Multas"
                nota="Infrações registradas no módulo Multas e Documentação, pela data da infração. Pontos e valores seguem a gravidade definida no Código de Trânsito Brasileiro."
                carregando={carregando}
                vazio={relatorio.semDadosNoPeriodo}
                erro={errosPorBloco.multas}
                onTentarNovamente={
                  onTentarNovamenteBloco ? () => onTentarNovamenteBloco("multas") : undefined
                }
                skeletonQtdCards={4}
                skeletonComGrafico
              >
                <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 lg:grid-cols-4 print:grid-cols-4">
                  <CardIndicadorRelatorio
                    rotulo="Multas no mês"
                    valor={formatarInteiro(multas.multasMes)}
                    apoio={`${formatarMoedaInteira(multas.valorMultasMes)} em valor`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Multas no ano"
                    valor={formatarInteiro(multas.multasAno)}
                    apoio={`${formatarMoedaInteira(multas.valorMultasAno)} em valor`}
                    destaque
                  />
                  <CardIndicadorRelatorio
                    rotulo="Pontos na CNH no ano"
                    valor={formatarInteiro(multas.pontosCnhAno)}
                    apoio={`${formatarInteiro(multas.infracoesGravesOuGravissimas)} infrações graves ou gravíssimas`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Indicação de condutor"
                    valor={`${formatarInteiro(multas.indicacoesPendentes)} ${
                      multas.indicacoesPendentes === 1 ? "pendente" : "pendentes"
                    }`}
                    apoio={`${formatarDecimal1(multas.percentualIndicadasAno)}% das multas do ano já indicadas`}
                  />
                </div>

                <BarrasHorizontaisRelatorio
                  titulo="Multas do ano por gravidade"
                  itens={multas.porGravidade}
                />
              </BlocoRelatorio>

              {/* ================================================= */}
              {/* 5. SINISTROS                                      */}
              {/* ================================================= */}
              <BlocoRelatorio
                titulo="5. Sinistros"
                nota="Ocorrências registradas no ano até o mês de referência."
                carregando={carregando}
                vazio={relatorio.semDadosNoPeriodo}
                erro={errosPorBloco.sinistros}
                onTentarNovamente={
                  onTentarNovamenteBloco ? () => onTentarNovamenteBloco("sinistros") : undefined
                }
                skeletonQtdCards={3}
                skeletonComTabela
              >
                <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 sm:grid-cols-3 print:grid-cols-3">
                  <CardIndicadorRelatorio
                    rotulo="Sinistros no ano"
                    valor={formatarInteiro(sinistros.sinistrosAno)}
                    apoio={`${formatarInteiro(sinistros.comResponsabilidadeCondutor)} com responsabilidade do condutor`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Custo total no ano"
                    valor={formatarMoedaInteira(sinistros.custoTotalAno)}
                    apoio={
                      sinistros.sinistrosComVitima > 0 && sinistros.mesSinistroComVitima
                        ? `${sinistros.sinistrosComVitima} sinistro com vítima (${sinistros.mesSinistroComVitima})`
                        : "Nenhum sinistro com vítima no período"
                    }
                  />
                  <CardIndicadorRelatorio
                    rotulo="Custo médio por sinistro"
                    valor={formatarMoedaInteira(sinistros.custoMedioPorSinistro)}
                    className="min-[380px]:last:col-span-2 sm:last:col-span-1 print:last:col-span-1"
                  />
                </div>

                {sinistros.ocorrencias.length === 0 ? (
                  <div className="rounded-[8px] border border-dashed border-[#CBD5E1] bg-white px-4 py-5 text-center text-[12px] text-[#64748B]">
                    Nenhum sinistro registrado no período.
                  </div>
                ) : (
                  <>
                    {/* Mobile (< 640px): cartões compactos sem scroll horizontal */}
                    <ul className="flex flex-col gap-2 sm:hidden print:hidden">
                      {sinistros.ocorrencias.map((ocorrencia) => (
                        <li
                          key={ocorrencia.id}
                          className="rounded-[8px] border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-[12px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[12px] font-bold tracking-wide text-[#13346E]">
                              {ocorrencia.placa}
                            </span>
                            <span className="font-bold tabular-nums text-[#0F172A]">
                              {formatarMoedaInteira(ocorrencia.valorReparo)}
                            </span>
                          </div>
                          <p className="mt-1 text-[11.5px] text-[#334155]">{ocorrencia.condutor}</p>
                          <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-[#64748B]">
                            <span>{ocorrencia.data}</span>
                            <span className="font-medium text-[#475569]">
                              Responsabilidade: {ocorrencia.responsabilidade}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>

                    {/* Desktop (>= 640px) e PDF A4: tabela completa fiel ao protótipo */}
                    <div className="hidden overflow-hidden rounded-[8px] border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:block print:block">
                      <table className="w-full border-collapse text-[11.5px]">
                        <thead>
                          <tr className="bg-[#13346E] text-white">
                            <th className="px-3.5 py-2.5 text-left font-semibold">Data</th>
                            <th className="px-3.5 py-2.5 text-left font-semibold">Placa</th>
                            <th className="px-3.5 py-2.5 text-left font-semibold">
                              Condutor envolvido
                            </th>
                            <th className="px-3.5 py-2.5 text-left font-semibold">
                              Responsabilidade
                            </th>
                            <th className="px-3.5 py-2.5 text-right font-semibold">
                              Valor do reparo
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {sinistros.ocorrencias.map((ocorrencia) => (
                            <tr
                              key={ocorrencia.id}
                              className="relatorio-evitar-quebra border-t border-[#F1F5F9] odd:bg-white even:bg-[#F8FAFC]"
                            >
                              <td className="whitespace-nowrap px-3.5 py-2 tabular-nums text-[#334155]">
                                {ocorrencia.data}
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2 font-mono font-semibold text-[#0F172A]">
                                {ocorrencia.placa}
                              </td>
                              <td className="px-3.5 py-2 text-[#1E293B]">{ocorrencia.condutor}</td>
                              <td className="px-3.5 py-2 text-[#475569]">
                                {ocorrencia.responsabilidade}
                              </td>
                              <td className="whitespace-nowrap px-3.5 py-2 text-right font-medium tabular-nums text-[#0F172A]">
                                {formatarMoedaInteira(ocorrencia.valorReparo)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </BlocoRelatorio>

              {/* ================================================= */}
              {/* 6. INVENTÁRIO DE VEÍCULOS E CONDUTORES            */}
              {/* ================================================= */}
              <BlocoRelatorio
                titulo="6. Inventário de veículos e condutores"
                nota="Posição atual do cadastro, sem considerar veículos desmobilizados."
                carregando={carregando}
                vazio={relatorio.semDadosNoPeriodo}
                erro={errosPorBloco.inventario}
                onTentarNovamente={
                  onTentarNovamenteBloco ? () => onTentarNovamenteBloco("inventario") : undefined
                }
                skeletonQtdCards={5}
                skeletonComGrafico
              >
                <div className="grid grid-cols-1 gap-2.5 min-[380px]:grid-cols-2 lg:grid-cols-5 print:grid-cols-5 print:gap-1.5">
                  <CardIndicadorRelatorio
                    rotulo="Veículos na frota"
                    valor={formatarInteiro(inventario.veiculosNaFrota)}
                    apoio={`${inventario.emOperacao} em operação e ${inventario.emOficina} em oficina`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Cobertura de telemetria"
                    valor={`${formatarDecimal1(inventario.coberturaTelemetriaPercentual)}%`}
                    apoio={`${inventario.veiculosComTelemetria} de ${inventario.veiculosNaFrota} veículos`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Idade média da frota"
                    valor={`${formatarDecimal1(inventario.idadeMediaAnos)} anos`}
                    apoio={`KM médio: ${formatarInteiro(inventario.kmMedio)}`}
                  />
                  <CardIndicadorRelatorio
                    rotulo="Condutores ativos"
                    valor={formatarInteiro(inventario.condutoresAtivos)}
                    apoio={
                      inventario.veiculosSemCondutor === 1
                        ? "1 veículo sem condutor vinculado"
                        : `${inventario.veiculosSemCondutor} veículos sem condutor vinculado`
                    }
                    destaque
                  />
                  <CardIndicadorRelatorio
                    rotulo="Situação da CNH"
                    valor={formatarInteiro(inventario.cnhValidas)}
                    apoio={`válidas · ${inventario.cnhVencendo60Dias} vencem em até 60 dias · ${inventario.cnhVencidas} vencida · ${inventario.cnhComImpedimento} com impedimento`}
                    className="min-[380px]:last:col-span-2 lg:last:col-span-1 print:last:col-span-1"
                  />
                </div>

                <BarrasHorizontaisRelatorio
                  titulo="Veículos da frota por categoria"
                  itens={inventario.porCategoria}
                />
              </BlocoRelatorio>

              {/* ================================================= */}
              {/* RODAPÉ — DEFINIÇÕES DOS INDICADORES               */}
              {/* ================================================= */}
              <footer className="relatorio-evitar-quebra border-t border-[#DCE3EE] pt-4">
                <button
                  type="button"
                  onClick={() => setDefinicoesAbertas((atual) => !atual)}
                  aria-expanded={definicoesAbertas}
                  aria-controls="relatorio-definicoes-conteudo"
                  className="inline-flex cursor-pointer items-center gap-1 text-[12px] font-semibold text-[#1D4ED8] transition-colors hover:text-[#13346E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13346E]/30"
                >
                  {definicoesAbertas ? (
                    <ChevronDown className="no-print h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="no-print h-3.5 w-3.5" />
                  )}
                  <span>Definições dos indicadores</span>
                </button>

                <dl
                  id="relatorio-definicoes-conteudo"
                  className={cn(
                    "mt-3 flex flex-col gap-2.5 text-[11px] leading-relaxed",
                    !definicoesAbertas && "hidden print:flex"
                  )}
                >
                  {relatorio.definicoes.map((definicao) => (
                    <div key={definicao.termo} className="relatorio-evitar-quebra">
                      <dt className="font-semibold text-[#0F172A]">{definicao.termo}</dt>
                      <dd className="text-[#475569]">{definicao.descricao}</dd>
                    </div>
                  ))}
                </dl>
              </footer>
            </article>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
