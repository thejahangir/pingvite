import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from '../_lib/prisma.js';
import { serializeBooking } from '../_lib/serializers.js';
import { hasRealPassword, normalEmail, sessionUserId } from '../_lib/auth.js';
import { SEED_BOOKINGS, SEED_EVENTS } from '../../src/data/seedData.js';

/** An error whose message is safe to show to the person booking. */
class BookingError extends Error {
  constructor(
    readonly status: number,
    message: string
  ) {
    super(message);
  }
}

/** Combines duplicate tiers and returns null if any item is malformed. */
function parseItems(items: unknown): Array<{ tierId: string; quantity: number }> | null {
  if (!Array.isArray(items)) return null;
  const quantities = new Map<string, number>();
  for (const item of items) {
    const tierId = item?.tierId;
    const quantity = Number(item?.quantity);
    if (typeof tierId !== 'string' || !Number.isInteger(quantity) || quantity <= 0) return null;
    quantities.set(tierId, (quantities.get(tierId) ?? 0) + quantity);
  }
  if (quantities.size === 0) return null;
  // A fixed order stops concurrent bookings from deadlocking on tier rows.
  return [...quantities]
    .map(([tierId, quantity]) => ({ tierId, quantity }))
    .sort((a, b) => (a.tierId < b.tierId ? -1 : 1));
}

/**
 * Who the booking belongs to: the signed-in account, or (for older pages)
 * an account matched by email. An email with a password needs signing in.
 */
async function bookingUser(
  prisma: NonNullable<ReturnType<typeof getPrisma>>,
  sessionId: string | null,
  attendeeName: string,
  attendeeEmail: unknown
) {
  if (sessionId) {
    const me = await prisma.user.findUnique({ where: { id: sessionId } });
    if (me) return me;
  }
  const email = normalEmail(attendeeEmail);
  if (!email) throw new BookingError(401, 'Please sign in to book tickets.');
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && hasRealPassword(existing.passwordHash)) {
    throw new BookingError(401, 'Please sign in to book with this email.');
  }
  return (
    existing ??
    prisma.user.create({
      data: { name: attendeeName, email, passwordHash: 'unclaimed', role: 'attendee' },
    })
  );
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const prisma = getPrisma();

  if (req.method === 'GET') {
    // Only the signed-in person's own bookings.
    res.setHeader('Cache-Control', 'no-store');
    const userId = sessionUserId(req);
    if (prisma && !userId) return res.status(401).json({ error: 'Please sign in to see your tickets.' });

    if (prisma && userId) {
      try {
        const bookings = await prisma.booking.findMany({
          where: { userId },
          include: {
            event: {
              include: { category: true, organizer: true, ticketTiers: true },
            },
            tickets: {
              include: { ticketTier: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        });
        return res.status(200).json({ bookings: bookings.map(serializeBooking), source: 'postgres' });
      } catch (err) {
        console.warn('Postgres bookings fetch failed, falling back:', err);
      }
    }

    return res.status(200).json({ bookings: SEED_BOOKINGS, source: 'fallback' });
  }

  if (req.method === 'POST') {
    const { eventId, attendeeName, attendeeEmail } = req.body ?? {};
    const items = parseItems(req.body?.items);
    if (!eventId || !attendeeName || !items) {
      return res.status(400).json({ error: 'Invalid booking payload.' });
    }

    const codeSuffix = Math.floor(1000 + Math.random() * 9000);
    const bookingCode = `PV-${codeSuffix}-${Date.now().toString(36).slice(-3).toUpperCase()}`;

    if (prisma) {
      try {
        const user = await bookingUser(prisma, sessionUserId(req), attendeeName, attendeeEmail);

        const event = await prisma.event.findUnique({
          where: { id: eventId },
          include: { ticketTiers: true },
        });
        if (!event) {
          throw new BookingError(404, 'This event is no longer available.');
        }

        // Seats and booking are saved together: any failure rolls back both.
        const created = await prisma.$transaction(
          async (tx) => {
            let totalAmount = 0;
            let currency = 'INR';
            const ticketCreates: Array<{
              ticketTierId: string;
              attendeeName: string;
              qrCodeValue: string;
            }> = [];

            for (const { tierId, quantity } of items) {
              const tier = event.ticketTiers.find((t) => t.id === tierId);
              if (!tier) {
                throw new BookingError(400, 'A selected ticket type is no longer available.');
              }

              // The database checks availability as it updates, so two people
              // can't both take the last seat.
              const reserved = await tx.ticketTier.updateMany({
                where: { id: tier.id, soldQuantity: { lte: tier.totalQuantity - quantity } },
                data: { soldQuantity: { increment: quantity } },
              });
              if (reserved.count === 0) {
                throw new BookingError(409, `Not enough seats left for ${tier.name}.`);
              }

              totalAmount += tier.price * quantity;
              currency = tier.currency;
              for (let i = 0; i < quantity; i++) {
                ticketCreates.push({
                  ticketTierId: tier.id,
                  attendeeName,
                  qrCodeValue: `PINGVITE|${bookingCode}|${tier.id.slice(-4).toUpperCase()}|${ticketCreates.length + 1}`,
                });
              }
            }

            return tx.booking.create({
              data: {
                userId: user.id,
                eventId: event.id,
                totalAmount,
                currency,
                status: 'confirmed',
                bookingCode,
                tickets: { create: ticketCreates },
              },
              include: {
                event: {
                  include: {
                    category: true,
                    organizer: true,
                    ticketTiers: { orderBy: { price: 'asc' } },
                  },
                },
                tickets: { include: { ticketTier: true } },
              },
            });
          },
          { maxWait: 10_000, timeout: 15_000 }
        );

        return res.status(201).json({ booking: serializeBooking(created), source: 'postgres' });
      } catch (err) {
        if (err instanceof BookingError) {
          return res.status(err.status).json({ error: err.message });
        }
        console.error('Postgres booking creation failed:', err);
        return res.status(500).json({ error: 'Database error while creating booking.' });
      }
    }

    // Demo bookings are for local previews only; never issue one in production.
    if (process.env.NODE_ENV === 'production') {
      return res.status(503).json({ error: 'Booking is temporarily unavailable.' });
    }

    const fallbackEvent = SEED_EVENTS.find((e) => e.id === eventId) ?? SEED_EVENTS[0];
    let totalAmount = 0;
    let currency = fallbackEvent.ticketTiers[0]?.currency ?? 'INR';
    const tickets = items.flatMap((item: any, groupIdx: number) => {
      const tier = fallbackEvent.ticketTiers.find((t) => t.id === item.tierId);
      const qty = Number(item.quantity ?? 0);
      if (!tier || qty <= 0) return [];
      totalAmount += tier.price * qty;
      currency = tier.currency;
      return Array.from({ length: qty }, (_, idx) => ({
        id: `tkt-${Date.now()}-${groupIdx}-${idx}`,
        bookingId: `bkg-${Date.now()}`,
        ticketTierId: tier.id,
        tierName: tier.name,
        price: tier.price,
        currency: tier.currency,
        attendeeName,
        qrCodeValue: `PINGVITE|${bookingCode}|${groupIdx + 1}-${idx + 1}|${attendeeName
          .toUpperCase()
          .replace(/\s+/g, '-')}`,
        checkedIn: false,
      }));
    });

    return res.status(201).json({
      booking: {
        id: `bkg-${Date.now()}`,
        userId: 'usr-demo-attendee',
        eventId: fallbackEvent.id,
        totalAmount,
        currency,
        status: 'confirmed',
        bookingCode,
        createdAt: new Date().toISOString(),
        event: fallbackEvent,
        tickets,
      },
      source: 'fallback',
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
