import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Check,
  MapPin,
  PartyPopper,
  Sparkles,
  Ticket,
} from 'lucide-react';

/** A 7×7 pattern that reads as a QR code at a glance. */
const QR = ['1110101', '1010011', '1110110', '0001010', '1011111', '0110101', '1101011'];

/** The pass on the back of the fan: what an organiser's guests receive. */
const PassMockup: React.FC = () => (
  <div className="w-[210px] overflow-hidden rounded-[22px] bg-snow text-ink shadow-2xl sm:w-[230px]">
    <div className="flex items-center justify-between bg-[#fb6107] px-4 py-2.5 text-[10px] font-extrabold uppercase tracking-wider text-snow">
      <span>Pingvite pass</span>
      <Ticket className="h-3.5 w-3.5" />
    </div>
    <div className="px-4 pb-4 pt-3">
      <div className="text-[15px] font-extrabold leading-tight">Indie Night Live</div>
      <div className="mt-1 text-[11px] font-semibold text-ink/55">Floor pass · 1 guest</div>
      <div className="relative my-3 border-t-2 border-dashed border-ink/15">
        <span className="absolute -left-6 -top-2.5 h-5 w-5 rounded-full bg-[#1c1410]" />
        <span className="absolute -right-6 -top-2.5 h-5 w-5 rounded-full bg-[#1c1410]" />
      </div>
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-1 text-[11px] font-semibold text-ink/70">
          <div>Sat · 7:00 PM</div>
          <div>Lower Parel</div>
        </div>
        <div className="grid grid-cols-7 gap-[2px] rounded-md bg-snow p-1 ring-1 ring-ink/10">
          {QR.join('')
            .split('')
            .map((bit, i) => (
              <span key={i} className={`h-[5px] w-[5px] ${bit === '1' ? 'bg-ink' : ''}`} />
            ))}
        </div>
      </div>
    </div>
  </div>
);

/** The invitation on the front of the fan: what friends and family receive. */
const InviteMockup: React.FC = () => (
  <div className="w-[230px] overflow-hidden rounded-[22px] bg-snow text-ink shadow-2xl sm:w-[250px]">
    <div className="relative h-[110px]">
      <img
        src="https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=500&q=70"
        alt=""
        loading="lazy"
        className="h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" />
      <span className="absolute bottom-2.5 left-3.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-snow/90">
        You&apos;re invited
      </span>
    </div>
    <div className="px-4 pb-4 pt-3">
      <div className="text-[17px] font-extrabold leading-tight">Riya&apos;s 30th 🎉</div>
      <div className="mt-2 space-y-1 text-[11px] font-semibold text-ink/65">
        <div className="flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-[#fb6107]" /> Sat 14 Feb · 8:00 PM
        </div>
        <div className="flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-[#fb6107]" /> The Terrace, Bandra
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5 text-center text-[11px] font-extrabold">
        <span className="flex items-center justify-center gap-1 rounded-full bg-[#7cb518] py-1.5 text-snow">
          <Check className="h-3 w-3" /> Going
        </span>
        <span className="rounded-full bg-ink/[0.06] py-1.5 text-ink/60">Maybe</span>
        <span className="rounded-full bg-ink/[0.06] py-1.5 text-ink/60">Can&apos;t</span>
      </div>
    </div>
  </div>
);

/** Home page: invites people to make an invitation or host an event. */
export const CreatePlansBanner: React.FC = () => (
  <section className="bg-white py-16">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="group relative isolate overflow-hidden rounded-[32px] bg-[#1c1410] px-6 py-12 text-snow sm:px-12 sm:py-14 lg:px-16">
        {/* Warm glow and a faint dot grid, behind everything */}
        <div
          className="absolute inset-0 -z-10 bg-[radial-gradient(55%_90%_at_0%_100%,rgba(251,97,7,0.45),transparent_70%),radial-gradient(45%_70%_at_100%_0%,rgba(124,181,24,0.22),transparent_70%)]"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 -z-10 opacity-[0.12] [background-image:radial-gradient(rgba(255,255,255,0.9)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_right,transparent,black_60%)]"
          aria-hidden="true"
        />

        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-snow/10 px-3 py-1 text-xs font-extrabold text-snow ring-1 ring-snow/20">
              <Sparkles className="h-3.5 w-3.5 text-[#fbb02d]" aria-hidden="true" />
              Make your own plans
            </span>
            <h2 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-[56px]">
              Got something
              <br />
              to <span className="text-[#fb6107]">celebrate?</span>
            </h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-snow/75 sm:text-lg">
              Turn it into an invite or an event in a couple of minutes. Free to start.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link
                to="/host?type=personal"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#fb6107] px-7 py-4 text-sm font-extrabold text-snow shadow-lg shadow-[#fb6107]/30 transition hover:bg-[#e15403] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-snow focus-visible:ring-offset-2 focus-visible:ring-offset-[#1c1410]"
              >
                <PartyPopper className="h-4 w-4" aria-hidden="true" />
                Send an invite
              </Link>
              <Link
                to="/host"
                className="group/host inline-flex items-center justify-center gap-2 rounded-full border-2 border-snow/40 px-7 py-3.5 text-sm font-extrabold text-snow transition hover:border-snow hover:bg-snow hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-snow focus-visible:ring-offset-2 focus-visible:ring-offset-[#1c1410]"
              >
                <Ticket className="h-4 w-4" aria-hidden="true" />
                Host an event
                <ArrowRight
                  className="h-4 w-4 transition group-hover/host:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Fanned mockups of what you can make. Decoration only. */}
          <div
            className="relative mx-auto h-[310px] w-full max-w-[470px] lg:col-span-5"
            aria-hidden="true"
          >
            <div className="absolute -right-2 top-0 rotate-[10deg] transition duration-500 ease-out group-hover:rotate-[12deg] group-hover:translate-x-2 motion-reduce:transition-none sm:right-0">
              <PassMockup />
            </div>
            <div className="absolute -left-2 top-10 -rotate-[6deg] transition duration-500 ease-out group-hover:-translate-x-2 group-hover:-rotate-[9deg] motion-reduce:transition-none sm:left-0">
              <InviteMockup />
            </div>
            <div className="absolute bottom-2 right-6 flex items-center gap-2 rounded-full bg-[#7cb518] px-3.5 py-2 text-xs font-extrabold text-ink shadow-xl sm:right-10">
              <span className="flex -space-x-1.5">
                {['#fbb02d', '#fb6107', '#f3de2c'].map((c) => (
                  <span
                    key={c}
                    className="h-5 w-5 rounded-full ring-2 ring-[#7cb518]"
                    style={{ background: c }}
                  />
                ))}
              </span>
              12 going
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
);
