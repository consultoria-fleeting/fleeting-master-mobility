/**
 * LogoFleeting — Marca oficial "Fleeting Mobilidade" exibida no cabeçalho
 * do Relatório Gerencial da Frota.
 *
 * Usa import estático de `public/fleeting.png` (compatível com o `assetPrefix`
 * do Multi-Zone) e `unoptimized` + `preload` para renderização nítida na tela
 * e na exportação em PDF.
 */

import Image from "next/image";
import logoFleeting from "../../../../public/fleeting.png";
import { cn } from "@/lib/utils";

interface LogoFleetingProps {
  className?: string;
}

export function LogoFleeting({ className }: LogoFleetingProps) {
  return (
    <Image
      src={logoFleeting}
      alt="Fleeting Mobilidade"
      unoptimized
      preload
      className={cn(
        "h-7 w-auto max-w-[140px] shrink-0 object-contain sm:h-8 print:h-7",
        className
      )}
    />
  );
}
