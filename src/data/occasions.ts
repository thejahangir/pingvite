import type { CardFont, CardLayout, OccasionId } from '../types/pingvite';

export interface OccasionPhoto {
  label: string;
  url: string;
}

export interface Occasion {
  id: OccasionId;
  label: string;
  /** A short line under the name, on the occasion picker. */
  blurb: string;
  /** Hint for the "who is it for" field; it fills the headline. */
  honoreeHint: string;
  /** Builds the headline from the name(s) entered. */
  title: (who: string) => string;
  kicker: string;
  /** Three ready messages the host can cycle through. */
  messages: [string, string, string];
  photos: [OccasionPhoto, OccasionPhoto, OccasionPhoto];
  layout: CardLayout;
  font: CardFont;
  accent: string;
}

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

export const OCCASIONS: Occasion[] = [
  {
    id: 'birthday',
    label: 'Birthday',
    blurb: 'Cake, candles, your people',
    honoreeHint: 'Whose birthday? e.g. Aanya',
    title: (who) => (who ? `${who}'s Birthday` : 'A Birthday Party'),
    kicker: "You're invited to",
    messages: [
      'Cake, music and our favourite people. Come celebrate with us!',
      'Another trip around the sun calls for a party. Bring your best dance moves.',
      'Join us for an evening of food, laughter and far too much cake.',
    ],
    photos: [
      { label: 'Candles', url: unsplash('1464349153735-7db50ed83c84') },
      { label: 'Balloons', url: unsplash('1530103862676-de8c9debad1d') },
      { label: 'Sweet treats', url: unsplash('1558636508-e0db3814bd1d') },
    ],
    layout: 'bold',
    font: 'modern',
    accent: '#fb6107',
  },
  {
    id: 'anniversary',
    label: 'Anniversary',
    blurb: 'Years of love, one evening',
    honoreeHint: 'Whose? e.g. Riya & Kabir',
    title: (who) => (who ? `${who}'s Anniversary` : 'Our Anniversary'),
    kicker: 'Celebrating love',
    messages: [
      'Join us as we raise a glass to the years behind us and the ones ahead.',
      'An evening of good food and old friends to mark another year together.',
      'Your love and laughter made our story. Come celebrate it with us.',
    ],
    photos: [
      { label: 'Together', url: unsplash('1529634806980-85c3dd6d34ac') },
      { label: 'Hearts', url: unsplash('1518199266791-5375a83190b7') },
      { label: 'Sunset ride', url: unsplash('1474552226712-ac0f0961a954') },
    ],
    layout: 'elegant',
    font: 'serif',
    accent: '#c2185b',
  },
  {
    id: 'wedding',
    label: 'Wedding',
    blurb: 'The big day',
    honoreeHint: 'The couple, e.g. Meera & Arjun',
    title: (who) => (who ? `${who} are getting married` : 'We are getting married'),
    kicker: 'Together with their families',
    messages: [
      'Request the pleasure of your company as we begin our forever.',
      'We would be honoured to have you with us as we say “I do”.',
      'Come for the vows, stay for the dancing.',
    ],
    photos: [
      { label: 'Ceremony', url: unsplash('1511285560929-80b456fea0bc') },
      { label: 'The couple', url: unsplash('1606216794074-735e91aa2c92') },
      { label: 'Confetti', url: unsplash('1583939003579-730e3918a45a') },
    ],
    layout: 'elegant',
    font: 'script',
    accent: '#a0782c',
  },
  {
    id: 'engagement',
    label: 'Engagement',
    blurb: 'She said yes',
    honoreeHint: 'The couple, e.g. Sara & Omar',
    title: (who) => (who ? `${who} are engaged!` : "We're engaged!"),
    kicker: 'Join us to celebrate',
    messages: [
      'A ring, a yes and a party to go with it. We would love you there.',
      'Help us toast the beginning of our happily ever after.',
      'An evening of celebration as two families become one.',
    ],
    photos: [
      { label: 'The ring', url: unsplash('1515934751635-c81c6bc9a2d8') },
      { label: 'Hand in hand', url: unsplash('1465495976277-4387d4b0b4c6') },
      { label: 'Garden', url: unsplash('1522673607200-164d1b6ce486') },
    ],
    layout: 'classic',
    font: 'script',
    accent: '#b5838d',
  },
  {
    id: 'get-together',
    label: 'Get-together',
    blurb: 'Friends, family, no reason needed',
    honoreeHint: 'Optional, e.g. The college gang',
    title: (who) => (who ? `${who} Get-Together` : "Let's Get Together"),
    kicker: "It's been too long",
    messages: [
      "Good food, good music and better company. Let's catch up!",
      'No occasion, just an excuse to see all of you in one place.',
      'Bring a friend, bring a story, bring your appetite.',
    ],
    photos: [
      { label: 'Cheers', url: unsplash('1527529482837-4698179dc6ce') },
      { label: 'Lakeside', url: unsplash('1470753937643-efeb931202a9') },
      { label: 'Brunch', url: unsplash('1504754524776-8f4f37790ca0') },
    ],
    layout: 'bold',
    font: 'modern',
    accent: '#7cb518',
  },
  {
    id: 'dinner',
    label: 'Dinner party',
    blurb: 'A table full of friends',
    honoreeHint: 'Optional, e.g. Friday Supper Club',
    title: (who) => (who ? `${who} Dinner` : 'Dinner at Ours'),
    kicker: 'Pull up a chair',
    messages: [
      'An evening of slow food, good wine and long conversations.',
      'We are cooking. You bring the stories.',
      'A long table, candles and our favourite people around it.',
    ],
    photos: [
      { label: 'Long table', url: unsplash('1511795409834-ef04bbd61622') },
      { label: 'Fine dining', url: unsplash('1414235077428-338989a2e8c0') },
      { label: 'Feast', url: unsplash('1476224203421-9ac39bcb3327') },
    ],
    layout: 'classic',
    font: 'serif',
    accent: '#5c8001',
  },
  {
    id: 'baby-shower',
    label: 'Baby shower',
    blurb: 'A little one is on the way',
    honoreeHint: 'For whom? e.g. Priya',
    title: (who) => (who ? `Baby Shower for ${who}` : 'A Baby Shower'),
    kicker: 'Oh baby!',
    messages: [
      'Join us to shower the parents-to-be with love before the little one arrives.',
      'Games, giggles and good wishes for the newest member of the family.',
      'A sweet afternoon to celebrate a brand new beginning.',
    ],
    photos: [
      { label: 'Little one', url: unsplash('1519689680058-324335c77eba') },
      { label: 'Playtime', url: unsplash('1515488042361-ee00e0ddd4e4') },
      { label: 'Confetti', url: unsplash('1513151233558-d860c5398176') },
    ],
    layout: 'classic',
    font: 'script',
    accent: '#4aa3c7',
  },
  {
    id: 'housewarming',
    label: 'Housewarming',
    blurb: 'New keys, open doors',
    honoreeHint: 'Optional, e.g. The Khans',
    title: (who) => (who ? `${who}' Housewarming` : 'Our Housewarming'),
    kicker: 'New home, new memories',
    messages: [
      'We finally have the keys! Come see the new place and help us fill it with memories.',
      'Our door is open and the kettle is on. Drop by and say hello.',
      'New address, same old us. Join us for food and a tour.',
    ],
    photos: [
      { label: 'Living room', url: unsplash('1502672260266-1c1ef2d93688') },
      { label: 'Cosy corner', url: unsplash('1586023492125-27b2c045efd7') },
      { label: 'New home', url: unsplash('1600585154340-be6161a56a0c') },
    ],
    layout: 'classic',
    font: 'modern',
    accent: '#e9a23b',
  },
  {
    id: 'festival',
    label: 'Festival',
    blurb: 'Diwali, Eid, Christmas and more',
    honoreeHint: 'Which festival? e.g. Diwali',
    title: (who) => (who ? `${who} Celebration` : 'Festive Celebration'),
    kicker: 'Season of joy',
    messages: [
      'Lights, sweets and family. Come celebrate the festival with us.',
      'Join us for a festive evening of food, prayers and togetherness.',
      'Our home is ready, the table is set. Celebrate with us!',
    ],
    photos: [
      { label: 'Sparklers', url: unsplash('1467810563316-b5476525c0f9') },
      { label: 'Iftar table', url: unsplash('1476224203421-9ac39bcb3327') },
      { label: 'Ornaments', url: unsplash('1543589077-47d81606c1bf') },
    ],
    layout: 'bold',
    font: 'serif',
    accent: '#fbb02d',
  },
  {
    id: 'farewell',
    label: 'Farewell',
    blurb: 'Send-offs and new chapters',
    honoreeHint: 'For whom? e.g. Rahul',
    title: (who) => (who ? `Farewell, ${who}!` : 'A Farewell Party'),
    kicker: 'Until we meet again',
    messages: [
      'One last evening together before the next big adventure. Come say goodbye!',
      'Let’s send them off with stories, laughter and a lot of hugs.',
      'Not goodbye, just see you later. Join us for a farewell to remember.',
    ],
    photos: [
      { label: 'Party table', url: unsplash('1478146059778-26028b07395a') },
      { label: 'Dancing', url: unsplash('1482575832494-771f74bf6857') },
      { label: 'Confetti', url: unsplash('1492684223066-81342ee5ff30') },
    ],
    layout: 'bold',
    font: 'modern',
    accent: '#5c8001',
  },
];

export const occasionById = (id: string) => OCCASIONS.find((o) => o.id === id) ?? OCCASIONS[0];

/** Colours offered on every card; the occasion's own colour is added first. */
export const CARD_ACCENTS = [
  '#fb6107',
  '#c2185b',
  '#a0782c',
  '#5c8001',
  '#4aa3c7',
  '#6d4aff',
  '#111111',
];
