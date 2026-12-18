import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  CATEGORIES,
  CITIES,
  INVITATION_TEMPLATES,
  ORGANIZERS,
  SEED_EVENTS,
  SEED_INVITATIONS,
} from '../data/seedData';
import type {
  BookingDTO,
  CategoryDTO,
  CityOption,
  CurrencyCode,
  EventDTO,
  InvitationDTO,
  UserRole,
} from '../types/pingvite';
import { trackFeature } from '../lib/track';

/** Which reminders and updates the person wants. */
export interface NotifyPrefs {
  reminders: boolean;
  whatsapp: boolean;
  cityDigest: boolean;
  rsvpAlerts: boolean;
}

export const DEFAULT_NOTIFY: NotifyPrefs = {
  reminders: true,
  whatsapp: false,
  cityDigest: true,
  rsvpAlerts: true,
};

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  /** A small photo the person picked, kept as a data URL. */
  avatarUrl?: string | null;
  /** Dialling code, such as "+91", kept apart from the number. */
  phoneCode?: string;
  phone?: string;
  homeCity?: string | null;
  /** Category slugs the person likes; used for suggestions. */
  interests?: string[];
  notify?: NotifyPrefs;
  /** When the account was created, for "Member since". */
  joinedAt?: string;
}

/** The account as the server knows it. */
export interface Account {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
  createdAt: string;
}

export type AuthStatus = 'loading' | 'signed-in' | 'signed-out';

/** Profile details kept on this device, per account. */
type ProfileExtras = Pick<
  UserProfile,
  'avatarUrl' | 'phoneCode' | 'phone' | 'homeCity' | 'interests' | 'notify'
>;

/** An error from sign-in or registration, with the field it is about. */
export class AuthError extends Error {
  constructor(
    message: string,
    readonly field?: 'name' | 'email' | 'password'
  ) {
    super(message);
  }
}

interface CreateBookingInput {
  eventId: string;
  attendeeName: string;
  attendeeEmail: string;
  items: Array<{ tierId: string; quantity: number }>;
}

interface CreateEventInput {
  title: string;
  categorySlug: string;
  description: string;
  highlights: string[];
  city: string;
  country: string;
  venue: string;
  isOnline: boolean;
  onlineUrl?: string;
  startTime: string;
  endTime: string;
  coverImage: string;
  ticketTiers: Array<{
    name: string;
    price: number;
    currency: CurrencyCode;
    totalQuantity: number;
  }>;
}

interface SaveInvitationInput {
  eventId?: string | null;
  templateId: string;
  customTitle: string;
  customMessage: string;
  eventDateText: string;
  venueText: string;
  accentColor: string;
  rsvpEnabled: boolean;
}

interface PingviteContextValue {
  events: EventDTO[];
  categories: CategoryDTO[];
  cities: CityOption[];
  bookings: BookingDTO[];
  invitations: InvitationDTO[];
  selectedCity: string;
  setSelectedCity: (city: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  /** The signed-in person, or null. */
  user: UserProfile | null;
  authStatus: AuthStatus;
  /** Saves profile changes; the name is saved to the account. */
  setUser: (user: UserProfile) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  isLoadingEvents: boolean;
  apiMode: 'postgres' | 'fallback';
  createBooking: (input: CreateBookingInput) => Promise<BookingDTO>;
  createEvent: (input: CreateEventInput) => Promise<EventDTO>;
  saveInvitation: (input: SaveInvitationInput) => Promise<InvitationDTO>;
  incrementInvitationRsvp: (shareSlug: string) => Promise<void>;
  getEventBySlug: (slug: string) => EventDTO | undefined;
}

const STORAGE_EVENTS_KEY = 'pingvite_custom_events_v1';
const STORAGE_INVITATIONS_KEY = 'pingvite_invitations_v1';
const STORAGE_CITY_KEY = 'pingvite_selected_city_v1';
/** The profile from before accounts existed; its details move to the first account. */
const LEGACY_USER_KEY = 'pingvite_user_v1';
const profileKey = (accountId: string) => `pingvite_profile_${accountId}`;

const EXTRA_KEYS = ['avatarUrl', 'phoneCode', 'phone', 'homeCity', 'interests', 'notify'] as const;
const pickExtras = (from: Partial<UserProfile>): ProfileExtras =>
  Object.fromEntries(EXTRA_KEYS.filter((k) => from[k] !== undefined).map((k) => [k, from[k]]));

function readExtras(accountId: string): ProfileExtras {
  const own = safeReadLocal<ProfileExtras | null>(profileKey(accountId), null);
  if (own) return own;
  // First sign-in on this device: carry over what was filled in before.
  const legacy = pickExtras(safeReadLocal<Partial<UserProfile>>(LEGACY_USER_KEY, {}));
  writeExtras(accountId, legacy);
  return legacy;
}

function writeExtras(accountId: string, extras: ProfileExtras) {
  try {
    localStorage.setItem(profileKey(accountId), JSON.stringify(extras));
  } catch {
    // A photo too big for storage still shows until the next reload.
  }
}

async function postJson(url: string, body: unknown, method = 'POST') {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body),
    });
  } catch {
    throw new AuthError('We could not reach Pingvite. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AuthError(data.error ?? 'Something went wrong. Please try again.', data.field);
  return data;
}

const PingviteContext = createContext<PingviteContextValue | null>(null);

function safeReadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const PingviteProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [selectedCity, setSelectedCityState] = useState<string>(() =>
    safeReadLocal<string>(STORAGE_CITY_KEY, 'All Cities')
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [account, setAccount] = useState<Account | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [extras, setExtras] = useState<ProfileExtras>({});

  const signedIn = useCallback((a: Account | null) => {
    setAccount(a);
    setExtras(a ? readExtras(a.id) : {});
    setAuthStatus(a ? 'signed-in' : 'signed-out');
  }, []);

  // Who is signed in, from the session cookie.
  useEffect(() => {
    let active = true;
    fetch('/api/site/me', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : { account: null }))
      .then((d: { account: Account | null }) => active && signedIn(d.account ?? null))
      .catch(() => active && signedIn(null));
    return () => {
      active = false;
    };
  }, [signedIn]);

  const user = useMemo<UserProfile | null>(
    () =>
      account
        ? {
            ...extras,
            id: account.id,
            name: account.name,
            email: account.email,
            role: account.role,
            avatarUrl: extras.avatarUrl ?? account.avatarUrl,
            joinedAt: account.createdAt,
          }
        : null,
    [account, extras]
  );

  const setUser = useCallback(
    async (next: UserProfile) => {
      if (!account) return;
      const name = next.name.trim();
      if (name && name !== account.name) {
        const data = await postJson('/api/site/me', { name }, 'PATCH');
        setAccount(data.account as Account);
      }
      const nextExtras = pickExtras(next);
      setExtras(nextExtras);
      writeExtras(account.id, nextExtras);
    },
    [account]
  );

  const signIn = useCallback(
    async (email: string, password: string) => {
      const data = await postJson('/api/site/login', { email, password });
      signedIn(data.account as Account);
    },
    [signedIn]
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const data = await postJson('/api/site/register', { name, email, password });
      signedIn(data.account as Account);
      trackFeature('sign_up');
    },
    [signedIn]
  );

  const signOut = useCallback(async () => {
    await fetch('/api/site/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
    signedIn(null);
  }, [signedIn]);

  const [events, setEvents] = useState<EventDTO[]>(() => {
    const custom = safeReadLocal<EventDTO[]>(STORAGE_EVENTS_KEY, []);
    const merged = [...custom];
    for (const seed of SEED_EVENTS) {
      if (!merged.some((e) => e.slug === seed.slug)) merged.push(seed);
    }
    return merged;
  });

  // The signed-in person's bookings, from the server, so they show on every device.
  const [bookings, setBookings] = useState<BookingDTO[]>([]);
  useEffect(() => {
    setBookings([]);
    if (!account) return;
    let active = true;
    fetch('/api/bookings', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { bookings?: BookingDTO[] } | null) => {
        if (active && Array.isArray(d?.bookings)) setBookings(d.bookings);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [account?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const [invitations, setInvitations] = useState<InvitationDTO[]>(() => {
    const saved = safeReadLocal<InvitationDTO[]>(STORAGE_INVITATIONS_KEY, []);
    return saved.length > 0 ? saved : SEED_INVITATIONS;
  });

  const [isLoadingEvents, setIsLoadingEvents] = useState(true);
  const [apiMode, setApiMode] = useState<'postgres' | 'fallback'>('fallback');

  useEffect(() => {
    let active = true;
    async function hydrateFromApi() {
      try {
        const [healthRes, eventsRes] = await Promise.all([
          fetch('/api/site/health').catch(() => null),
          fetch('/api/events').catch(() => null),
        ]);

        if (active && healthRes && healthRes.ok) {
          const healthJson = await healthRes.json();
          if (healthJson.mode === 'postgres') {
            setApiMode('postgres');
          }
        }

        if (active && eventsRes && eventsRes.ok) {
          const data = await eventsRes.json();
          if (Array.isArray(data.events) && data.events.length > 0) {
            const customLocal = safeReadLocal<EventDTO[]>(STORAGE_EVENTS_KEY, []);
            const merged = [...data.events];
            for (const localEv of customLocal) {
              if (!merged.some((e: EventDTO) => e.slug === localEv.slug)) {
                merged.unshift(localEv);
              }
            }
            setEvents(merged);
          }
        }
      } catch {
        // Graceful fallback to local/seed data
      } finally {
        if (active) setIsLoadingEvents(false);
      }
    }
    hydrateFromApi();
    return () => {
      active = false;
    };
  }, []);

  const setSelectedCity = (city: string) => {
    if (city !== selectedCity) trackFeature('city_change', city);
    setSelectedCityState(city);
    try {
      localStorage.setItem(STORAGE_CITY_KEY, JSON.stringify(city));
    } catch {
      // ignore
    }
  };

  const createBooking = async (input: CreateBookingInput): Promise<BookingDTO> => {
    let res: Response;
    try {
      res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
    } catch {
      throw new Error('We could not reach Pingvite. Check your connection and try again.');
    }

    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.booking) {
      throw new Error(data?.error ?? 'We could not confirm your booking. Please try again.');
    }

    const booking: BookingDTO = data.booking;
    setEvents((prev) => prev.map((ev) => (ev.id === booking.event.id ? booking.event : ev)));
    setBookings((prev) => [booking, ...prev]);
    trackFeature('booking_complete', booking.event.slug);
    return booking;
  };

  const createEvent = async (input: CreateEventInput): Promise<EventDTO> => {
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...input,
          organizerName: user?.name,
          organizerEmail: user?.email,
        }),
      });
      if (res.status === 401) {
        const data = await res.json().catch(() => ({}));
        throw new AuthError(data.error ?? 'Please sign in to publish events.');
      }
      if (res.ok) {
        const data = await res.json();
        if (data.event) {
          const next = [data.event, ...events];
          setEvents(next);
          const custom = safeReadLocal<EventDTO[]>(STORAGE_EVENTS_KEY, []);
          localStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify([data.event, ...custom]));
          trackFeature('event_create', data.event.slug);
          return data.event;
        }
      }
    } catch (err) {
      if (err instanceof AuthError) throw err;
      // Local fallback below
    }

    const cat = CATEGORIES.find((c) => c.slug === input.categorySlug) ?? CATEGORIES[0];
    const slug = `${input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Math.random().toString(36).slice(2, 6)}`;
    const eventId = `evt-${Date.now()}`;
    const newEvent: EventDTO = {
      id: eventId,
      organizerId: user?.id ?? 'guest',
      categoryId: cat.id,
      title: input.title,
      slug,
      description: input.description,
      highlights: input.highlights,
      city: input.city,
      country: input.country,
      venue: input.isOnline ? 'Pingvite Live Stage' : input.venue,
      isOnline: input.isOnline,
      onlineUrl: input.onlineUrl ?? null,
      startTime: new Date(input.startTime).toISOString(),
      endTime: new Date(input.endTime).toISOString(),
      coverImage:
        input.coverImage ||
        'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80',
      gallery: [
        input.coverImage ||
          'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80',
      ],
      isFeatured: true,
      status: 'published',
      createdAt: new Date().toISOString(),
      category: cat,
      organizer: {
        id: user?.id ?? 'guest',
        name: user?.name || ORGANIZERS[0].name,
        email: user?.email ?? ORGANIZERS[0].email,
        isVerified: true,
      },
      ticketTiers: input.ticketTiers.map((t, idx) => ({
        id: `tier-${Date.now()}-${idx}`,
        eventId,
        name: t.name,
        price: t.price,
        currency: t.currency,
        totalQuantity: t.totalQuantity,
        soldQuantity: 0,
      })),
    };

    const next = [newEvent, ...events];
    setEvents(next);
    const custom = safeReadLocal<EventDTO[]>(STORAGE_EVENTS_KEY, []);
    localStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify([newEvent, ...custom]));
    trackFeature('event_create', newEvent.slug);
    return newEvent;
  };

  const saveInvitation = async (input: SaveInvitationInput): Promise<InvitationDTO> => {
    try {
      const res = await fetch('/api/invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.invitation) {
          const next = [data.invitation, ...invitations];
          setInvitations(next);
          localStorage.setItem(STORAGE_INVITATIONS_KEY, JSON.stringify(next));
          return data.invitation;
        }
      }
    } catch {
      // fallback
    }

    const slug = `${input.customTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Math.random().toString(36).slice(2, 6)}`;

    const created: InvitationDTO = {
      id: `inv-${Date.now()}`,
      eventId: input.eventId ?? null,
      organizerId: user?.id ?? 'guest',
      templateId: input.templateId || INVITATION_TEMPLATES[0].id,
      customTitle: input.customTitle,
      customMessage: input.customMessage,
      eventDateText: input.eventDateText,
      venueText: input.venueText,
      accentColor: input.accentColor,
      rsvpEnabled: input.rsvpEnabled,
      rsvpCount: 1,
      shareSlug: slug,
      createdAt: new Date().toISOString(),
    };

    const next = [created, ...invitations];
    setInvitations(next);
    localStorage.setItem(STORAGE_INVITATIONS_KEY, JSON.stringify(next));
    return created;
  };

  const incrementInvitationRsvp = async (shareSlug: string) => {
    try {
      await fetch(`/api/invitations/${shareSlug}`, { method: 'POST' });
    } catch {
      // local state still updates
    }
    const next = invitations.map((inv) =>
      inv.shareSlug === shareSlug ? { ...inv, rsvpCount: inv.rsvpCount + 1 } : inv
    );
    setInvitations(next);
    localStorage.setItem(STORAGE_INVITATIONS_KEY, JSON.stringify(next));
  };

  const getEventBySlug = (slug: string) => events.find((e) => e.slug === slug);

  const value = useMemo<PingviteContextValue>(
    () => ({
      events,
      categories: CATEGORIES,
      cities: CITIES,
      bookings,
      invitations,
      selectedCity,
      setSelectedCity,
      searchQuery,
      setSearchQuery,
      user,
      authStatus,
      setUser,
      signIn,
      register,
      signOut,
      isLoadingEvents,
      apiMode,
      createBooking,
      createEvent,
      saveInvitation,
      incrementInvitationRsvp,
      getEventBySlug,
    }),
    [
      events,
      bookings,
      invitations,
      selectedCity,
      searchQuery,
      user,
      authStatus,
      setUser,
      signIn,
      register,
      signOut,
      isLoadingEvents,
      apiMode,
    ]
  );

  return <PingviteContext.Provider value={value}>{children}</PingviteContext.Provider>;
};

export function usePingvite() {
  const ctx = useContext(PingviteContext);
  if (!ctx) throw new Error('usePingvite must be used inside PingviteProvider');
  return ctx;
}

/** The signed-in person, for pages that only show once someone is signed in. */
export function useUser(): UserProfile {
  const { user } = usePingvite();
  if (!user) throw new Error('useUser needs a signed-in person; wrap the page in RequireAuth');
  return user;
}
