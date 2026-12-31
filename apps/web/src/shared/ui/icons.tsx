"use client";

import {
  Vault,
  MessagesSquare,
  LayoutDashboard,
  ShoppingBag,
  Wallet,
  Package,
  Truck,
  CalendarDays,
  ChefHat,
  Users,
  UserRound,
  ContactRound,
  Building2,
  ChartNoAxesCombined,
  Sparkles,
  Layers3,
  SlidersHorizontal,
  ShieldCheck,
  ClipboardList,
  ClipboardCheck,
  HandCoins,
  CalendarClock,
  Box,
} from "lucide-react";
import { photoPath } from "../media/photo-path";

export const icons: Record<string, typeof Box> = {
  home: LayoutDashboard,
  sales: ShoppingBag,
  finance: Wallet,
  till: Vault,
  chat: MessagesSquare,
  profiles: UserRound,
  stock: Package,
  delivery: Truck,
  calendar: CalendarDays,
  kitchen: ChefHat,
  clients: Users,
  suppliers: Building2,
  staff: ContactRound,
  reports: ChartNoAxesCombined,
  ai: Sparkles,
  admin: Layers3,
  review: ClipboardCheck,
  settings: SlidersHorizontal,
  access: ShieldCheck,
  moves: ClipboardList,
  commission: HandCoins,
  expiry: CalendarClock,
};

export function SymbolIcon({ k }: { k: string }) {
  const Icon = icons[k] || Box;
  return <Icon />;
}

export function Mark() {
  return (
    <span className="mark" aria-hidden="true">
      <svg viewBox="0 0 32 32" width="32" height="32">
        <path
          fill="var(--lizzo-green,#004625)"
          d="M1 20V8a7 7 0 0114 0v12h11a5 5 0 015 5v1a5 5 0 01-5 5H15V20Z"
        />
        <path fill="#00b958" d="M1 20h14v11H8a7 7 0 01-7-7z" />
        <path
          fill="#26de74"
          d="M20 6a5 5 0 015-5h4a2 2 0 012 2v4a5 5 0 01-5 5h-4a2 2 0 01-2-2z"
        />
      </svg>
    </span>
  );
}

export function OrgLogo({ image, id }: { image: string; id: string }) {
  return image ? (
    <img className="org-image" src={photoPath(id, image)} alt="" />
  ) : (
    <Mark />
  );
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");
}
