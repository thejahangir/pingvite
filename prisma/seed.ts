import { PrismaClient } from '@prisma/client';
import {
  CATEGORIES,
  ORGANIZERS,
  SEED_BOOKINGS,
  SEED_EVENTS,
  SEED_INVITATIONS,
} from '../src/data/seedData';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Pingvite PostgreSQL database...');

  // 1. Seed Users (Organizers + Demo Attendee)
  for (const org of ORGANIZERS) {
    await prisma.user.upsert({
      where: { id: org.id },
      update: {
        name: org.name,
        email: org.email,
        isVerified: org.isVerified,
        avatarUrl: org.avatarUrl ?? null,
      },
      create: {
        id: org.id,
        name: org.name,
        email: org.email,
        passwordHash: '$2a$10$demo.pingvite.organizer.hash.placeholder',
        role: 'organizer',
        isVerified: org.isVerified,
        avatarUrl: org.avatarUrl ?? null,
      },
    });
  }

  await prisma.user.upsert({
    where: { id: 'usr-demo-attendee' },
    update: { name: 'Aarav Mehta' },
    create: {
      id: 'usr-demo-attendee',
      name: 'Aarav Mehta',
      email: 'aarav@pingvite.in',
      passwordHash: '$2a$10$demo.pingvite.attendee.hash.placeholder',
      role: 'attendee',
      isVerified: true,
    },
  });

  // 2. Seed 8 Canonical Categories
  for (const cat of CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, icon: cat.icon },
      create: {
        id: cat.id,
        name: cat.name,
        slug: cat.slug,
        icon: cat.icon,
      },
    });
  }

  // 3. Seed Events & Ticket Tiers
  for (const evt of SEED_EVENTS) {
    await prisma.event.upsert({
      where: { slug: evt.slug },
      update: {
        title: evt.title,
        description: evt.description,
        highlights: evt.highlights,
        city: evt.city,
        country: evt.country,
        venue: evt.venue,
        isOnline: evt.isOnline,
        onlineUrl: evt.onlineUrl ?? null,
        startTime: new Date(evt.startTime),
        endTime: new Date(evt.endTime),
        coverImage: evt.coverImage,
        gallery: evt.gallery,
        isFeatured: evt.isFeatured,
        status: evt.status,
      },
      create: {
        id: evt.id,
        organizerId: evt.organizerId,
        categoryId: evt.categoryId,
        title: evt.title,
        slug: evt.slug,
        description: evt.description,
        highlights: evt.highlights,
        city: evt.city,
        country: evt.country,
        venue: evt.venue,
        isOnline: evt.isOnline,
        onlineUrl: evt.onlineUrl ?? null,
        startTime: new Date(evt.startTime),
        endTime: new Date(evt.endTime),
        coverImage: evt.coverImage,
        gallery: evt.gallery,
        isFeatured: evt.isFeatured,
        status: evt.status,
      },
    });

    for (const tier of evt.ticketTiers) {
      await prisma.ticketTier.upsert({
        where: { id: tier.id },
        update: {
          name: tier.name,
          price: tier.price,
          currency: tier.currency,
          totalQuantity: tier.totalQuantity,
          // soldQuantity is left alone so re-seeding keeps real bookings.
        },
        create: {
          id: tier.id,
          eventId: evt.id,
          name: tier.name,
          price: tier.price,
          currency: tier.currency,
          totalQuantity: tier.totalQuantity,
          soldQuantity: tier.soldQuantity,
        },
      });
    }
  }

  // 4. Seed Sample Bookings & Tickets for Upcoming Demo
  for (const booking of SEED_BOOKINGS.slice(0, 2)) {
    await prisma.booking.upsert({
      where: { bookingCode: booking.bookingCode },
      update: {},
      create: {
        id: booking.id,
        userId: booking.userId,
        eventId: booking.eventId,
        totalAmount: booking.totalAmount,
        currency: booking.currency,
        status: booking.status,
        bookingCode: booking.bookingCode,
        tickets: {
          create: booking.tickets.map((t) => ({
            id: t.id,
            ticketTierId: t.ticketTierId,
            attendeeName: t.attendeeName,
            qrCodeValue: t.qrCodeValue,
            checkedIn: t.checkedIn,
          })),
        },
      },
    });
  }

  // 5. Seed Invitations
  for (const inv of SEED_INVITATIONS) {
    await prisma.invitation.upsert({
      where: { shareSlug: inv.shareSlug },
      update: {},
      create: {
        id: inv.id,
        eventId: inv.eventId ?? null,
        organizerId: inv.organizerId,
        templateId: inv.templateId,
        customTitle: inv.customTitle,
        customMessage: inv.customMessage,
        eventDateText: inv.eventDateText,
        venueText: inv.venueText,
        accentColor: inv.accentColor,
        rsvpEnabled: inv.rsvpEnabled,
        rsvpCount: inv.rsvpCount,
        shareSlug: inv.shareSlug,
      },
    });
  }

  console.log('Pingvite seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
