import type { BookingDTO, CurrencyCode, EventDTO, InvitationDTO } from '../../src/types/pingvite.js';

export function serializeEvent(row: any): EventDTO {
  return {
    id: row.id,
    organizerId: row.organizerId,
    categoryId: row.categoryId,
    title: row.title,
    slug: row.slug,
    description: row.description,
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    city: row.city,
    country: row.country,
    venue: row.venue,
    isOnline: Boolean(row.isOnline),
    onlineUrl: row.onlineUrl ?? null,
    startTime: new Date(row.startTime).toISOString(),
    endTime: new Date(row.endTime).toISOString(),
    coverImage: row.coverImage,
    gallery: Array.isArray(row.gallery) ? row.gallery : [row.coverImage],
    isFeatured: Boolean(row.isFeatured),
    status: row.status,
    createdAt: new Date(row.createdAt).toISOString(),
    category: {
      id: row.category.id,
      name: row.category.name,
      slug: row.category.slug,
      icon: row.category.icon,
    },
    organizer: {
      id: row.organizer.id,
      name: row.organizer.name,
      email: row.organizer.email,
      isVerified: Boolean(row.organizer.isVerified),
      avatarUrl: row.organizer.avatarUrl ?? null,
    },
    ticketTiers: (row.ticketTiers ?? []).map((tier: any) => ({
      id: tier.id,
      eventId: tier.eventId,
      name: tier.name,
      price: Number(tier.price),
      currency: (tier.currency as CurrencyCode) || 'INR',
      totalQuantity: Number(tier.totalQuantity),
      soldQuantity: Number(tier.soldQuantity),
    })),
  };
}

export function serializeBooking(row: any): BookingDTO {
  return {
    id: row.id,
    userId: row.userId,
    eventId: row.eventId,
    totalAmount: Number(row.totalAmount),
    currency: (row.currency as CurrencyCode) || 'INR',
    status: row.status,
    bookingCode: row.bookingCode,
    createdAt: new Date(row.createdAt).toISOString(),
    event: serializeEvent(row.event),
    tickets: (row.tickets ?? []).map((t: any) => ({
      id: t.id,
      bookingId: t.bookingId,
      ticketTierId: t.ticketTierId,
      tierName: t.ticketTier?.name ?? 'General Admission',
      price: Number(t.ticketTier?.price ?? 0),
      currency: (t.ticketTier?.currency as CurrencyCode) || 'INR',
      attendeeName: t.attendeeName,
      qrCodeValue: t.qrCodeValue,
      checkedIn: Boolean(t.checkedIn),
    })),
  };
}

export function serializeInvitation(row: any): InvitationDTO {
  return {
    id: row.id,
    eventId: row.eventId ?? null,
    organizerId: row.organizerId,
    templateId: row.templateId,
    customTitle: row.customTitle,
    customMessage: row.customMessage,
    eventDateText: row.eventDateText ?? '',
    venueText: row.venueText ?? '',
    accentColor: row.accentColor,
    rsvpEnabled: Boolean(row.rsvpEnabled),
    rsvpCount: Number(row.rsvpCount ?? 0),
    shareSlug: row.shareSlug,
    createdAt: new Date(row.createdAt).toISOString(),
  };
}

export function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'pingvite-item'}-${suffix}`;
}
