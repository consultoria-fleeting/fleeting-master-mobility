/**
 * Motor determinístico de dados mockados do Relatório Gerencial da Frota (FLEET-2358).
 *
 * - Para o recorte padrão (Outubro/2026 · frota completa de 52 veículos), devolve
 *   exatamente os números consolidados do protótipo homologado de referência.
 * - Para outros meses, anos ou recortes de escopo/locadora, escala os indicadores
 *   proporcionalmente de forma determinística (zero `Math.random`), respeitando
 *   também o estado `"sem dados no período"` quando o escopo resultar em 0 veículos.
 *
 * TODO(backend): substituir pela resposta da API da FLEET-2357.
 */

import { esquemaParametrosRelatorioGerencial } from "@/schemas/relatorio-gerencial";
import type {
  DadosRelatorioGerencial,
  DefinicaoIndicadorRelatorio,
  LinhaSinistroRelatorio,
  LinhaTabelaTcoRelatorio,
  PontoManutencaoMensalRelatorio,
  PontoTcoMensalRelatorio,
} from "@/types/relatorio-gerencial";
import type { FiltrosTorre } from "@/types/torre-de-controle";
import { FROTA_COMPLETA } from "../mapa/dados-frota";
import { MESES_COMPLETOS, type DadosTorreConsolidados } from "../mock-data";

const MESES_CURTOS_MINUSCULOS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
] as const;

/** Série mensal base de TCO em 2026 (jan..dez) — jan..out somam exatamente R$ 824.100 */
const SERIE_TCO_BASE_2026 = [
  { locacao: 8100, combustivel: 47200, manutencao: 16400, multas: 4300, sinistros: 1800, anoAnt: 77400 },
  { locacao: 8100, combustivel: 46100, manutencao: 14800, multas: 2900, sinistros: 0, anoAnt: 71000 },
  { locacao: 8100, combustivel: 49500, manutencao: 15600, multas: 3800, sinistros: 2400, anoAnt: 77800 },
  { locacao: 8300, combustivel: 48800, manutencao: 19800, multas: 4600, sinistros: 0, anoAnt: 80600 },
  { locacao: 8300, combustivel: 50500, manutencao: 16900, multas: 3300, sinistros: 3900, anoAnt: 81200 },
  { locacao: 8300, combustivel: 51300, manutencao: 17300, multas: 5400, sinistros: 1200, anoAnt: 82500 },
  { locacao: 8300, combustivel: 53700, manutencao: 18200, multas: 4800, sinistros: 7600, anoAnt: 88270 },
  { locacao: 8300, combustivel: 51600, manutencao: 16700, multas: 3900, sinistros: 2100, anoAnt: 82700 },
  { locacao: 8300, combustivel: 50200, manutencao: 18100, multas: 4500, sinistros: 3400, anoAnt: 83200 },
  { locacao: 8300, combustivel: 52100, manutencao: 18600, multas: 4200, sinistros: 4200, anoAnt: 84900 },
  { locacao: 8300, combustivel: 51400, manutencao: 17800, multas: 4100, sinistros: 2600, anoAnt: 83600 },
  { locacao: 8300, combustivel: 52800, manutencao: 18900, multas: 4900, sinistros: 3800, anoAnt: 86200 },
] as const;

/** Distribuição mensal base de Manutenção (preventiva + corretiva = manutencao do TCO) */
const SERIE_MANUTENCAO_BASE_2026 = [
  { preventiva: 9400, corretiva: 7000 },
  { preventiva: 8100, corretiva: 6700 },
  { preventiva: 10900, corretiva: 4700 },
  { preventiva: 6000, corretiva: 13800 },
  { preventiva: 9200, corretiva: 7700 },
  { preventiva: 8700, corretiva: 8600 },
  { preventiva: 12900, corretiva: 5300 },
  { preventiva: 8400, corretiva: 8300 },
  { preventiva: 9400, corretiva: 8700 },
  { preventiva: 7100, corretiva: 11500 },
  { preventiva: 9600, corretiva: 8200 },
  { preventiva: 10200, corretiva: 8700 },
] as const;

/** Acumulados de referência do mesmo período do ano anterior (base jan..out 2025) */
const BASE_ANTERIOR_JAN_OUT = {
  locacao: 74700,
  combustivel: 467710,
  manutencao: 203550,
  multas: 40410,
  sinistros: 18200,
} as const;

/** 14 ocorrências de sinistros do protótipo (soma = R$ 26.600, 6 com responsabilidade do condutor) */
const SINISTROS_BASE_2026: Array<Omit<LinhaSinistroRelatorio, "id"> & { mes: number }> = [
  { mes: 10, data: "22/10/2026", placa: "FER2R34", condutor: "Gabriel Cavalcanti", responsabilidade: "Terceiro", valorReparo: 1300 },
  { mes: 10, data: "09/10/2026", placa: "QRN8H73", condutor: "Não identificado", responsabilidade: "Em apuração", valorReparo: 2900 },
  { mes: 9, data: "18/09/2026", placa: "MGA4U23", condutor: "Rodrigo Teixeira", responsabilidade: "Condutor", valorReparo: 2100 },
  { mes: 9, data: "04/09/2026", placa: "BMN4F34", condutor: "Igor Medeiros", responsabilidade: "Terceiro", valorReparo: 1300 },
  { mes: 8, data: "21/08/2026", placa: "IPI9B12", condutor: "Daniela Schmitt", responsabilidade: "Condutor", valorReparo: 2100 },
  { mes: 7, data: "28/07/2026", placa: "CEA9T90", condutor: "Francisco Holanda", responsabilidade: "Condutor", valorReparo: 3200 },
  { mes: 7, data: "19/07/2026", placa: "LKJ9L78", condutor: "Patrícia Gomes", responsabilidade: "Terceiro", valorReparo: 1400 },
  { mes: 7, data: "11/07/2026", placa: "ANH3L89", condutor: "Bianca Freitas", responsabilidade: "Condutor", valorReparo: 1900 },
  { mes: 7, data: "03/07/2026", placa: "SSA8Q01", condutor: "Luana Menezes", responsabilidade: "Terceiro", valorReparo: 1100 },
  { mes: 6, data: "16/06/2026", placa: "VCX5N67", condutor: "Aline Ribeiro", responsabilidade: "Terceiro", valorReparo: 1200 },
  { mes: 5, data: "27/05/2026", placa: "GUA8R45", condutor: "Renata Moreira", responsabilidade: "Condutor", valorReparo: 2600 },
  { mes: 5, data: "08/05/2026", placa: "BAT2Z67", condutor: "Jefferson Lima", responsabilidade: "Terceiro", valorReparo: 1300 },
  { mes: 3, data: "12/03/2026", placa: "ESP2H90", condutor: "Sabrina Castro", responsabilidade: "Condutor", valorReparo: 2400 },
  { mes: 1, data: "20/01/2026", placa: "SAV1W89", condutor: "Larissa Fonseca", responsabilidade: "Terceiro", valorReparo: 1800 },
];

const DEFINICOES_BASE: DefinicaoIndicadorRelatorio[] = [
  {
    termo: "TCO (custo total de propriedade)",
    descricao: "Soma de locação, combustível, manutenção, multas e sinistros no período.",
  },
  {
    termo: "Custo por km",
    descricao: "TCO do período dividido pelos quilômetros rodados no mesmo período.",
  },
  {
    termo: "Consumo médio (km/l)",
    descricao: "(Quilometragem final − quilometragem inicial) ÷ litros abastecidos no período.",
  },
  {
    termo: "Indicação de condutor",
    descricao:
      "Identificação do condutor responsável pela infração junto ao órgão autuador. Multas pendentes ainda não tiveram o condutor indicado no MasterMobility®.",
  },
  {
    termo: "Acumulado no ano",
    descricao: "De janeiro até o mês de referência, comparado ao mesmo intervalo do ano anterior.",
  },
  {
    termo: "Visibilidade",
    descricao:
      "Os indicadores consolidam os veículos visíveis no escopo e nos filtros aplicados na Torre de Controle para o mês de referência.",
  },
];

function arredondar1Casa(valor: number): number {
  return Math.round(valor * 10) / 10;
}

function calcularVariacao(atual: number, anterior: number): number {
  if (anterior <= 0) return 0;
  return arredondar1Casa(((atual - anterior) / anterior) * 100);
}

/**
 * Gera os dados consolidados dos 6 blocos do Relatório Gerencial a partir
 * dos dados e filtros ativos da Torre de Controle.
 */
export function obterDadosRelatorioGerencial(
  dadosTorre: DadosTorreConsolidados,
  filtros: FiltrosTorre
): DadosRelatorioGerencial {
  const validado = esquemaParametrosRelatorioGerencial.safeParse(filtros);
  const ano = validado.success ? validado.data.ano : 2026;
  const mesNumero = validado.success ? validado.data.mes : 10;
  const anoAnterior = ano - 1;

  const totalFrotaAtiva = dadosTorre.veiculosEscopo.length;
  const frotaCompleta = FROTA_COMPLETA.length;
  const fatorFrota = frotaCompleta > 0 ? totalFrotaAtiva / frotaCompleta : 0;
  const fatorAno = ano === 2026 ? 1 : ano === 2025 ? 0.94 : 0.88;
  const fatorEscala = fatorFrota * fatorAno;

  const ehCenarioPadrao =
    ano === 2026 &&
    mesNumero === 10 &&
    totalFrotaAtiva === frotaCompleta &&
    filtros.agrupamento === "todos" &&
    filtros.locadora === "todas";

  const nomeMesRef = MESES_COMPLETOS[mesNumero - 1] ?? "Outubro";
  const mesReferenciaRotulo = `${nomeMesRef}/${ano}`;
  const escopoToolbarRotulo =
    totalFrotaAtiva === frotaCompleta
      ? `frota toda (${totalFrotaAtiva} veículos)`
      : `${dadosTorre.escopoRotulo} (${totalFrotaAtiva} ${totalFrotaAtiva === 1 ? "veículo" : "veículos"})`;

  const semDadosNoPeriodo = totalFrotaAtiva === 0;

  /* ---------- Bloco 1: Indicadores de custo ---------- */
  const evolucaoMensal: PontoTcoMensalRelatorio[] = SERIE_TCO_BASE_2026.slice(0, mesNumero).map(
    (item, idx) => {
      const escalar = (v: number) => (ehCenarioPadrao ? v : Math.round(v * fatorEscala));
      const nomeMes = MESES_COMPLETOS[idx];
      return {
        mes: MESES_CURTOS_MINUSCULOS[idx],
        mesCompleto: `${nomeMes}/${ano}`,
        ehMesReferencia: idx === mesNumero - 1,
        locacao: escalar(item.locacao),
        combustivel: escalar(item.combustivel),
        manutencao: escalar(item.manutencao),
        multas: escalar(item.multas),
        sinistros: escalar(item.sinistros),
        tcoAnoAnterior: escalar(item.anoAnt),
      };
    }
  );

  const pontoAtual = evolucaoMensal[evolucaoMensal.length - 1];
  const pontoAnterior = evolucaoMensal[evolucaoMensal.length - 2];

  const somaPonto = (p: PontoTcoMensalRelatorio | undefined) =>
    p ? p.locacao + p.combustivel + p.manutencao + p.multas + p.sinistros : 0;

  const tcoMes = somaPonto(pontoAtual);
  const tcoMesAnterior = pontoAnterior
    ? somaPonto(pontoAnterior)
    : ehCenarioPadrao
      ? 84900
      : Math.round(84900 * fatorEscala);
  const variacaoTcoMes = ehCenarioPadrao ? 2.9 : calcularVariacao(tcoMes, tcoMesAnterior);

  const acumLocacao = evolucaoMensal.reduce((s, p) => s + p.locacao, 0);
  const acumCombustivel = evolucaoMensal.reduce((s, p) => s + p.combustivel, 0);
  const acumManutencao = evolucaoMensal.reduce((s, p) => s + p.manutencao, 0);
  const acumMultas = evolucaoMensal.reduce((s, p) => s + p.multas, 0);
  const acumSinistros = evolucaoMensal.reduce((s, p) => s + p.sinistros, 0);
  const tcoAcumuladoAno =
    acumLocacao + acumCombustivel + acumManutencao + acumMultas + acumSinistros;

  const proporcaoPeriodo = mesNumero / 10;
  const antLocacao = ehCenarioPadrao
    ? BASE_ANTERIOR_JAN_OUT.locacao
    : Math.round(BASE_ANTERIOR_JAN_OUT.locacao * proporcaoPeriodo * fatorEscala);
  const antCombustivel = ehCenarioPadrao
    ? BASE_ANTERIOR_JAN_OUT.combustivel
    : Math.round(BASE_ANTERIOR_JAN_OUT.combustivel * proporcaoPeriodo * fatorEscala);
  const antManutencao = ehCenarioPadrao
    ? BASE_ANTERIOR_JAN_OUT.manutencao
    : Math.round(BASE_ANTERIOR_JAN_OUT.manutencao * proporcaoPeriodo * fatorEscala);
  const antMultas = ehCenarioPadrao
    ? BASE_ANTERIOR_JAN_OUT.multas
    : Math.round(BASE_ANTERIOR_JAN_OUT.multas * proporcaoPeriodo * fatorEscala);
  const antSinistros = ehCenarioPadrao
    ? BASE_ANTERIOR_JAN_OUT.sinistros
    : Math.round(BASE_ANTERIOR_JAN_OUT.sinistros * proporcaoPeriodo * fatorEscala);

  const tcoAcumuladoAnoAnterior =
    antLocacao + antCombustivel + antManutencao + antMultas + antSinistros;
  const variacaoTcoAno = ehCenarioPadrao
    ? 2.4
    : calcularVariacao(tcoAcumuladoAno, tcoAcumuladoAnoAnterior);

  const kmRodadosMes = ehCenarioPadrao ? 96800 : Math.round(96800 * fatorFrota);
  const kmRodadosAno = ehCenarioPadrao
    ? 923600
    : Math.round(923600 * proporcaoPeriodo * fatorFrota);
  const custoPorKmMes = kmRodadosMes > 0 ? tcoMes / kmRodadosMes : 0;
  const custoPorKmAno = kmRodadosAno > 0 ? tcoAcumuladoAno / kmRodadosAno : 0;
  const custoMedioPorVeiculo = totalFrotaAtiva > 0 ? Math.round(tcoMes / totalFrotaAtiva) : 0;

  const montarLinhaTco = (
    id: LinhaTabelaTcoRelatorio["id"],
    componente: string,
    atual: number,
    anterior: number
  ): LinhaTabelaTcoRelatorio => ({
    id,
    componente,
    acumuladoAtual: atual,
    mesmoPeriodoAnterior: anterior,
    variacaoPercentual: calcularVariacao(atual, anterior),
    participacaoPercentual:
      tcoAcumuladoAno > 0 ? arredondar1Casa((atual / tcoAcumuladoAno) * 100) : 0,
  });

  const tabelaAcumulado: LinhaTabelaTcoRelatorio[] = [
    montarLinhaTco("locacao", "Locação", acumLocacao, antLocacao),
    montarLinhaTco("combustivel", "Combustível", acumCombustivel, antCombustivel),
    montarLinhaTco("manutencao", "Manutenção", acumManutencao, antManutencao),
    montarLinhaTco("multas", "Multas", acumMultas, antMultas),
    montarLinhaTco("sinistros", "Sinistros", acumSinistros, antSinistros),
  ];

  /* ---------- Bloco 2: Abastecimento e consumo ---------- */
  const gastoCombustivelMes = pontoAtual?.combustivel ?? 0;
  const precoMedioLitroMes = ano === 2026 ? 6.12 : ano === 2025 ? 5.89 : 5.64;
  const precoMedioLitroAno = ano === 2026 ? 6.04 : ano === 2025 ? 5.81 : 5.58;
  const litrosMes = ehCenarioPadrao
    ? 8513
    : precoMedioLitroMes > 0
      ? Math.round(gastoCombustivelMes / precoMedioLitroMes)
      : 0;
  const litrosAno = ehCenarioPadrao
    ? 82900
    : precoMedioLitroAno > 0
      ? Math.round(acumCombustivel / precoMedioLitroAno)
      : 0;
  const consumoMedioMes = ehCenarioPadrao
    ? 11.4
    : litrosMes > 0
      ? arredondar1Casa(kmRodadosMes / litrosMes)
      : 0;
  const consumoMedioAno = ehCenarioPadrao
    ? 11.1
    : litrosAno > 0
      ? arredondar1Casa(kmRodadosAno / litrosAno)
      : 0;

  /* ---------- Bloco 3: Manutenção ---------- */
  const evolucaoManutencao: PontoManutencaoMensalRelatorio[] = SERIE_MANUTENCAO_BASE_2026.slice(
    0,
    mesNumero
  ).map((item, idx) => ({
    mes: MESES_CURTOS_MINUSCULOS[idx],
    mesCompleto: `${MESES_COMPLETOS[idx]}/${ano}`,
    ehMesReferencia: idx === mesNumero - 1,
    preventiva: ehCenarioPadrao ? item.preventiva : Math.round(item.preventiva * fatorEscala),
    corretiva: ehCenarioPadrao ? item.corretiva : Math.round(item.corretiva * fatorEscala),
  }));

  const osPreventivasMes = ehCenarioPadrao
    ? 8
    : totalFrotaAtiva > 0
      ? Math.max(1, Math.round(8 * fatorFrota))
      : 0;
  const osCorretivasMes = ehCenarioPadrao
    ? 6
    : totalFrotaAtiva > 0
      ? Math.max(1, Math.round(6 * fatorFrota))
      : 0;
  const totalOsAno = ehCenarioPadrao
    ? 131
    : Math.round(131 * proporcaoPeriodo * fatorFrota);
  const percentualPreventivasAno = ehCenarioPadrao ? 67.2 : totalOsAno > 0 ? 67.2 : 0;
  const tempoMedioOficinaDias = totalFrotaAtiva > 0 ? 3.4 : 0;

  /* ---------- Bloco 4: Multas ---------- */
  const multasMes = ehCenarioPadrao
    ? 9
    : totalFrotaAtiva > 0
      ? Math.max(1, Math.round(9 * fatorFrota))
      : 0;
  const multasLeve = ehCenarioPadrao ? 14 : Math.round(14 * proporcaoPeriodo * fatorFrota);
  const multasMedia = ehCenarioPadrao ? 43 : Math.round(43 * proporcaoPeriodo * fatorFrota);
  const multasGrave = ehCenarioPadrao ? 19 : Math.round(19 * proporcaoPeriodo * fatorFrota);
  const multasGravissima = ehCenarioPadrao ? 13 : Math.round(13 * proporcaoPeriodo * fatorFrota);
  const multasAno = multasLeve + multasMedia + multasGrave + multasGravissima;
  const infracoesGravesOuGravissimas = multasGrave + multasGravissima;
  const pontosCnhAno = ehCenarioPadrao
    ? 400
    : multasLeve * 3 + multasMedia * 4 + multasGrave * 5 + multasGravissima * 7;
  const indicacoesPendentes = ehCenarioPadrao
    ? 2
    : Math.min(multasAno, Math.round(2 * fatorFrota));
  const percentualIndicadasAno =
    multasAno > 0 ? arredondar1Casa(((multasAno - indicacoesPendentes) / multasAno) * 100) : 0;

  /* ---------- Bloco 5: Sinistros ---------- */
  const sinistrosAteMes = SINISTROS_BASE_2026.filter((s) => s.mes <= mesNumero);
  const quantidadeSinistrosEscopo = ehCenarioPadrao
    ? sinistrosAteMes.length
    : Math.min(sinistrosAteMes.length, Math.round(sinistrosAteMes.length * fatorFrota));

  const ocorrencias: LinhaSinistroRelatorio[] = sinistrosAteMes
    .slice(0, quantidadeSinistrosEscopo)
    .map((s, idx) => ({
      id: `sinistro-${idx}-${s.placa}`,
      data: s.data.replace("/2026", `/${ano}`),
      placa: s.placa,
      condutor: s.condutor,
      responsabilidade: s.responsabilidade,
      valorReparo: ehCenarioPadrao ? s.valorReparo : Math.round(s.valorReparo * fatorAno),
    }));

  const sinistrosAno = ocorrencias.length;
  const comResponsabilidadeCondutor = ocorrencias.filter(
    (s) => s.responsabilidade === "Condutor"
  ).length;
  const custoTotalSinistrosAno = ocorrencias.reduce((s, o) => s + o.valorReparo, 0);
  const custoMedioPorSinistro =
    sinistrosAno > 0 ? Math.round(custoTotalSinistrosAno / sinistrosAno) : 0;
  const temSinistroJulho = mesNumero >= 7 && sinistrosAno >= 6;

  /* ---------- Bloco 6: Inventário de veículos e condutores ---------- */
  const emOficina = dadosTorre.contagemStatusMapa.maintenance;
  const emOperacao = Math.max(0, totalFrotaAtiva - emOficina);
  const veiculosComTelemetria = ehCenarioPadrao
    ? 46
    : dadosTorre.veiculosEscopo.filter((v) => v.temTelemetria).length;
  const coberturaTelemetriaPercentual =
    totalFrotaAtiva > 0 ? arredondar1Casa((veiculosComTelemetria / totalFrotaAtiva) * 100) : 0;

  const kmMedio =
    totalFrotaAtiva === 0
      ? 0
      : ehCenarioPadrao
        ? 55309
        : Math.round(
            dadosTorre.veiculosEscopo.reduce((s, v) => s + v.odometer, 0) / totalFrotaAtiva
          );

  const veiculosSemCondutor = ehCenarioPadrao
    ? 1
    : dadosTorre.veiculosEscopo.filter(
        (v) => !v.driver || v.driver === "Sem condutor vinculado" || v.driver === "—"
      ).length;
  const condutoresAtivos = ehCenarioPadrao
    ? 51
    : Math.max(0, totalFrotaAtiva - veiculosSemCondutor);

  const cnhVencidas = ehCenarioPadrao
    ? 1
    : dadosTorre.condutoresAtencao.filter((c) => c.status === "CNH Vencida").length;
  const cnhComImpedimento = ehCenarioPadrao
    ? 1
    : dadosTorre.condutoresAtencao.filter((c) => c.status === "CNH com Impedimento").length;
  const cnhVencendo60Dias = ehCenarioPadrao
    ? 3
    : dadosTorre.condutoresAtencao.filter((c) => c.status === "CNH à Vencer").length;
  const cnhValidas = ehCenarioPadrao
    ? 46
    : Math.max(0, condutoresAtivos - cnhVencidas - cnhComImpedimento - cnhVencendo60Dias);

  // Distribuição por categoria fiel ao protótipo (52 = 21 + 11 + 11 + 6 + 3)
  const carros = dadosTorre.veiculosEscopo.filter((v) => v.category === "car").length;
  const picapes = dadosTorre.veiculosEscopo.filter((v) => v.category === "pickup").length;
  const utilitarios = dadosTorre.veiculosEscopo.filter((v) => v.category === "van").length;
  const motos = dadosTorre.veiculosEscopo.filter((v) => v.category === "motorcycle").length;
  const picapeLeve = Math.ceil(picapes / 2);
  const picapeMedia = Math.floor(picapes / 2);

  const porCategoria = ehCenarioPadrao
    ? [
        { id: "hatch-seda", label: "Hatch / sedã", valor: 21 },
        { id: "picape-leve", label: "Picape leve", valor: 11 },
        { id: "picape-media", label: "Picape média", valor: 11 },
        { id: "utilitario", label: "Utilitário", valor: 6 },
        { id: "moto", label: "Moto", valor: 3 },
      ]
    : [
        { id: "hatch-seda", label: "Hatch / sedã", valor: carros },
        { id: "picape-leve", label: "Picape leve", valor: picapeLeve },
        { id: "picape-media", label: "Picape média", valor: picapeMedia },
        { id: "utilitario", label: "Utilitário", valor: utilitarios },
        { id: "moto", label: "Moto", valor: motos },
      ];

  return {
    ano,
    anoAnterior,
    mesNumero,
    mesReferenciaRotulo,
    escopoToolbarRotulo,
    totalFrotaAtiva,
    semDadosNoPeriodo,
    custos: {
      tcoMes,
      tcoMesAnterior,
      variacaoTcoMes,
      custoPorKmMes,
      kmRodadosMes,
      custoMedioPorVeiculo,
      veiculosAtivosMes: totalFrotaAtiva,
      tcoAcumuladoAno,
      tcoAcumuladoAnoAnterior,
      variacaoTcoAno,
      custoPorKmAno,
      kmRodadosAno,
      evolucaoMensal,
      tabelaAcumulado,
    },
    abastecimento: {
      gastoCombustivelMes,
      litrosMes,
      precoMedioLitroMes,
      precoMedioLitroAno,
      consumoMedioMes,
      consumoMedioAno,
      combustivelAcumuladoAno: acumCombustivel,
      litrosAno,
    },
    manutencao: {
      custoMes: pontoAtual?.manutencao ?? 0,
      osPreventivasMes,
      osCorretivasMes,
      custoAno: acumManutencao,
      totalOsAno,
      percentualPreventivasAno,
      tempoMedioOficinaDias,
      evolucaoMensal: evolucaoManutencao,
    },
    multas: {
      multasMes,
      valorMultasMes: pontoAtual?.multas ?? 0,
      multasAno,
      valorMultasAno: acumMultas,
      pontosCnhAno,
      infracoesGravesOuGravissimas,
      indicacoesPendentes,
      percentualIndicadasAno,
      porGravidade: [
        { id: "leve", label: "Leve", valor: multasLeve },
        { id: "media", label: "Média", valor: multasMedia },
        { id: "grave", label: "Grave", valor: multasGrave },
        { id: "gravissima", label: "Gravíssima", valor: multasGravissima },
      ],
    },
    sinistros: {
      sinistrosAno,
      comResponsabilidadeCondutor,
      custoTotalAno: custoTotalSinistrosAno,
      sinistrosComVitima: temSinistroJulho ? 1 : 0,
      mesSinistroComVitima: temSinistroJulho ? "julho" : null,
      custoMedioPorSinistro,
      ocorrencias,
    },
    inventario: {
      veiculosNaFrota: totalFrotaAtiva,
      emOperacao,
      emOficina,
      coberturaTelemetriaPercentual,
      veiculosComTelemetria,
      idadeMediaAnos: totalFrotaAtiva > 0 ? 1.7 : 0,
      kmMedio,
      condutoresAtivos,
      veiculosSemCondutor,
      cnhValidas,
      cnhVencendo60Dias,
      cnhVencidas,
      cnhComImpedimento,
      porCategoria,
    },
    definicoes: DEFINICOES_BASE,
  };
}
