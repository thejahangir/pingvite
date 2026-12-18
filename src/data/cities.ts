import type { CityOption } from '../types/pingvite.js';

interface CityGroup {
  label: string;
  area: 'India' | 'Middle East';
  country: CityOption['country'];
  /** [name, state or emirate, other names people search for] */
  cities: Array<[string, string, string?]>;
}

/**
 * To add a country, also add it to REGION_TIMES in lib/timezones.ts. That
 * file assumes no daylight saving, which rules out Egypt and Lebanon for now.
 */
export const CITY_GROUPS: CityGroup[] = [
  {
    label: 'North India',
    area: 'India',
    country: 'India',
    cities: [
      ['Delhi', 'NCR', 'New Delhi'],
      ['Gurugram', 'Haryana', 'Gurgaon'],
      ['Noida', 'Uttar Pradesh', 'Greater Noida'],
      ['Jaipur', 'Rajasthan', 'Pink City'],
      ['Chandigarh', 'Punjab & Haryana', 'Mohali Panchkula'],
      ['Lucknow', 'Uttar Pradesh'],
      ['Agra', 'Uttar Pradesh'],
      ['Varanasi', 'Uttar Pradesh', 'Banaras Benares Kashi'],
      ['Amritsar', 'Punjab'],
      ['Dehradun', 'Uttarakhand'],
    ],
  },
  {
    label: 'West India',
    area: 'India',
    country: 'India',
    cities: [
      ['Mumbai', 'Maharashtra', 'Bombay Navi Mumbai Thane'],
      ['Pune', 'Maharashtra', 'Poona'],
      ['Ahmedabad', 'Gujarat', 'Amdavad Gandhinagar'],
      ['Surat', 'Gujarat'],
      ['Vadodara', 'Gujarat', 'Baroda'],
      ['Rajkot', 'Gujarat'],
      ['Nagpur', 'Maharashtra'],
      ['Nashik', 'Maharashtra', 'Nasik'],
      ['Goa', 'Goa', 'Panaji Panjim Margao'],
      ['Udaipur', 'Rajasthan'],
    ],
  },
  {
    label: 'South India',
    area: 'India',
    country: 'India',
    cities: [
      ['Bengaluru', 'Karnataka', 'Bangalore'],
      ['Hyderabad', 'Telangana', 'Secunderabad'],
      ['Chennai', 'Tamil Nadu', 'Madras'],
      ['Kochi', 'Kerala', 'Cochin Ernakulam'],
      ['Thiruvananthapuram', 'Kerala', 'Trivandrum'],
      ['Kozhikode', 'Kerala', 'Calicut'],
      ['Coimbatore', 'Tamil Nadu', 'Kovai'],
      ['Mysuru', 'Karnataka', 'Mysore'],
      ['Mangaluru', 'Karnataka', 'Mangalore'],
      ['Visakhapatnam', 'Andhra Pradesh', 'Vizag'],
    ],
  },
  {
    label: 'East & Central',
    area: 'India',
    country: 'India',
    cities: [
      ['Kolkata', 'West Bengal', 'Calcutta'],
      ['Bhubaneswar', 'Odisha', 'Cuttack'],
      ['Guwahati', 'Assam'],
      ['Shillong', 'Meghalaya'],
      ['Siliguri', 'West Bengal', 'Darjeeling'],
      ['Patna', 'Bihar'],
      ['Ranchi', 'Jharkhand'],
      ['Indore', 'Madhya Pradesh'],
      ['Bhopal', 'Madhya Pradesh'],
      ['Raipur', 'Chhattisgarh'],
    ],
  },
  {
    label: 'UAE',
    area: 'Middle East',
    country: 'UAE',
    cities: [
      ['Dubai', 'Dubai'],
      ['Abu Dhabi', 'Abu Dhabi'],
      ['Sharjah', 'Sharjah'],
      ['Ajman', 'Ajman'],
      ['Ras Al Khaimah', 'Ras Al Khaimah', 'RAK'],
      ['Al Ain', 'Abu Dhabi'],
    ],
  },
  {
    label: 'Saudi Arabia',
    area: 'Middle East',
    country: 'Saudi Arabia',
    cities: [
      ['Riyadh', 'Riyadh'],
      ['Jeddah', 'Makkah', 'Jiddah'],
      ['Makkah', 'Makkah', 'Mecca'],
      ['Madinah', 'Madinah', 'Medina'],
      ['Dammam', 'Eastern Province'],
      ['Al Khobar', 'Eastern Province', 'Khobar'],
    ],
  },
  { label: 'Qatar', area: 'Middle East', country: 'Qatar', cities: [['Doha', 'Doha']] },
  {
    label: 'Kuwait',
    area: 'Middle East',
    country: 'Kuwait',
    cities: [['Kuwait City', 'Al Asimah']],
  },
  { label: 'Bahrain', area: 'Middle East', country: 'Bahrain', cities: [['Manama', 'Capital']] },
  { label: 'Oman', area: 'Middle East', country: 'Oman', cities: [['Muscat', 'Muscat']] },
  { label: 'Jordan', area: 'Middle East', country: 'Jordan', cities: [['Amman', 'Amman']] },
];

export const CITIES: CityOption[] = [
  {
    name: 'All Cities',
    country: 'India',
    regionLabel: 'India & Middle East',
    defaultCurrency: 'INR',
  },
  ...CITY_GROUPS.flatMap((group) =>
    group.cities.map(([name, region, aliases]): CityOption => ({
      name,
      country: group.country,
      regionLabel: region === name ? group.country : `${region}, ${group.country}`,
      // The app prices everything outside India in AED for now.
      defaultCurrency: group.country === 'India' ? 'INR' : 'AED',
      aliases,
    }))
  ),
];
