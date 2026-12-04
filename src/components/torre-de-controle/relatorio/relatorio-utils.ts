/**
 * Formatadores PT-BR do Relatório Gerencial da Frota (FLEET-2358).
 */

const fmtInteiro = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const fmtDecimal1 = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const fmtDecimal2 = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Ex.: 87400 → "R$ 87.400" (espaço inseparável evita quebra entre "R$" e o número) */
export function formatarMoedaInteira(valor: number): string {
  return `R$\u00A0${fmtInteiro.format(Math.round(valor))}`;
}

/** Ex.: 0.9 → "R$ 0,90" · 6.12 → "R$ 6,12" */
export function formatarMoedaCentavos(valor: number): string {
  return `R$\u00A0${fmtDecimal2.format(valor)}`;
}

/** Ex.: 96800 → "96.800" */
export function formatarInteiro(valor: number): string {
  return fmtInteiro.format(Math.round(valor));
}

/** Ex.: 11.4 → "11,4" */
export function formatarDecimal1(valor: number): string {
  return fmtDecimal1.format(valor);
}

/** Ex.: 2.9 → "+2,9%" · -15.3 → "-15,3%" · 0 → "0,0%" */
export function formatarVariacaoSinal(percentual: number): string {
  if (Math.abs(percentual) < 0.05) return "0,0%";
  const sinal = percentual > 0 ? "+" : "-";
  return `${sinal}${fmtDecimal1.format(Math.abs(percentual))}%`;
}

/**
 * Classe semântica para variações de custo (Regra #8 da FLEET-2358):
 * custo subindo (> 0) = vermelho · custo caindo (< 0) = verde · estável = cinza.
 */
export function classeVariacaoCusto(percentual: number): string {
  if (Math.abs(percentual) < 0.05) return "text-[#64748B]";
  return percentual < 0 ? "text-[#15803D]" : "text-[#DC2626]";
}

/** Eixo Y dos gráficos em reais compactos: 0 → "R$ 0", 30000 → "R$ 30 mil" */
export function formatarEixoReaisMil(valor: number): string {
  if (valor === 0) return "R$ 0";
  const mil = valor / 1000;
  return `R$ ${Number.isInteger(mil) ? mil : fmtDecimal1.format(mil)} mil`;
}
