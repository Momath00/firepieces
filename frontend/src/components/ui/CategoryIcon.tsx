import {
  Cable, CircleDot, Cylinder, Droplets, Fan, Filter, Flame, Package, Thermometer, Wrench,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  cable: Cable,
  "circle-dot": CircleDot,
  cylinder: Cylinder,
  droplets: Droplets,
  fan: Fan,
  filter: Filter,
  flame: Flame,
  thermometer: Thermometer,
  wrench: Wrench,
};

export const ICON_NAMES = Object.keys(ICONS);

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Package;
  return <Icon className={className} />;
}
