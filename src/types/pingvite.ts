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
