/**
 * Schema Zod para validar os parâmetros de entrada do Relatório Gerencial da Frota.
 */

import { z } from "zod";

export const esquemaParametrosRelatorioGerencial = z.object({
  ano: z.coerce.number().int().min(2020).max(2035),
  mes: z.coerce.number().int().min(1).max(12),
  agrupamento: z.string().trim().min(1).max(120),
  locadora: z.string().trim().min(1).max(120),
  perfilDemo: z.enum(["filiais", "regionais", "unidades", "departamentos_restrito"]),
});

export type ParametrosRelatorioGerencial = z.infer<typeof esquemaParametrosRelatorioGerencial>;
