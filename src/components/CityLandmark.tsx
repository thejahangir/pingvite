import React from 'react';

/** Flat silhouettes on a 72 × 56 canvas. Cut-outs rely on the evenodd rule. */
const LANDMARKS: Record<string, string[]> = {
  // Gateway of India
  Mumbai: [
    'M16 25h40v27H16zM30 52h12V40a6 6 0 0 0-12 0zM20 52h5V42a2.5 2.5 0 0 0-5 0zM47 52h5V42a2.5 2.5 0 0 0-5 0z',
    'M14 22h44v3H14z',
    'M15 13h4v9h-4zM26 13h4v9h-4zM42 13h4v9h-4zM53 13h4v9h-4z',
    'M14.500 13a2.500 3 0 0 1 5 0zM25.500 13a2.500 3 0 0 1 5 0zM41.500 13a2.500 3 0 0 1 5 0zM52.500 13a2.500 3 0 0 1 5 0z',
    'M31 22a5 5 0 0 1 10 0z',
  ],
  // India Gate
  Delhi: [
    'M20 20h32v32H20zM30 52h12V34a6 6 0 0 0-12 0zM23 52h3.500V42H23zM45.500 52H49V42h-3.500z',
    'M18 16h36v4H18z',
    'M24 11h24v5H24z',
    'M30 7h12v4H30z',
  ],
  // Vidhana Soudha
  Bengaluru: [
    'M6 36h60v16H6zM11 41v11h3V41zM17 41v11h3V41zM23 41v11h3V41zM46 41v11h3V41zM52 41v11h3V41zM58 41v11h3V41zM32 52h8V43a4 4 0 0 0-8 0z',
    'M4 33h64v3H4z',
    'M24 25h24v8H24z',
    'M27 25a9 9 0 0 1 18 0z',
    'M35.300 10h1.400v7h-1.400z',
    'M8 33a4 4 0 0 1 8 0zM56 33a4 4 0 0 1 8 0z',
  ],
  // Charminar
  Hyderabad: [
    'M21 27h30v25H21zM29 52h14V41a7 7 0 0 0-14 0z',
    'M19 24h34v3H19z',
    'M24 19h24v5H24z',
    'M16 14h5v38h-5zM51 14h5v38h-5z',
    'M14.500 21h8v2.500h-8zM49.500 21h8v2.500h-8zM14.500 33h8v2.500h-8zM49.500 33h8v2.500h-8z',
    'M15.500 14c0-3 2-4 3-8 1 4 3 5 3 8zM50.500 14c0-3 2-4 3-8 1 4 3 5 3 8z',
  ],
  // Burj Khalifa and Burj Al Arab
  Dubai: [
    'M33.600 2h1l.8 14H37v8h2v8h2.500v9H44v11H24V41h2.500v-9H29v-8h2v-8h1.800z',
    'M52 52V24c9 5 12 15 12 28z',
    'M8 37h6v15H8zM16 30h5v22h-5z',
  ],
  // Sheikh Zayed Grand Mosque
  'Abu Dhabi': [
    'M13 39h46v13H13zM17 52h5v-6a2.500 2.500 0 0 0-5 0zM25 52h5v-6a2.500 2.500 0 0 0-5 0zM33 52h6v-7a3 3 0 0 0-6 0zM42 52h5v-6a2.500 2.500 0 0 0-5 0zM50 52h5v-6a2.500 2.500 0 0 0-5 0z',
    'M27 39c-4-10 5-13 9-20 4 7 13 10 9 20z',
    'M16 39c-2.500-6 2-8 4.500-12 2.500 4 7 6 4.500 12zM47 39c-2.500-6 2-8 4.500-12 2.500 4 7 6 4.500 12z',
    'M6 18h4v34H6zM62 18h4v34h-4z',
    'M5.500 18 8 9l2.500 9zM61.500 18 64 9l2.500 9z',
  ],
  // Kingdom Centre and Al Faisaliah
  Riyadh: [
    'M25 52c0-18-1-32-3-47h4c1 9 4 18 10 18s9-9 10-18h4c-2 15-3 29-3 47z',
    'M25 5h22v3H25z',
    'M60 16l6 36H54z',
    'M6 36h6v16H6zM14 29h5v23h-5z',
  ],
  // West Bay skyline
  Doha: [
    'M28 52V24c0-9 6-11 7-19 1 8 7 10 7 19v28z',
    'M47 19h14c-3.500 9-3.500 22 1 33H46c4.500-11 4.500-24 1-33z',
    'M14 26l9-6v32h-9z',
    'M5 38h6v14H5z',
  ],
};

/** True when the city has its own drawing. */
export const hasLandmark = (city: string) => city in LANDMARKS;

export const CityLandmark: React.FC<{ city: string; className?: string }> = ({
  city,
  className = '',
}) => (
  <svg viewBox="0 0 72 56" className={className} aria-hidden="true">
    <circle cx="50" cy="18" r="12" fill="#f3de2c" />
    <g fill="currentColor" fillRule="evenodd">
      {LANDMARKS[city]?.map((d) => (
        <path key={d} d={d} />
      ))}
      <path d="M2 52h68v2H2z" />
    </g>
  </svg>
);
