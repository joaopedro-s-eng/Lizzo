import type { Appearance } from "@lizzo/contracts/companies/config";
import { layouts } from "@lizzo/contracts/companies/layouts";

export const appearanceFor = (key: keyof typeof layouts): Appearance => ({
  menu: key === "ocean" ? "top" : key === "violet" ? "right" : "left",
  actions: key === "graphite" ? "start" : key === "ocean" ? "below" : "end",
  shape: key === "violet" ? "pill" : key === "graphite" ? "square" : "round",
  accent: layouts[key].color,
});
