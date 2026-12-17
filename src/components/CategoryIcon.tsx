import React from 'react';
import {
  Briefcase,
  Compass,
  Globe,
  GraduationCap,
  HeartPulse,
  Music,
  Sparkles,
  Users,
  Utensils,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Music,
  Briefcase,
  Utensils,
  Users,
  HeartPulse,
  Compass,
  GraduationCap,
  Globe,
};

interface CategoryIconProps {
  name: string;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ name, className = 'h-4 w-4' }) => {
  const IconComponent = ICON_MAP[name] || Sparkles;
  return <IconComponent className={className} />;
};
