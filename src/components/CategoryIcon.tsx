import {
  AirVent,
  Bike,
  Bug,
  Camera,
  Car,
  CarFront,
  ChefHat,
  Clapperboard,
  Code,
  Fuel,
  Hammer,
  PaintRoller,
  PartyPopper,
  PenTool,
  Scissors,
  Shirt,
  Sparkles,
  SprayCan,
  Truck,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';

import { colors } from '@/theme/tokens';

// Icon set matches the "Icon / …" symbols in the Figma foundations (Lucide).
const ICONS: Record<string, LucideIcon> = {
  hammer: Hammer,
  fuel: Fuel,
  wrench: Wrench,
  zap: Zap,
  'air-vent': AirVent,
  'paint-roller': PaintRoller,
  car: Car,
  'car-front': CarFront,
  truck: Truck,
  bike: Bike,
  'pen-tool': PenTool,
  camera: Camera,
  code: Code,
  clapperboard: Clapperboard,
  'spray-can': SprayCan,
  'chef-hat': ChefHat,
  shirt: Shirt,
  bug: Bug,
  scissors: Scissors,
  sparkles: Sparkles,
  'party-popper': PartyPopper,
};

export function CategoryIcon({ name, size = 19, color = colors.green }: { name: string; size?: number; color?: string }) {
  const Icon = ICONS[name] ?? Wrench;
  return <Icon size={size} color={color} strokeWidth={2} />;
}
