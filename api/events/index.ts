import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPrisma } from '../_lib/prisma.js';
import { serializeEvent, slugify } from '../_lib/serializers.js';
import { hasRealPassword, normalEmail, sessionUserId } from '../_lib/auth.js';
import { CATEGORIES, ORGANIZERS, SEED_EVENTS } from '../../src/data/seedData.js';

/** The signed-in host; older pages fall back to an email without a password. */
async function eventOrganizer(
  prisma: NonNullable<ReturnType<typeof getPrisma>>,
  sessionId: string | null,
  organizerName: unknown,
  organizerEmail: unknown
) {
  if (sessionId) {
    const me = await prisma.user.findUnique({ where: { id: sessionId } });
    if (me) {
      return me.role === 'organizer'
        ? me
        : prisma.user.update({ where: { id: me.id }, data: { role: 'organizer' } });
    }
  }
  const email = normalEmail(organizerEmail) || 'organizer@pingvite.in';
  const name = typeof organizerName === 'string' && organizerName.trim() ? organizerName.trim() : 'Pingvite Organizer';
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && hasRealPassword(existing.passwordHash)) throw new HostError();
  return (
    existing ??
    prisma.user.create({
      data: { name, email, passwordHash: 'unclaimed', role: 'organizer', isVerified: true },
    })
  );
}

class HostError extends Error {}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const prisma = getPrisma();

  if (req.method === 'GET') {
    const city = typeof req.query.city === 'string' ? req.query.city : '';
    const category = typeof req.query.category === 'string' ? req.query.category : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    if (prisma) {
      try {
        const events = await prisma.event.findMany({
          where: {
            status: 'published',
            ...(city && city !== 'All Cities' ? { city } : {}),
            ...(category && category !== 'all' ? { category: { slug: category } } : {}),
            ...(q
              ? {
                  OR: [
                    { title: { contains: q, mode: 'insensitive' } },
                    { venue: { contains: q, mode: 'insensitive' } },
                    { city: { contains: q, mode: 'insensitive' } },
                    { description: { contains: q, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          include: {
            category: true,
            organizer: true,
            ticketTiers: { orderBy: { price: 'asc' } },
          },
          orderBy: [{ isFeatured: 'desc' }, { startTime: 'asc' }],
        });
        return res.status(200).json({ events: events.map(serializeEvent), source: 'postgres' });
      } catch (err) {
        console.warn('Postgres query failed, returning fallback seed events:', err);
      }
    }

    const filtered = SEED_EVENTS.filter((ev) => {
      if (city && city !== 'All Cities' && ev.city !== city) return false;
      if (category && category !== 'all' && ev.category.slug !== category) return false;
      if (q) {
        const haystack = `${ev.title} ${ev.venue} ${ev.city} ${ev.description} ${ev.organizer.name}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    return res.status(200).json({ events: filtered, source: 'fallback' });
  }

  if (req.method === 'POST') {
    const body = req.body ?? {};
    const {
      title,
      categorySlug,
      description,
      highlights,
      city,
      country,
      venue,
      isOnline,
      onlineUrl,
      startTime,
      endTime,
      coverImage,
      organizerName,
      organizerEmail,
      ticketTiers,
    } = body;

    if (!title || !categorySlug || !description || !startTime || !endTime) {
      return res.status(400).json({ error: 'Missing required event fields.' });
    }

    const slug = slugify(title);
    const categoryMeta = CATEGORIES.find((c) => c.slug === categorySlug) ?? CATEGORIES[0];

    if (prisma) {
      try {
        const category = await prisma.category.upsert({
          where: { slug: categoryMeta.slug },
          update: {},
          create: categoryMeta,
        });

        const organizer = await eventOrganizer(prisma, sessionUserId(req), organizerName, organizerEmail);

        const created = await prisma.event.create({
          data: {
            organizerId: organizer.id,
            categoryId: category.id,
            title,
            slug,
            description,
            highlights: Array.isArray(highlights) ? highlights : [],
            city: city || 'Bengaluru',
            country: country || 'India',
            venue: isOnline ? 'Pingvite Live Stage' : venue || 'TBA',
            isOnline: Boolean(isOnline),
            onlineUrl: onlineUrl || null,
            startTime: new Date(startTime),
            endTime: new Date(endTime),
            coverImage:
              coverImage ||
              'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80',
            gallery: coverImage ? [coverImage] : [],
            isFeatured: false,
            status: 'published',
            ticketTiers: {
              create: (Array.isArray(ticketTiers) && ticketTiers.length > 0
                ? ticketTiers
                : [{ name: 'General Admission', price: 0, currency: 'INR', totalQuantity: 100 }]
              ).map((t: any) => ({
                name: t.name || 'General Admission',
                price: Number(t.price ?? 0),
                currency: t.currency || 'INR',
                totalQuantity: Number(t.totalQuantity ?? 100),
                soldQuantity: 0,
              })),
            },
          },
          include: {
            category: true,
            organizer: true,
            ticketTiers: true,
          },
        });

        return res.status(201).json({ event: serializeEvent(created), source: 'postgres' });
      } catch (err) {
        if (err instanceof HostError) {
          return res.status(401).json({ error: 'Please sign in to publish events.' });
        }
        console.error('Failed to create event in Postgres:', err);
        return res.status(500).json({ error: 'Database error while creating event.' });
      }
    }

    const fallbackEvent = {
      id: `evt-${Date.now()}`,
      organizerId: ORGANIZERS[0].id,
      categoryId: categoryMeta.id,
      title,
      slug,
      description,
      highlights: Array.isArray(highlights) ? highlights : [],
      city: city || 'Bengaluru',
      country: country || 'India',
      venue: isOnline ? 'Pingvite Live Stage' : venue || 'TBA',
      isOnline: Boolean(isOnline),
      onlineUrl: onlineUrl || null,
      startTime: new Date(startTime).toISOString(),
      endTime: new Date(endTime).toISOString(),
      coverImage:
        coverImage ||
        'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80',
      gallery: coverImage ? [coverImage] : [],
      isFeatured: false,
      status: 'published' as const,
      createdAt: new Date().toISOString(),
      category: categoryMeta,
      organizer: {
        ...ORGANIZERS[0],
        name: organizerName || ORGANIZERS[0].name,
        email: organizerEmail || ORGANIZERS[0].email,
      },
      ticketTiers: (Array.isArray(ticketTiers) && ticketTiers.length > 0
        ? ticketTiers
        : [{ name: 'General Admission', price: 0, currency: 'INR', totalQuantity: 100 }]
      ).map((t: any, idx: number) => ({
        id: `tier-${Date.now()}-${idx}`,
        eventId: `evt-${Date.now()}`,
        name: t.name || 'General Admission',
        price: Number(t.price ?? 0),
        currency: t.currency || 'INR',
        totalQuantity: Number(t.totalQuantity ?? 100),
        soldQuantity: 0,
      })),
    };

    return res.status(201).json({ event: fallbackEvent, source: 'fallback' });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
