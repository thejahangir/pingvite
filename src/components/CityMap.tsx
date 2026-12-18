import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, LocateFixed, Map as MapIcon } from 'lucide-react';
import type { EventDTO } from '../types/pingvite';
import { CITY_COORDS, ISLANDS, MAP_FRAME, SEA, SEA_LABELS, type LonLat } from '../data/mapShapes';
import { matchesDateFilter } from '../lib/dateFilter';
import { describeEvent, formatEventDate, getAvailability } from '../lib/format';
import { FROM_LIST } from '../lib/navigation';
import { useSessionState } from '../lib/useSessionState';
import { Underlined } from './BrushStroke';
import { CityLandmark, hasLandmark } from './CityLandmark';

export type MapWindow = 'tonight' | 'weekend' | 'soon';
type Region = 'india' | 'gulf';

const WINDOWS: Array<{ id: MapWindow; label: string; heading: string; phrase: string }> = [
  { id: 'tonight', label: 'Tonight', heading: 'tonight', phrase: 'tonight' },
  { id: 'weekend', label: 'This weekend', heading: 'this weekend', phrase: 'this weekend' },
  { id: 'soon', label: 'Next 30 days', heading: 'soon', phrase: 'in the next 30 days' },
];
const REGIONS: Array<{ id: Region; label: string }> = [
  { id: 'india', label: 'India' },
  { id: 'gulf', label: 'Middle East' },
];

/** Squashes longitude so shapes look right around the tropics. */
const X_SCALE = Math.cos((22 * Math.PI) / 180);
const project = ([lon, lat]: LonLat) => [lon * X_SCALE, -lat] as const;
const toPath = (points: LonLat[]) =>
  points
    .map((p, i) => {
      const [x, y] = project(p);
      return `${i ? 'L' : 'M'}${x.toFixed(3)} ${y.toFixed(3)}`;
    })
    .join('') + 'Z';
const SEA_PATH = toPath(SEA);
const ISLAND_PATHS = ISLANDS.map(toPath);
const FRAME = {
  x: MAP_FRAME.west * X_SCALE,
  y: -MAP_FRAME.north,
  w: (MAP_FRAME.east - MAP_FRAME.west) * X_SCALE,
  h: MAP_FRAME.north - MAP_FRAME.south,
};

const regionOf = (city: string): Region => ((CITY_COORDS[city]?.[0] ?? 70) < 63 ? 'gulf' : 'india');

function inWindow(event: EventDTO, window: MapWindow, now: Date, online = false): boolean {
  if (online ? !event.isOnline : event.isOnline || !CITY_COORDS[event.city]) return false;
  if (new Date(event.endTime) < now || getAvailability(event) === 'sold-out') return false;
  if (window === 'tonight') return matchesDateFilter(event, 'today', now);
  if (window === 'weekend') return matchesDateFilter(event, 'weekend', now);
  return new Date(event.startTime).getTime() - now.getTime() < 30 * 86_400_000;
}

/** Straight-line distance in kilometres. */
function distanceKm([lon1, lat1]: LonLat, [lon2, lat2]: LonLat): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Screen space kept clear around the cities: the region switch and pins sit above, labels below. */
const ROOM = { top: 132, bottom: 44, side: 64 };

/** The part of the map that shows these cities with room for their pins. */
function fitBox(cities: string[], region: Region, size: { w: number; h: number }): Box {
  const points = (
    cities.length > 0 ? cities : Object.keys(CITY_COORDS).filter((c) => regionOf(c) === region)
  ).map((c) => CITY_COORDS[c]);
  const xs = points.map((p) => project(p)[0]);
  const ys = points.map((p) => project(p)[1]);
  // A single city still shows its surroundings.
  const spanX = Math.max(Math.max(...xs) - Math.min(...xs), 10 * X_SCALE);
  const spanY = Math.max(Math.max(...ys) - Math.min(...ys), 7);
  const centreX = (Math.max(...xs) + Math.min(...xs)) / 2;
  const centreY = (Math.max(...ys) + Math.min(...ys)) / 2;

  const innerW = Math.max(40, size.w - 2 * ROOM.side);
  const innerH = Math.max(40, size.h - ROOM.top - ROOM.bottom);
  const scale = Math.min(innerW / spanX, innerH / spanY); // Pixels per map unit.
  const box = {
    x: centreX - (ROOM.side + innerW / 2) / scale,
    y: centreY - (ROOM.top + innerH / 2) / scale,
    w: size.w / scale,
    h: size.h / scale,
  };
  // Keep inside the drawn area where it can.
  box.x = Math.min(Math.max(box.x, FRAME.x), FRAME.x + FRAME.w - box.w);
  box.y = Math.min(Math.max(box.y, FRAME.y), FRAME.y + FRAME.h - box.h);
  return box;
}

/** Glides from one view to the next, unless the visitor prefers less motion. */
function useGlide(target: Box): Box {
  const [box, setBox] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (from.x === target.x && from.y === target.y && from.w === target.w && from.h === target.h)
    ) {
      current.current = target;
      setBox(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const step = (time: number) => {
      const t = Math.min(1, (time - start) / 550);
      const e = 1 - (1 - t) ** 3;
      const next = {
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e,
        w: from.w + (target.w - from.w) * e,
        h: from.h + (target.h - from.h) * e,
      };
      current.current = next;
      setBox(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target.x, target.y, target.w, target.h]); // eslint-disable-line react-hooks/exhaustive-deps
  return box;
}

interface Pin {
  /** The city named on the pin; nearby cities with events join it. */
  city: string;
  cities: string[];
  events: EventDTO[];
  at: LonLat;
}

interface CityMapProps {
  events: EventDTO[];
  /** The city chosen in the top bar. */
  selectedCity: string;
  /** Shows the full list for a city and time. */
  onShowCity: (city: string, window: MapWindow) => void;
  className?: string;
}

/** An illustrated map of where things are on, city by city. */
export const CityMap: React.FC<CityMapProps> = ({
  events,
  selectedCity,
  onShowCity,
  className = 'bg-white pb-14 pt-2',
}) => {
  const [saved, setSaved] = useSessionState<{
    window?: MapWindow;
    region?: Region;
    city?: string;
  }>('pingvite_map_v1', {});
  const [you, setYou] = useState<{ at: LonLat; city: string; km: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState('');
  const frameRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 500 });

  useLayoutEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const now = useMemo(() => new Date(), [events]); // eslint-disable-line react-hooks/exhaustive-deps
  const byWindow = useMemo(() => {
    const result = {} as Record<MapWindow, EventDTO[]>;
    for (const { id } of WINDOWS) result[id] = events.filter((e) => inWindow(e, id, now));
    return result;
  }, [events, now]);

  // Start with the nearest time that has something on.
  const windowId: MapWindow =
    saved.window ?? WINDOWS.find((w) => byWindow[w.id].length > 0)?.id ?? 'soon';
  const shown = byWindow[windowId];
  const windowInfo = WINDOWS.find((w) => w.id === windowId)!;

  const regionCounts = useMemo(() => {
    const counts: Record<Region, number> = { india: 0, gulf: 0 };
    for (const e of shown) counts[regionOf(e.city)] += 1;
    return counts;
  }, [shown]);
  const region: Region =
    saved.region ??
    (CITY_COORDS[selectedCity]
      ? regionOf(selectedCity)
      : regionCounts.gulf > regionCounts.india
        ? 'gulf'
        : 'india');

  const regionEvents = shown.filter((e) => regionOf(e.city) === region);
  const regionCities = [...new Set(regionEvents.map((e) => e.city))];
  const target = useMemo(
    () => fitBox(regionCities, region, size),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [regionCities.join(), region, size.w, size.h]
  );
  const box = useGlide(target);
  const toScreen = (at: LonLat) => {
    const [x, y] = project(at);
    return { left: ((x - box.x) / box.w) * size.w, top: ((y - box.y) / box.h) * size.h };
  };
  const pxPerDegree = size.w / (target.w / X_SCALE);

  // Cities too close to tell apart share one pin, named after the busiest.
  const pins = useMemo(() => {
    const list: Pin[] = [];
    const sorted = regionCities
      .map((city) => ({ city, events: regionEvents.filter((e) => e.city === city) }))
      .sort((a, b) => b.events.length - a.events.length);
    for (const { city, events: cityEvents } of sorted) {
      const at = CITY_COORDS[city];
      const near = list.find(
        (p) => Math.hypot(p.at[0] - at[0], p.at[1] - at[1]) * pxPerDegree < 24
      );
      if (near) {
        near.cities.push(city);
        near.events.push(...cityEvents);
      } else list.push({ city, cities: [city], events: [...cityEvents], at });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regionEvents.map((e) => e.id).join(), pxPerDegree]);

  // A pin points down from above its city, unless that would cover a pin to the north.
  const placement = useMemo(() => {
    const result: Record<string, 'up' | 'down'> = {};
    const placed: Array<{ left: number; right: number; top: number; bottom: number }> = [];
    const target2 = (at: LonLat) => {
      const [x, y] = project(at);
      return {
        left: ((x - target.x) / target.w) * size.w,
        top: ((y - target.y) / target.h) * size.h,
      };
    };
    for (const pin of [...pins].sort((a, b) => b.at[1] - a.at[1])) {
      const p = target2(pin.at);
      const up = { left: p.left - 55, right: p.left + 55, top: p.top - 72, bottom: p.top };
      const hits = placed.some(
        (q) => up.left < q.right && up.right > q.left && up.top < q.bottom && up.bottom > q.top
      );
      result[pin.city] = hits ? 'down' : 'up';
      placed.push(hits ? { ...up, top: p.top, bottom: p.top + 40 } : up);
    }
    return result;
  }, [pins, target, size.w, size.h]);

  const chosen =
    pins.find((p) => p.cities.includes(saved.city ?? '')) ??
    pins.find((p) => p.cities.includes(selectedCity)) ??
    pins[0];

  const pick = (next: Partial<typeof saved>) => setSaved((prev) => ({ ...prev, ...next }));

  const locate = () => {
    if (!navigator.geolocation) {
      setLocateError('Your browser cannot share a location. Pick a city on the map.');
      return;
    }
    setLocating(true);
    setLocateError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const at: LonLat = [coords.longitude, coords.latitude];
        // The nearest city with something on, in any of the time ranges.
        const pool = shown.length > 0 ? shown : byWindow.soon;
        let best: { city: string; km: number } | null = null;
        for (const city of new Set(pool.map((e) => e.city))) {
          const km = distanceKm(at, CITY_COORDS[city]);
          if (!best || km < best.km) best = { city, km };
        }
        if (!best) {
          setLocateError('Nothing is on near you yet.');
          return;
        }
        setYou({ at, ...best });
        pick({
          region: regionOf(best.city),
          city: best.city,
          window: shown.length > 0 ? windowId : 'soon',
        });
      },
      () => {
        setLocating(false);
        setLocateError('Location is off. Pick a city on the map instead.');
      },
      { maximumAge: 600_000, timeout: 10_000 }
    );
  };

  const inView = (at: LonLat) => {
    const { left, top } = toScreen(at);
    return left > -40 && left < size.w + 40 && top > -40 && top < size.h + 40;
  };
  const onlineCount = events.filter((e) => inWindow(e, windowId, now, true)).length;

  const chosenName =
    chosen && chosen.cities.length > 1
      ? chosen.cities.length === 2
        ? `${chosen.cities[0]} & ${chosen.cities[1]}`
        : `${chosen.city} & ${chosen.cities.length - 1} more`
      : chosen?.city;
  const chosenEvents = chosen
    ? [...chosen.events].sort((a, b) => a.startTime.localeCompare(b.startTime))
    : [];

  return (
    <section aria-labelledby="map-heading" className={className}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-limewash px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-olive-deep">
              <MapIcon className="h-3 w-3" aria-hidden="true" />
              City map
            </span>
            <h2
              id="map-heading"
              className="mt-2 text-2xl font-extrabold tracking-tight text-black sm:text-3xl"
            >
              What&apos;s on <Underlined>{windowInfo.heading}</Underlined>
            </h2>
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <button
              type="button"
              onClick={locate}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 py-2 text-xs font-bold text-black transition hover:border-[#fb6107] hover:text-rust disabled:opacity-60"
            >
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
              {locating ? 'Finding you…' : 'Near me'}
            </button>
            <p className="min-h-4 text-xs font-medium text-black/60" aria-live="polite">
              {locateError ||
                (you &&
                  `${you.city} is closest${you.km >= 15 ? `, about ${Math.round(you.km / 10) * 10} km away` : ''}`)}
            </p>
          </div>
        </div>

        <div className="-mx-4 mt-5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <div role="group" aria-label="When" className="flex gap-2">
            {WINDOWS.map((w) => {
              const active = w.id === windowId;
              return (
                <button
                  key={w.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => pick({ window: w.id })}
                  className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition ${
                    active
                      ? 'bg-black text-white'
                      : 'border border-black/12 bg-white text-black hover:border-black/40'
                  }`}
                >
                  {w.label}
                  <span className={active ? 'ml-1.5 text-white/70' : 'ml-1.5 text-black/45'}>
                    {byWindow[w.id].length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* The map */}
          <div className="lg:col-span-8">
            <div
              ref={frameRef}
              className="relative aspect-square overflow-hidden rounded-[24px] border border-black/10 bg-paper sm:aspect-[16/10]"
            >
              <svg
                viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
                preserveAspectRatio="xMidYMid slice"
                className="absolute inset-0 h-full w-full text-black"
                aria-hidden="true"
              >
                <defs>
                  <clipPath id="map-sea">
                    <path d={SEA_PATH} />
                  </clipPath>
                  <pattern id="map-paper" width="0.6" height="0.6" patternUnits="userSpaceOnUse">
                    <circle cx="0.3" cy="0.3" r="0.045" fill="currentColor" fillOpacity="0.07" />
                  </pattern>
                </defs>
                <rect
                  {...{ x: FRAME.x, y: FRAME.y, width: FRAME.w, height: FRAME.h }}
                  fill="url(#map-paper)"
                />
                {/* Lines of latitude and longitude every 5 degrees */}
                <g stroke="currentColor" strokeOpacity="0.07" strokeDasharray="3 5">
                  {Array.from({ length: 14 }, (_, i) => 35 + i * 5).map((lon) => (
                    <line
                      key={`lon${lon}`}
                      x1={lon * X_SCALE}
                      x2={lon * X_SCALE}
                      y1={FRAME.y}
                      y2={FRAME.y + FRAME.h}
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  {[10, 15, 20, 25, 30].map((lat) => (
                    <line
                      key={`lat${lat}`}
                      x1={FRAME.x}
                      x2={FRAME.x + FRAME.w}
                      y1={-lat}
                      y2={-lat}
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                </g>
                <path d={SEA_PATH} style={{ fill: 'var(--map-sea)' }} />
                {/* Ripples along the shore, drawn only on the water */}
                <g clipPath="url(#map-sea)" fill="none">
                  <path
                    d={SEA_PATH}
                    style={{ stroke: 'var(--map-ripple)' }}
                    strokeWidth="26"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={SEA_PATH}
                    style={{ stroke: 'var(--map-ripple-dots)' }}
                    strokeWidth="10"
                    strokeDasharray="1 6"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
                <path
                  d={SEA_PATH}
                  fill="none"
                  style={{ stroke: 'var(--map-coast)' }}
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
                {ISLAND_PATHS.map((d) => (
                  <path
                    key={d}
                    d={d}
                    style={{ fill: 'rgb(var(--c-paper))', stroke: 'var(--map-coast)' }}
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                {/* Every city we cover, as a small dot */}
                {Object.entries(CITY_COORDS).map(([city, at]) => {
                  const [x, y] = project(at);
                  return (
                    <circle
                      key={city}
                      cx={x}
                      cy={y}
                      r={box.w / 260}
                      fill="currentColor"
                      fillOpacity="0.25"
                    />
                  );
                })}
              </svg>

              {SEA_LABELS.filter((l) => inView(l.at)).map((l) => {
                const { left, top } = toScreen(l.at);
                return (
                  <span
                    key={l.name}
                    aria-hidden="true"
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[10px] font-semibold uppercase italic tracking-[0.25em] text-sea-ink sm:text-[11px]"
                    style={{ left, top }}
                  >
                    {l.name}
                  </span>
                );
              })}

              {you && inView(you.at) && (
                <span
                  className="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                  style={toScreen(you.at)}
                  aria-hidden="true"
                >
                  <span className="absolute h-8 w-8 animate-ping rounded-full bg-[#7cb518]/40 motion-reduce:animate-none" />
                  <span className="h-3.5 w-3.5 rounded-full border-2 border-white bg-olive shadow" />
                </span>
              )}

              {pins.map((pin) => {
                const active = pin === chosen;
                const down = placement[pin.city] === 'down';
                const { left, top } = toScreen(pin.at);
                const count = pin.events.length;
                const names = pin.cities.length > 1 ? `${pin.city} and nearby` : pin.city;
                return (
                  <button
                    key={pin.city}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${names}: ${count} ${count === 1 ? 'event' : 'events'} ${windowInfo.phrase}`}
                    onClick={() => pick({ city: pin.city })}
                    className={`group absolute flex -translate-x-1/2 items-center ${
                      down ? 'flex-col-reverse' : '-translate-y-full flex-col'
                    } ${active ? 'z-20' : 'z-10 hover:z-30'}`}
                    style={{ left, top }}
                  >
                    {!down && hasLandmark(pin.city) && (
                      <CityLandmark
                        city={pin.city}
                        className={`h-7 w-9 transition-transform duration-200 group-hover:-translate-y-0.5 ${
                          active ? 'text-black' : 'text-black/70'
                        }`}
                      />
                    )}
                    <span
                      className={`flex items-center gap-1.5 whitespace-nowrap rounded-full py-1 pl-1 pr-2.5 text-xs font-extrabold shadow-md ring-1 transition ${
                        active
                          ? 'bg-black text-white ring-2 ring-[#7cb518]'
                          : 'bg-white text-black ring-black/10 group-hover:ring-black/30'
                      }`}
                    >
                      <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[#fb6107] px-1.5 text-[11px] text-snow">
                        {count}
                      </span>
                      {pin.city}
                      {pin.cities.length > 1 && (
                        <span className={active ? 'text-white/60' : 'text-black/45'}>
                          +{pin.cities.length - 1}
                        </span>
                      )}
                    </span>
                    <span
                      className={`h-2 w-0.5 ${active ? 'bg-black' : 'bg-black/40'}`}
                      aria-hidden="true"
                    />
                    <span
                      className={`-m-1 h-2 w-2 rounded-full border-2 border-white ${
                        active ? 'bg-black' : 'bg-[#fb6107]'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}

              {/* Region switch */}
              <div
                role="group"
                aria-label="Region"
                className="absolute left-3 top-3 flex rounded-full bg-white/95 p-1 shadow-md ring-1 ring-black/10"
              >
                {REGIONS.map((r) => {
                  const active = r.id === region;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => pick({ region: r.id, city: undefined })}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                        active ? 'bg-black text-white' : 'text-black/70 hover:text-black'
                      }`}
                    >
                      {r.label}
                      <span className={`ml-1 ${active ? 'text-white/65' : 'text-black/40'}`}>
                        {regionCounts[r.id]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {pins.length === 0 && (
                <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/95 p-4 text-sm shadow-md ring-1 ring-black/10">
                  <span className="font-extrabold">
                    Nothing on {windowInfo.phrase} in{' '}
                    {region === 'india' ? 'India' : 'the Middle East'} yet.
                  </span>{' '}
                  {windowId !== 'soon' && (
                    <button
                      type="button"
                      onClick={() => pick({ window: 'soon' })}
                      className="font-bold text-rust underline underline-offset-2"
                    >
                      See the next 30 days
                    </button>
                  )}
                </div>
              )}
            </div>
            {onlineCount > 0 && (
              <p className="mt-2.5 text-xs font-medium text-black/55">
                Plus {onlineCount} online {onlineCount === 1 ? 'event' : 'events'} you can join from
                anywhere.
              </p>
            )}
          </div>

          {/* The chosen city */}
          <div className="lg:col-span-4">
            {chosen ? (
              <div
                className="flex h-full flex-col rounded-[24px] border border-black/10 bg-cream p-5"
                aria-live="polite"
              >
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <h3 className="text-xl font-extrabold tracking-tight text-black">
                      {chosenName}
                    </h3>
                    <p className="mt-0.5 text-xs font-bold text-olive">
                      {chosenEvents.length} {chosenEvents.length === 1 ? 'event' : 'events'}{' '}
                      {windowInfo.phrase}
                    </p>
                  </div>
                  {hasLandmark(chosen.city) && (
                    <CityLandmark city={chosen.city} className="h-12 w-auto text-black" />
                  )}
                </div>
                <ul className="mt-4 flex flex-col gap-2.5">
                  {chosenEvents.slice(0, 3).map((event) => {
                    const date = formatEventDate(event.startTime, event.country);
                    const { price } = describeEvent(event);
                    return (
                      <li key={event.id}>
                        <Link
                          to={`/events/${event.slug}`}
                          state={FROM_LIST}
                          className="group flex gap-3 rounded-2xl bg-white p-2.5 ring-1 ring-black/5 transition hover:ring-black/20"
                        >
                          <img
                            src={event.coverImage}
                            alt=""
                            loading="lazy"
                            className="h-16 w-16 shrink-0 rounded-xl object-cover"
                          />
                          <span className="flex min-w-0 flex-col justify-center">
                            <span className="line-clamp-2 text-sm font-extrabold leading-snug text-black group-hover:text-rust">
                              {event.title}
                            </span>
                            <span className="mt-0.5 truncate text-xs text-black/60">
                              {date.weekdayShort} {date.dayNum} {date.monthShort} · {date.timeStr} ·{' '}
                              {price}
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                <button
                  type="button"
                  onClick={() => onShowCity(chosen.city, windowId)}
                  className="mt-4 inline-flex items-center justify-center gap-1.5 self-start py-1 text-sm font-bold text-rust hover:underline lg:mt-auto lg:pt-4"
                >
                  {chosenEvents.length > 3
                    ? `See all ${chosen.events.filter((e) => e.city === chosen.city).length} in ${chosen.city}`
                    : `More in ${chosen.city}`}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="flex h-full items-center rounded-[24px] border border-dashed border-black/15 p-5 text-sm text-black/60">
                {regionCounts[region === 'india' ? 'gulf' : 'india'] > 0
                  ? `Nothing here ${windowInfo.phrase}. Try ${region === 'india' ? 'the Middle East' : 'India'}, or another time.`
                  : 'Pick another time to see more.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
