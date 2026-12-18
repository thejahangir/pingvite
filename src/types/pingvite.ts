export type UserRole = 'attendee' | 'organizer';
export type CurrencyCode = 'INR' | 'AED';
export type EventStatus = 'draft' | 'published' | 'cancelled';
export type BookingStatus = 'confirmed' | 'pending' | 'cancelled' | 'refunded';

export interface CategoryDTO {
  id: string;
  name: string;
  slug: string;
  icon: string;
}

export interface OrganizerDTO {
  id: string;
  name: string;
  email: string;
  isVerified: boolean;
  avatarUrl?: string | null;
}

export interface TicketTierDTO {
  id: string;
  eventId: string;
  name: string;
  price: number;
  currency: CurrencyCode;
  totalQuantity: number;
  soldQuantity: number;
}

export interface EventDTO {
  id: string;
  organizerId: string;
  categoryId: string;
  title: string;
  slug: string;
  description: string;
  highlights: string[];
  city: string;
  country: string;
  venue: string;
  isOnline: boolean;
  onlineUrl?: string | null;
  startTime: string;
  endTime: string;
  coverImage: string;
  gallery: string[];
  isFeatured: boolean;
  status: EventStatus;
  createdAt: string;
  category: CategoryDTO;
  organizer: OrganizerDTO;
  ticketTiers: TicketTierDTO[];
}

export interface TicketDTO {
  id: string;
  bookingId: string;
  ticketTierId: string;
  tierName: string;
  price: number;
  currency: CurrencyCode;
  attendeeName: string;
  qrCodeValue: string;
  checkedIn: boolean;
}

export interface BookingDTO {
  id: string;
  userId: string;
  eventId: string;
  totalAmount: number;
  currency: CurrencyCode;
  status: BookingStatus;
  bookingCode: string;
  createdAt: string;
  event: EventDTO;
  tickets: TicketDTO[];
}

export interface InvitationTemplate {
  id: string;
  name: string;
  categoryTag: string;
  subtitle: string;
  defaultTitle: string;
  defaultMessage: string;
  defaultDateText: string;
  defaultVenueText: string;
  layout: 'editorial-frame' | 'sunlit-arch' | 'modern-ticket' | 'desert-horizon' | 'bold-typographic';
  suggestedAccent: string;
}

export interface InvitationDTO {
  id: string;
  eventId?: string | null;
  organizerId: string;
  templateId: string;
  customTitle: string;
  customMessage: string;
  eventDateText: string;
  venueText: string;
  accentColor: string;
  rsvpEnabled: boolean;
  rsvpCount: number;
  shareSlug: string;
  createdAt: string;
}

export interface CityOption {
  name: string;
  country: 'India' | 'UAE' | 'Saudi Arabia' | 'Qatar' | 'Kuwait' | 'Bahrain' | 'Oman' | 'Jordan';
  regionLabel: string;
  defaultCurrency: CurrencyCode;
  /** Other names people search for, such as Bangalore for Bengaluru. */
  aliases?: string;
}

/** How many events one shortlist can hold. */
export const MAX_PING_EVENTS = 3;

/** A shortlist that friends vote on. An event can get a vote from everyone. */
export interface PingDTO {
  slug: string;
  hostName: string;
  events: EventDTO[];
  votes: Array<{ name: string; eventIds: string[] }>;
}

/* ---------- Personal celebrations (free, invite-only) ---------- */

export const OCCASION_IDS = [
  'birthday',
  'anniversary',
  'wedding',
  'engagement',
  'get-together',
  'dinner',
  'baby-shower',
  'housewarming',
  'festival',
  'farewell',
] as const;
export type OccasionId = (typeof OCCASION_IDS)[number];

export const CARD_LAYOUTS = ['classic', 'bold', 'elegant'] as const;
export type CardLayout = (typeof CARD_LAYOUTS)[number];

export const CARD_FONTS = ['modern', 'serif', 'script'] as const;
export type CardFont = (typeof CARD_FONTS)[number];

export interface CelebrationDesign {
  photoUrl: string;
  layout: CardLayout;
  font: CardFont;
  /** #rrggbb */
  accent: string;
}

/** What the host fills in; sent to create or update a celebration. */
export interface CelebrationInput {
  occasion: OccasionId;
  design: CelebrationDesign;
  kicker: string;
  title: string;
  message: string;
  hostName: string;
  /** ISO time. */
  startsAt: string;
  endsAt: string | null;
  timeZone: string;
  isOnline: boolean;
  venue: string;
  mapUrl: string | null;
  onlineUrl: string | null;
  dressCode: string;
  note: string;
  rsvpBy: string | null;
  plusOnes: number;
}

export type RsvpResponse = 'yes' | 'maybe' | 'no';

export interface CelebrationDTO extends CelebrationInput {
  slug: string;
  status: 'active' | 'cancelled';
  createdAt: string;
}

export interface RsvpSummary {
  /** Replies of each kind. */
  yes: number;
  maybe: number;
  no: number;
  /** People coming, plus-ones included. */
  people: number;
  /** First names of those coming, for the guest page. */
  goingNames: string[];
}

export interface CelebrationRsvpDTO {
  name: string;
  response: RsvpResponse;
  guests: number;
  note: string;
  updatedAt: string;
}

export interface CelebrationView {
  celebration: CelebrationDTO;
  summary: RsvpSummary;
  /** Only for the host. */
  rsvps?: CelebrationRsvpDTO[];
  /** This browser's own reply, if any. */
  mine?: CelebrationRsvpDTO | null;
}
