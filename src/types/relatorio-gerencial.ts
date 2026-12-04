/**
 * Contratos do Relatório Gerencial da Frota (FLEET-2358).
 *
 * Estrutura alinhada à consolidação mensal da FLEET-2357 (6 blocos na ordem oficial:
 * 1. Indicadores de custo · 2. Abastecimento e consumo · 3. Manutenção ·
 * 4. Multas · 5. Sinistros · 6. Inventário de veículos e condutores).
 */

export type BlocoRelatorioId =
  | "custos"
  | "abastecimento"
  | "manutencao"
  | "multas"
  | "sinistros"
  | "inventario";

export interface PontoTcoMensalRelatorio {
  /** Rótulo curto em minúsculas para o eixo X (ex.: "jan", "fev", ..., "out") */
  mes: string;
  /** Nome completo do mês (ex.: "Outubro/2026") */
  mesCompleto: string;
  /** Destaca o mês de referência com opacidade total */
  ehMesReferencia: boolean;
  locacao: number;
  combustivel: number;
  manutencao: number;
  multas: number;
  sinistros: number;
  /** Total do mesmo mês no ano anterior (linha tracejada) */
  tcoAnoAnterior: number;
}

export interface LinhaTabelaTcoRelatorio {
  id: "locacao" | "combustivel" | "manutencao" | "multas" | "sinistros";
  componente: string;
  acumuladoAtual: number;
  mesmoPeriodoAnterior: number;
  variacaoPercentual: number;
  participacaoPercentual: number;
}

export interface BlocoCustosRelatorio {
  tcoMes: number;
  tcoMesAnterior: number;
  variacaoTcoMes: number;
  custoPorKmMes: number;
  kmRodadosMes: number;
  custoMedioPorVeiculo: number;
  veiculosAtivosMes: number;
  tcoAcumuladoAno: number;
  tcoAcumuladoAnoAnterior: number;
  variacaoTcoAno: number;
  custoPorKmAno: number;
  kmRodadosAno: number;
  evolucaoMensal: PontoTcoMensalRelatorio[];
  tabelaAcumulado: LinhaTabelaTcoRelatorio[];
}

export interface BlocoAbastecimentoRelatorio {
  gastoCombustivelMes: number;
  litrosMes: number;
  precoMedioLitroMes: number;
  precoMedioLitroAno: number;
  consumoMedioMes: number;
  consumoMedioAno: number;
  combustivelAcumuladoAno: number;
  litrosAno: number;
}

export interface PontoManutencaoMensalRelatorio {
  mes: string;
  mesCompleto: string;
  ehMesReferencia: boolean;
  preventiva: number;
  corretiva: number;
}

export interface BlocoManutencaoRelatorio {
  custoMes: number;
  osPreventivasMes: number;
  osCorretivasMes: number;
  custoAno: number;
  totalOsAno: number;
  percentualPreventivasAno: number;
  tempoMedioOficinaDias: number;
  evolucaoMensal: PontoManutencaoMensalRelatorio[];
}

export interface ItemBarraHorizontalRelatorio {
  id: string;
  label: string;
  valor: number;
}

export interface BlocoMultasRelatorio {
  multasMes: number;
  valorMultasMes: number;
  multasAno: number;
  valorMultasAno: number;
  pontosCnhAno: number;
  infracoesGravesOuGravissimas: number;
  indicacoesPendentes: number;
  percentualIndicadasAno: number;
  porGravidade: ItemBarraHorizontalRelatorio[];
}

export type ResponsabilidadeSinistro = "Condutor" | "Terceiro" | "Em apuração";

export interface LinhaSinistroRelatorio {
  id: string;
  /** Formato DD/MM/AAAA */
  data: string;
  placa: string;
  condutor: string;
  responsabilidade: ResponsabilidadeSinistro;
  valorReparo: number;
}

export interface BlocoSinistrosRelatorio {
  sinistrosAno: number;
  comResponsabilidadeCondutor: number;
  custoTotalAno: number;
  sinistrosComVitima: number;
  mesSinistroComVitima: string | null;
  custoMedioPorSinistro: number;
  ocorrencias: LinhaSinistroRelatorio[];
}

export interface BlocoInventarioRelatorio {
  veiculosNaFrota: number;
  emOperacao: number;
  emOficina: number;
  coberturaTelemetriaPercentual: number;
  veiculosComTelemetria: number;
  idadeMediaAnos: number;
  kmMedio: number;
  condutoresAtivos: number;
  veiculosSemCondutor: number;
  cnhValidas: number;
  cnhVencendo60Dias: number;
  cnhVencidas: number;
  cnhComImpedimento: number;
  porCategoria: ItemBarraHorizontalRelatorio[];
}

export interface DefinicaoIndicadorRelatorio {
  termo: string;
  descricao: string;
}

export interface DadosRelatorioGerencial {
  ano: number;
  anoAnterior: number;
  mesNumero: number;
  mesReferenciaRotulo: string;
  escopoToolbarRotulo: string;
  totalFrotaAtiva: number;
  semDadosNoPeriodo: boolean;
  custos: BlocoCustosRelatorio;
  abastecimento: BlocoAbastecimentoRelatorio;
  manutencao: BlocoManutencaoRelatorio;
  multas: BlocoMultasRelatorio;
  sinistros: BlocoSinistrosRelatorio;
  inventario: BlocoInventarioRelatorio;
  definicoes: DefinicaoIndicadorRelatorio[];
}
