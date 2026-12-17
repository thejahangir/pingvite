import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { CITIES } from '../data/cities';
import { FROM_LIST } from '../lib/navigation';
import {
  COMPANY_OPTIONS,
  explainPick,
  getBudgetOptions,
  planOuting,
  WHEN_OPTIONS,
  type OutingPlan,
} from '../lib/outing';
import { useSessionState } from '../lib/useSessionState';
import type { EventDTO } from '../types/pingvite';
import { BrushStroke, Underlined } from './BrushStroke';
import { PingButton } from './PingButton';

const ALL = 'All Cities';

interface ChoiceProps<T extends string> {
  label: string;
  value: T;
  options: Array<[T, string]>;
  onChange: (value: T) => void;
}

/** A choice inside the sentence: the words are visible, the real menu lies on top. */
function Choice<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  return (
    <span className="relative inline-block whitespace-nowrap rounded-lg font-extrabold text-black outline-offset-4 transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-black hover:text-[#c24700]">
      <span aria-hidden="true">
        {options.find(([id]) => id === value)?.[1]}
        <ChevronDown className="ml-1 inline h-5 w-5 text-[#fb6107]" strokeWidth={3} />
      </span>
      <BrushStroke className="-bottom-1 h-2" />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-base font-medium text-black opacity-0"
      >
        {options.map(([id, text]) => (
          <option key={id} value={id}>
            {text}
          </option>
        ))}
      </select>
    </span>
  );
}

interface PlanOutingProps {
  /** Upcoming events in the chosen city. */
  events: EventDTO[];
  /** Cities to offer: those with something on. */
  cities: string[];
  city: string;
  onCityChange: (city: string) => void;
}

/** One sentence in place of a set of filters. */
export const PlanOuting: React.FC<PlanOutingProps> = ({ events, cities, city, onCityChange }) => {
  const [plan, setPlan] = useSessionState<OutingPlan>('pingvite_plan_v1', {
    when: 'weekend',
    company: 'friends',
    budget: 'mid',
  });
  const { picks, onTime } = useMemo(() => planOuting(events, plan), [events, plan]);

  const currency =
    city === ALL ? null : (CITIES.find((c) => c.name === city)?.defaultCurrency ?? null);
  const cityOptions = [ALL, ...new Set([...cities, ...(city === ALL ? [] : [city])])].map(
    (name): [string, string] => [name, name === ALL ? 'any city' : name]
  );
  const whenText = WHEN_OPTIONS.find(([id]) => id === plan.when)![1];

  let summary: string;
  if (picks.length === 0) {
    summary = 'Nothing fits yet. Try a bigger budget, other dates or different company.';
  } else if (onTime === picks.length) {
    summary = `${onTime} ${onTime === 1 ? 'idea' : 'ideas'} for you`;
  } else if (onTime === 0) {
    summary = `Nothing fits ${whenText}, but ${picks.length === 1 ? 'this is' : 'these are'} coming up`;
  } else {
    summary = `${onTime} ${onTime === 1 ? 'fits' : 'fit'} ${whenText}, and ${picks.length - onTime} more coming up`;
  }

  return (
    <section aria-labelledby="plan-heading" className="bg-white py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h2
          id="plan-heading"
          className="text-2xl font-extrabold tracking-tight text-black sm:text-3xl"
        >
          Plan my <Underlined>outing</Underlined>
        </h2>
        <p className="mt-6 max-w-4xl text-xl font-medium leading-[2] text-black/65 sm:text-2xl sm:leading-[1.9]">
          I&apos;m in{' '}
          <Choice label="City" value={city} options={cityOptions} onChange={onCityChange} />, free{' '}
          <Choice
            label="When"
            value={plan.when}
            options={WHEN_OPTIONS}
            onChange={(when) => setPlan({ ...plan, when })}
          />
          , going with{' '}
          <Choice
            label="Going with"
            value={plan.company}
            options={COMPANY_OPTIONS}
            onChange={(company) => setPlan({ ...plan, company })}
          />
          , and want to spend up to{' '}
          <Choice
            label="Budget for each person"
            value={plan.budget}
            options={getBudgetOptions(currency)}
            onChange={(budget) => setPlan({ ...plan, budget })}
          />{' '}
          each.
        </p>

        <p className="mt-6 text-sm font-bold text-black" aria-live="polite">
          {summary}
        </p>
        {picks.length > 0 && (
          <ul className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
            {picks.map((event) => (
              <li
                key={event.id}
                className="group relative flex gap-4 rounded-[20px] border border-black/10 bg-white p-3 transition-colors hover:border-black/30"
              >
                <img
                  src={event.coverImage.replace(/([?&]w=)\d+/, '$1400')}
                  alt=""
                  loading="lazy"
                  className="h-28 w-28 shrink-0 rounded-xl object-cover"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-black group-hover:text-[#c24700]">
                    {/* The stretched link makes the whole card clickable. */}
                    <Link
                      to={`/events/${event.slug}`}
                      state={FROM_LIST}
                      className="after:absolute after:inset-0 after:rounded-[20px]"
                    >
                      {event.title}
                    </Link>
                  </h3>
                  <p className="mt-1 text-xs font-medium leading-relaxed text-black/70">
                    {explainPick(event)}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2 pt-2">
                    <span className="truncate text-xs font-bold text-[#5c8001]">
                      {event.isOnline ? 'Online' : event.city}
                    </span>
                    <PingButton event={event} className="relative z-10 shrink-0" />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
