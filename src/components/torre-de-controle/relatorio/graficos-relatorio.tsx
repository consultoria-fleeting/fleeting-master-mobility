/**
 * Gráficos mensais do Relatório Gerencial da Frota (FLEET-2358):
 *
 * - `GraficoTcoMensalRelatorio`: barras empilhadas pelos 5 componentes do TCO
 *   (Locação, Combustível, Manutenção, Multas, Sinistros) + linha tracejada do TCO
 *   no mesmo mês do ano anterior, com o mês de referência em opacidade total.
 * - `GraficoManutencaoMensalRelatorio`: barras empilhadas de manutenção Preventiva
 *   e Corretiva em largura total, destacando o mês de referência.
 *
 * Renderização dupla (tela vs. PDF):
 * - Na tela (`print:hidden`): Recharts com `ResponsiveContainer` e tooltips interativos.
 * - Na impressão PDF (`hidden print:block`): SVG vetorial declarativo com `viewBox` fixo
 *   (`700×228` / `700×206`), sem `ResizeObserver` — nunca some no preview do Chrome/Edge
 *   e gera exatamente o mesmo PDF A4 em qualquer monitor (celular, 1366px, 1080p ou 4K).
 */

"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  PontoManutencaoMensalRelatorio,
  PontoTcoMensalRelatorio,
} from "@/types/relatorio-gerencial";
import { formatarEixoReaisMil, formatarMoedaInteira } from "./relatorio-utils";

/* ========================================================= */
/*  PALETA OFICIAL DO PROTÓTIPO                              */
/* ========================================================= */

const SERIES_TCO = [
  { key: "locacao", label: "Locação", cor: "#13346E" },
  { key: "combustivel", label: "Combustível", cor: "#1D5BF5" },
  { key: "manutencao", label: "Manutenção", cor: "#8EB4F7" },
  { key: "multas", label: "Multas", cor: "#DCA000" },
  { key: "sinistros", label: "Sinistros", cor: "#D93848" },
] as const;

const SERIES_MANUTENCAO = [
  { key: "preventiva", label: "Preventiva", cor: "#1642A8" },
  { key: "corretiva", label: "Corretiva", cor: "#DCA000" },
] as const;

/* ========================================================= */
/*  SHAPE REUTILIZÁVEL PARA DESTAQUE DO MÊS DE REFERÊNCIA    */
/* ========================================================= */

interface RetanguloBarraProps {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  fill?: string;
  payload?: { ehMesReferencia?: boolean };
}

function RetanguloMesDestaque({ x = 0, y = 0, width = 0, height = 0, fill, payload }: RetanguloBarraProps) {
  const [px, py, largura, altura] = [x, y, width, height].map(Number);
  if (!(altura > 0) || !(largura > 0)) return <g />;

  const opacidade = payload?.ehMesReferencia ? 1 : 0.6;
  return <rect x={px} y={py} width={largura} height={altura} fill={fill} fillOpacity={opacidade} />;
}

/* ========================================================= */
/*  SVGS VETORIAIS FIXOS PARA EXPORTAÇÃO PDF (INDEPENDENTES  */
/*  DO TAMANHO DO MONITOR DO USUÁRIO)                        */
/* ========================================================= */

const PRINT_LARGURA = 700;
const PRINT_ML = 64;
const PRINT_MR = 12;
const PRINT_MT = 12;
const PRINT_MB = 26;
const PRINT_PLOT_W = PRINT_LARGURA - PRINT_ML - PRINT_MR;

interface GraficoTcoPrintSvgProps {
  dados: PontoTcoMensalRelatorio[];
  tetoY: number;
  ticksY: number[];
}

function GraficoTcoPrintSvg({ dados, tetoY, ticksY }: GraficoTcoPrintSvgProps) {
  const alturaTotal = 228;
  const plotH = alturaTotal - PRINT_MT - PRINT_MB;
  const yScale = (valor: number) => PRINT_MT + plotH - (valor / Math.max(1, tetoY)) * plotH;
  const slotW = PRINT_PLOT_W / Math.max(1, dados.length);
  const barW = Math.min(40, slotW * 0.62);

  const pontosLinha = dados
    .map((ponto, idx) => `${PRINT_ML + slotW * (idx + 0.5)},${yScale(ponto.tcoAnoAnterior)}`)
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${PRINT_LARGURA} ${alturaTotal}`}
      className="hidden h-auto w-full print:block"
      role="img"
      aria-label="Evolução mensal do TCO por componente"
    >
      {/* Grade horizontal e eixo Y */}
      {ticksY.map((tick) => {
        const y = yScale(tick);
        return (
          <g key={tick}>
            <line
              x1={PRINT_ML}
              x2={PRINT_ML + PRINT_PLOT_W}
              y1={y}
              y2={y}
              stroke={tick === 0 ? "#E5E7EB" : "#EFF2F7"}
              strokeWidth={1}
            />
            <text
              x={PRINT_ML - 8}
              y={y + 3.5}
              textAnchor="end"
              fontSize={9.5}
              fill="#64748B"
            >
              {formatarEixoReaisMil(tick)}
            </text>
          </g>
        );
      })}

      {/* Barras empilhadas + rótulos dos meses */}
      {dados.map((ponto, idx) => {
        const cx = PRINT_ML + slotW * (idx + 0.5);
        const xBar = cx - barW / 2;
        const opacidade = ponto.ehMesReferencia ? 1 : 0.6;
        let acumulado = 0;

        return (
          <g key={ponto.mes}>
            {SERIES_TCO.map((serie) => {
              const valor = ponto[serie.key];
              if (valor <= 0) return null;
              const yTopo = yScale(acumulado + valor);
              const yBase = yScale(acumulado);
              acumulado += valor;
              return (
                <rect
                  key={serie.key}
                  x={xBar}
                  y={yTopo}
                  width={barW}
                  height={Math.max(0.5, yBase - yTopo)}
                  fill={serie.cor}
                  fillOpacity={opacidade}
                />
              );
            })}

            <text
              x={cx}
              y={PRINT_MT + plotH + 17}
              textAnchor="middle"
              fontSize={10}
              fill="#475569"
            >
              {ponto.mes}
            </text>
          </g>
        );
      })}

      {/* Linha tracejada do TCO no mesmo mês do ano anterior */}
      {dados.length > 1 && (
        <polyline
          points={pontosLinha}
          fill="none"
          stroke="#475569"
          strokeWidth={1.4}
          strokeDasharray="3 3"
        />
      )}
      {dados.map((ponto, idx) => (
        <circle
          key={`dot-${ponto.mes}`}
          cx={PRINT_ML + slotW * (idx + 0.5)}
          cy={yScale(ponto.tcoAnoAnterior)}
          r={2.4}
          fill="#334155"
        />
      ))}
    </svg>
  );
}

interface GraficoManutencaoPrintSvgProps {
  dados: PontoManutencaoMensalRelatorio[];
  tetoY: number;
  ticksY: number[];
}

function GraficoManutencaoPrintSvg({ dados, tetoY, ticksY }: GraficoManutencaoPrintSvgProps) {
  const alturaTotal = 204;
  const plotH = alturaTotal - PRINT_MT - PRINT_MB;
  const yScale = (valor: number) => PRINT_MT + plotH - (valor / Math.max(1, tetoY)) * plotH;
  const slotW = PRINT_PLOT_W / Math.max(1, dados.length);
  const barW = Math.min(40, slotW * 0.62);

  return (
    <svg
      viewBox={`0 0 ${PRINT_LARGURA} ${alturaTotal}`}
      className="hidden h-auto w-full print:block"
      role="img"
      aria-label="Custo mensal de manutenção preventiva e corretiva"
    >
      {ticksY.map((tick) => {
        const y = yScale(tick);
        return (
          <g key={tick}>
            <line
              x1={PRINT_ML}
              x2={PRINT_ML + PRINT_PLOT_W}
              y1={y}
              y2={y}
              stroke={tick === 0 ? "#E5E7EB" : "#EFF2F7"}
              strokeWidth={1}
            />
            <text
              x={PRINT_ML - 8}
              y={y + 3.5}
              textAnchor="end"
              fontSize={9.5}
              fill="#64748B"
            >
              {formatarEixoReaisMil(tick)}
            </text>
          </g>
        );
      })}

      {dados.map((ponto, idx) => {
        const cx = PRINT_ML + slotW * (idx + 0.5);
        const xBar = cx - barW / 2;
        const opacidade = ponto.ehMesReferencia ? 1 : 0.6;
        let acumulado = 0;

        return (
          <g key={ponto.mes}>
            {SERIES_MANUTENCAO.map((serie) => {
              const valor = ponto[serie.key];
              if (valor <= 0) return null;
              const yTopo = yScale(acumulado + valor);
              const yBase = yScale(acumulado);
              acumulado += valor;
              return (
                <rect
                  key={serie.key}
                  x={xBar}
                  y={yTopo}
                  width={barW}
                  height={Math.max(0.5, yBase - yTopo)}
                  fill={serie.cor}
                  fillOpacity={opacidade}
                />
              );
            })}

            <text
              x={cx}
              y={PRINT_MT + plotH + 17}
              textAnchor="middle"
              fontSize={10}
              fill="#475569"
            >
              {ponto.mes}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ========================================================= */
/*  1. EVOLUÇÃO MENSAL DO TCO POR COMPONENTE                 */
/* ========================================================= */

interface GraficoTcoMensalRelatorioProps {
  ano: number;
  anoAnterior: number;
  dados: PontoTcoMensalRelatorio[];
}

export function GraficoTcoMensalRelatorio({
  ano,
  anoAnterior,
  dados,
}: GraficoTcoMensalRelatorioProps) {
  const maiorValor = Math.max(
    1,
    ...dados.map((d) =>
      Math.max(
        d.locacao + d.combustivel + d.manutencao + d.multas + d.sinistros,
        d.tcoAnoAnterior
      )
    )
  );
  // Teto arredondado em múltiplos de R$ 30 mil (ex.: R$ 120 mil no cenário padrão)
  const passoTco = maiorValor > 40000 ? 30000 : maiorValor > 15000 ? 10000 : 5000;
  const tetoY = Math.ceil((maiorValor * 1.15) / passoTco) * passoTco;
  const ticksY = Array.from({ length: Math.round(tetoY / passoTco) + 1 }, (_, i) => i * passoTco);

  return (
    <div className="relatorio-evitar-quebra rounded-[8px] border border-[#E5E7EB] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <h3 className="text-[12px] font-semibold text-[#0F172A]">
        Evolução mensal do TCO em {ano}, por componente
      </h3>

      {/* Legenda inline no topo (fiel ao protótipo) */}
      <div className="mt-1.5 mb-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[10.5px] text-[#475569]">
        {SERIES_TCO.map((serie) => (
          <span key={serie.key} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
              style={{ background: serie.cor }}
            />
            {serie.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="relative inline-flex w-5 items-center justify-center" aria-hidden>
            <span className="w-full border-t-[1.5px] border-dashed border-[#475569]" />
            <span className="absolute h-1.5 w-1.5 rounded-full bg-[#334155]" />
          </span>
          TCO de {anoAnterior} no mesmo mês
        </span>
      </div>

      {/* Tela: Recharts interativo com tooltip */}
      <div className="h-[245px] w-full min-w-0 print:hidden [&_*]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={dados} margin={{ top: 10, right: 12, bottom: 8, left: 4 }}>
            <CartesianGrid vertical={false} stroke="#EFF2F7" />
            <XAxis
              dataKey="mes"
              axisLine={{ stroke: "#E5E7EB" }}
              tickLine={false}
              interval={0}
              height={26}
              tick={{ fontSize: 10.5, fill: "#475569" }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={68}
              domain={[0, tetoY]}
              ticks={ticksY}
              tick={{ fontSize: 10, fill: "#64748B" }}
              tickFormatter={formatarEixoReaisMil}
            />
            <Tooltip
              cursor={{ fill: "rgba(19, 52, 110, 0.05)" }}
              content={({ active, payload }) => {
                const ponto = payload?.[0]?.payload as PontoTcoMensalRelatorio | undefined;
                if (!active || !ponto) return null;
                const totalAtual =
                  ponto.locacao +
                  ponto.combustivel +
                  ponto.manutencao +
                  ponto.multas +
                  ponto.sinistros;

                return (
                  <div className="min-w-[195px] rounded-lg border border-[#1E3A8A] bg-[#0F172A] px-3 py-2.5 text-[11px] text-white shadow-lg">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#93C5FD]">
                      {ponto.mesCompleto}
                    </p>
                    <p className="mt-0.5 text-[15px] font-bold tabular-nums">
                      {formatarMoedaInteira(totalAtual)}
                    </p>
                    <ul className="mt-2 space-y-1">
                      {[...SERIES_TCO].reverse().map((serie) => (
                        <li key={serie.key} className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-[2px]"
                            style={{ background: serie.cor }}
                          />
                          <span className="text-[#CBD5E1]">{serie.label}</span>
                          <span className="ml-auto pl-3 font-semibold tabular-nums">
                            {formatarMoedaInteira(ponto[serie.key])}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 border-t border-white/15 pt-1.5 text-[10.5px] text-[#CBD5E1]">
                      Mesmo mês {anoAnterior}:{" "}
                      <strong className="font-semibold text-white tabular-nums">
                        {formatarMoedaInteira(ponto.tcoAnoAnterior)}
                      </strong>
                    </p>
                  </div>
                );
              }}
            />

            {SERIES_TCO.map((serie) => (
              <Bar
                key={serie.key}
                dataKey={serie.key}
                name={serie.label}
                stackId="tco"
                fill={serie.cor}
                maxBarSize={44}
                isAnimationActive={false}
                shape={(props: RetanguloBarraProps) => <RetanguloMesDestaque {...props} />}
              />
            ))}

            <Line
              type="linear"
              dataKey="tcoAnoAnterior"
              name={`TCO de ${anoAnterior}`}
              stroke="#475569"
              strokeWidth={1.4}
              strokeDasharray="3 3"
              isAnimationActive={false}
              dot={{ r: 2.5, fill: "#334155", stroke: "#334155", strokeWidth: 0 }}
              activeDot={{ r: 4, fill: "#13346E", stroke: "#ffffff", strokeWidth: 1.5 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* PDF: SVG vetorial fixo independente da resolução do monitor */}
      <GraficoTcoPrintSvg dados={dados} tetoY={tetoY} ticksY={ticksY} />
    </div>
  );
}

/* ========================================================= */
/*  2. CUSTO MENSAL DE MANUTENÇÃO (PREVENTIVA × CORRETIVA)   */
/* ========================================================= */

interface GraficoManutencaoMensalRelatorioProps {
  ano: number;
  dados: PontoManutencaoMensalRelatorio[];
}

export function GraficoManutencaoMensalRelatorio({
  ano,
  dados,
}: GraficoManutencaoMensalRelatorioProps) {
  const maiorValor = Math.max(1, ...dados.map((d) => d.preventiva + d.corretiva));
  const passoManutencao = maiorValor > 10000 ? 5000 : maiorValor > 4000 ? 2000 : 1000;
  const tetoY = Math.ceil(maiorValor / passoManutencao) * passoManutencao;
  const ticksY = Array.from(
    { length: Math.round(tetoY / passoManutencao) + 1 },
    (_, i) => i * passoManutencao
  );

  return (
    <div className="relatorio-evitar-quebra rounded-[8px] border border-[#E5E7EB] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <h3 className="text-[12px] font-semibold text-[#0F172A]">
        Custo mensal de manutenção em {ano}, preventivas e corretivas
      </h3>

      <div className="mt-1.5 mb-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[10.5px] text-[#475569]">
        {SERIES_MANUTENCAO.map((serie) => (
          <span key={serie.key} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
              style={{ background: serie.cor }}
            />
            {serie.label}
          </span>
        ))}
      </div>

      {/* Tela: Recharts interativo com tooltip */}
      <div className="h-[220px] w-full min-w-0 print:hidden [&_*]:outline-none">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={dados} margin={{ top: 10, right: 12, bottom: 8, left: 4 }}>
            <CartesianGrid vertical={false} stroke="#EFF2F7" />
            <XAxis
              dataKey="mes"
              axisLine={{ stroke: "#E5E7EB" }}
              tickLine={false}
              interval={0}
              height={26}
              tick={{ fontSize: 10.5, fill: "#475569" }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={68}
              domain={[0, tetoY]}
              ticks={ticksY}
              tick={{ fontSize: 10, fill: "#64748B" }}
              tickFormatter={formatarEixoReaisMil}
            />
            <Tooltip
              cursor={{ fill: "rgba(19, 52, 110, 0.05)" }}
              content={({ active, payload }) => {
                const ponto = payload?.[0]?.payload as PontoManutencaoMensalRelatorio | undefined;
                if (!active || !ponto) return null;
                const total = ponto.preventiva + ponto.corretiva;

                return (
                  <div className="min-w-[180px] rounded-lg border border-[#1E3A8A] bg-[#0F172A] px-3 py-2.5 text-[11px] text-white shadow-lg">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#93C5FD]">
                      {ponto.mesCompleto}
                    </p>
                    <p className="mt-0.5 text-[15px] font-bold tabular-nums">
                      {formatarMoedaInteira(total)}
                    </p>
                    <ul className="mt-2 space-y-1">
                      {[...SERIES_MANUTENCAO].reverse().map((serie) => (
                        <li key={serie.key} className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-[2px]"
                            style={{ background: serie.cor }}
                          />
                          <span className="text-[#CBD5E1]">{serie.label}</span>
                          <span className="ml-auto pl-3 font-semibold tabular-nums">
                            {formatarMoedaInteira(ponto[serie.key])}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              }}
            />

            {SERIES_MANUTENCAO.map((serie) => (
              <Bar
                key={serie.key}
                dataKey={serie.key}
                name={serie.label}
                stackId="manutencao"
                fill={serie.cor}
                maxBarSize={44}
                isAnimationActive={false}
                shape={(props: RetanguloBarraProps) => <RetanguloMesDestaque {...props} />}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* PDF: SVG vetorial fixo independente da resolução do monitor */}
      <GraficoManutencaoPrintSvg dados={dados} tetoY={tetoY} ticksY={ticksY} />
    </div>
  );
}
