/**
 * BarrasHorizontaisRelatorio — Gráfico de barras horizontais proporcional reutilizável
 * do Relatório Gerencial da Frota (usado em "4. Multas — por gravidade" e
 * "6. Inventário — veículos da frota por categoria").
 *
 * Renderização em HTML/CSS puro com `print-color-adjust: exact` para máxima nitidez
 * tanto no mobile (`360px`) quanto na exportação A4 retrato em PDF.
 */

import type { ItemBarraHorizontalRelatorio } from "@/types/relatorio-gerencial";
import { formatarInteiro } from "./relatorio-utils";

interface BarrasHorizontaisRelatorioProps {
  titulo: string;
  itens: ItemBarraHorizontalRelatorio[];
}

export function BarrasHorizontaisRelatorio({ titulo, itens }: BarrasHorizontaisRelatorioProps) {
  const maximo = Math.max(1, ...itens.map((item) => item.valor));

  return (
    <div className="relatorio-evitar-quebra rounded-[8px] border border-[#E5E7EB] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <h3 className="mb-3 text-[12px] font-semibold text-[#0F172A]">{titulo}</h3>

      <ul className="flex flex-col gap-2">
        {itens.map((item) => {
          const larguraPercentual = item.valor > 0 ? Math.max(2, (item.valor / maximo) * 100) : 0;
          return (
            <li
              key={item.id}
              className="grid grid-cols-[78px_minmax(0,1fr)_28px] items-center gap-2.5 sm:grid-cols-[96px_minmax(0,1fr)_32px] sm:gap-3 print:grid-cols-[96px_minmax(0,1fr)_32px] print:gap-3"
            >
              <span className="truncate text-right text-[11px] font-medium text-[#334155]">
                {item.label}
              </span>

              <div
                className="h-[14px] w-full overflow-hidden rounded-[2px] bg-[#F1F5F9]"
                role="meter"
                aria-label={item.label}
                aria-valuenow={item.valor}
                aria-valuemin={0}
                aria-valuemax={maximo}
              >
                <div
                  className="h-full rounded-[2px] bg-[#1642A8]"
                  style={{ width: `${larguraPercentual}%` }}
                />
              </div>

              <span className="text-right text-[11px] font-semibold tabular-nums text-[#0F172A]">
                {formatarInteiro(item.valor)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
