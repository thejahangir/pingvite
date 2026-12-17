export interface RegionTime {
  zone: string;
  label: string;
  offset: string;
}

/** None of these countries observe daylight saving, so offsets are fixed. */
export const REGION_TIMES: Record<string, RegionTime> = {
  India: { zone: 'Asia/Kolkata', label: 'IST', offset: '+05:30' },
  UAE: { zone: 'Asia/Dubai', label: 'GST', offset: '+04:00' },
  'Saudi Arabia': { zone: 'Asia/Riyadh', label: 'AST', offset: '+03:00' },
  Qatar: { zone: 'Asia/Qatar', label: 'AST', offset: '+03:00' },
  Kuwait: { zone: 'Asia/Kuwait', label: 'AST', offset: '+03:00' },
  Bahrain: { zone: 'Asia/Bahrain', label: 'AST', offset: '+03:00' },
  Oman: { zone: 'Asia/Muscat', label: 'GST', offset: '+04:00' },
  Jordan: { zone: 'Asia/Amman', label: 'AST', offset: '+03:00' },
};

/** Reads a datetime-local value as wall-clock time in the given country. */
export function localTimeToIso(local: string, country: string): string {
  const date = new Date(`${local}${REGION_TIMES[country]?.offset ?? ''}`);
  return Number.isNaN(date.getTime()) ? local : date.toISOString();
}
