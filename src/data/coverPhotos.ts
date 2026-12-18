/** Ready-made cover photos hosts can pick, three for each category. */
export interface CoverPhoto {
  label: string;
  url: string;
  /** A category slug from seedData's categories. */
  category: string;
}

const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

export const COVER_PHOTOS: CoverPhoto[] = [
  // Music & Art
  { category: 'music-and-art', label: 'Live Music', url: unsplash('1511192336575-5a79af67a629') },
  {
    category: 'music-and-art',
    label: 'Concert Night',
    url: unsplash('1493225457124-a3eb161ffa5f'),
  },
  { category: 'music-and-art', label: 'Art Studio', url: unsplash('1460661419201-fd4cecdf8a8b') },
  // Business
  { category: 'business', label: 'Summit & Stage', url: unsplash('1540575467063-178a50c2df87') },
  { category: 'business', label: 'Pitch Night', url: unsplash('1556761175-5973dc0f32e7') },
  { category: 'business', label: 'Team Workshop', url: unsplash('1552664730-d307ca884978') },
  // Food & Drink
  { category: 'food-and-drink', label: 'Supper Club', url: unsplash('1555396273-367ea4eb4db5') },
  {
    category: 'food-and-drink',
    label: 'Coffee Tasting',
    url: unsplash('1509042239860-f550ce710b93'),
  },
  { category: 'food-and-drink', label: 'Cooking Class', url: unsplash('1556910103-1c02745aae4d') },
  // Community
  { category: 'community', label: 'Friends Meetup', url: unsplash('1529156069898-49953e39b3ac') },
  { category: 'community', label: 'Garden Day', url: unsplash('1416879595882-3373a0480b5b') },
  { category: 'community', label: 'Board Games', url: unsplash('1610890716171-6b1bb98ffd09') },
  // Fitness & Health
  { category: 'fitness-and-health', label: 'Yoga', url: unsplash('1544367567-0f2fcb009e0b') },
  { category: 'fitness-and-health', label: 'City Run', url: unsplash('1552674605-db6ffd4facb5') },
  {
    category: 'fitness-and-health',
    label: 'Strength',
    url: unsplash('1517836357463-d25dfeac3438'),
  },
  // Travel & Outdoor
  { category: 'travel-and-outdoor', label: 'Desert', url: unsplash('1509316785289-025f5b846b35') },
  {
    category: 'travel-and-outdoor',
    label: 'Mountain Trek',
    url: unsplash('1551632811-561732d1e306'),
  },
  { category: 'travel-and-outdoor', label: 'Camping', url: unsplash('1504280390367-361c6d9f38f4') },
  // Education
  { category: 'education', label: 'Classroom', url: unsplash('1524178232363-1fb2b075b655') },
  { category: 'education', label: 'Coding', url: unsplash('1498050108023-c5249f4df085') },
  { category: 'education', label: 'Writing', url: unsplash('1434030216411-0b793f4b4173') },
  // Online Events
  {
    category: 'online-events',
    label: 'Online Session',
    url: unsplash('1587825140708-dfaf72ae4b04'),
  },
  { category: 'online-events', label: 'Video Call', url: unsplash('1588196749597-9ff075ee6b5b') },
  { category: 'online-events', label: 'Podcast', url: unsplash('1590602847861-f357a9332bbc') },
];

/** The first photo for a category, used until the host chooses one. */
export const defaultCoverFor = (category: string) =>
  (COVER_PHOTOS.find((p) => p.category === category) ?? COVER_PHOTOS[0]).url;
