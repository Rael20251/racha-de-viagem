import {
  Beer,
  BedDouble,
  Bus,
  Car,
  Coffee,
  Fuel,
  House,
  IceCreamCone,
  Pill,
  Plane,
  Receipt,
  ShoppingBasket,
  ShoppingBag,
  Ticket,
  Utensils,
  Waves,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Ícone do gasto adivinhado pela descrição (sem precisar escolher categoria).
const RULES: [RegExp, LucideIcon, string][] = [
  [/gasolina|combust|posto|ped[aá]gio|etanol|diesel|recarga/, Fuel, "#FDF0D3"],
  [/uber|99|t[aá]xi|carro|aluguel de carro|estaciona/, Car, "#E5ECF8"],
  [/[oô]nibus|metr[oô]|trem|passagem de [oô]nibus|barco|lancha/, Bus, "#E5ECF8"],
  [/a[eé]reo|avi[aã]o|voo|passagem/, Plane, "#E3F2F7"],
  [/casa|airbnb|aluguel|hotel|pousada|hostel|di[aá]ria/, House, "#DCEBE2"],
  [/cama|quarto/, BedDouble, "#DCEBE2"],
  [/mercado|supermercado|feira|a[cç]ougue|padaria|carne/, ShoppingBasket, "#FBE4DA"],
  [/cerveja|bebida|bar\b|chopp|drink|vinho|caipirinha|gelo/, Beer, "#FDF0D3"],
  [/caf[eé]|lanche/, Coffee, "#F3E6F5"],
  [/sorvete|a[cç]a[ií]|doce/, IceCreamCone, "#FBE4E8"],
  [/almo[cç]o|jantar|restaurante|pizza|comida|churrasco|rod[ií]zio|ifood|petisco/, Utensils, "#FBE4DA"],
  [/praia|barraca|cadeira|guarda-sol|passeio|trilha|mergulho/, Waves, "#E3F2F7"],
  [/ingresso|show|festa|balada|museu|parque/, Ticket, "#ECEAF9"],
  [/farm[aá]cia|rem[eé]dio/, Pill, "#FBE4E8"],
  [/loja|presente|roupa|souvenir|lembrancinha/, ShoppingBag, "#ECEAF9"],
];

export function expenseIcon(description: string): { Icon: LucideIcon; bg: string } {
  const d = description.toLocaleLowerCase("pt-BR");
  for (const [re, Icon, bg] of RULES) if (re.test(d)) return { Icon, bg };
  return { Icon: Receipt, bg: "#EFE7D8" };
}

export function ExpenseIcon({ description, className }: { description: string; className?: string }) {
  const { Icon, bg } = expenseIcon(description);
  return (
    <span
      aria-hidden
      className={cn("inline-flex size-11 shrink-0 items-center justify-center rounded-2xl text-ink", className)}
      style={{ background: bg }}
    >
      <Icon className="size-5" />
    </span>
  );
}
