import type { Certificate, Milestone, NewsPost, TopStory } from './types';

// News, top stories and certificates below are the fallback copy shown when the dashboard's
// API can't be reached. The live versions are managed in the dashboard at /admin.

const NEWS_IMG = 'https://worldbridge.com.kh/assets/Images/News/';
const CERT_IMG = 'https://worldbridge.com.kh/assets/Images/Certificates/';

export const NEWS: NewsPost[] = [
  {
    id: 6,
    date: '2026-09-23',
    title: 'Mekong Growth Fund launched to boost regional infrastructure',
    image: NEWS_IMG + 'MOU-WBG-Beryllus-01.jpg',
    summary:
      'Beryllus Capital and WorldBridge Group have signed a binding memorandum of understanding to establish a Mekong Growth Fund valued between $200 million and $500 million, targeting infrastructure and expansion opportunities across Cambodia, the Mekong region and Southeast Asia.',
    full: [
      "Authorised by the UK Financial Conduct Authority, Beryllus Capital is partnering with WorldBridge to mobilise more than $1 billion over time through co-investment opportunities. The founding coalition features prominent Cambodian business leaders, with further invitations to select Cambodian business families ahead of the fund's first close.",
      'The vehicle will operate across three sleeves: growth and infrastructure assets in Cambodia, the Mekong corridor and ASEAN; global public markets for liquidity and diversification; and private equity globally.',
      '“WorldBridge is proud to lead this founding coalition of Cambodia’s most respected Oknha families, alongside Beryllus Capital, in creating a vehicle that channels the trust and ambition of our business community into a fund built to international standards,” said Chairman Sear Rithy.',
      'The fund’s general partner has committed to donating 1% of net profits to a Cambodian charitable foundation.',
    ],
  },
  {
    id: 5,
    date: '2026-09-23',
    title: 'Neak Oknha Sear Rithy attends Qatar Economic Forum Special Edition in New York',
    image: NEWS_IMG + 'WEF-22092026-01.jpg',
    summary:
      'Neak Oknha Sear Rithy, Chairman of WorldBridge Group, attended the Bloomberg Qatar Economic Forum Special Edition 2026 at The Plaza Hotel, held alongside the UN General Assembly.',
    full: [
      'The forum convened government ministers, heads of sovereign wealth funds, financial institutions and leading CEOs to discuss maritime transport and supply chains, mobilising long-term capital, and economic resilience.',
      "These topics align directly with WorldBridge Group's focus on infrastructure, logistics, finance and priority sectors, and reinforce the Group's position as a trusted partner for international investors seeking opportunities in Cambodia and the region.",
    ],
  },
  {
    id: 4,
    date: '2026-09-12',
    title: "Cambodia's digital trade infrastructure towards 2030",
    image: NEWS_IMG + 'Digital-Trade-Forum-and-Online-Expo-2026-04.jpg',
    summary:
      'Our Founder and Chairman, Neak Oknha Sear Rithy, took the stage at the 3rd Cambodia Digital Trade Forum and Online Expo at the Koh Pich Convention and Exhibition Centre.',
    full: [
      "He joined representatives from the Ministry of Post and Telecommunications and the National Bank of Cambodia for a panel on “Cambodia's Digital Trade Infrastructure Towards 2030”.",
      'As Cambodia’s digital ecosystem evolves, WorldBridge Group remains committed to driving innovation, championing advanced logistics and building the infrastructure that takes local enterprise to the global stage.',
    ],
  },
  {
    id: 3,
    date: '2026-07-22',
    title: 'WorldBridge Group and Cambodia Airports sign MoU to explore a cargo logistics hub at Sihanouk International Airport',
    image: '',
    summary: '',
    full: [],
    topTag: 'Logistics',
  },
  {
    id: 2,
    date: '2025-07-04',
    title: 'Bridge Bank signs partnership to offer better benefits for its Visa card users',
    image: '',
    summary: '',
    full: [],
    topTag: 'Banking',
  },
  {
    id: 1,
    date: '2024-12-18',
    title: 'The 5-star Shangri-La Hotel, worth $140 million, soft-opens in Cambodia',
    image: '',
    summary: '',
    full: [],
    topTag: 'Hospitality',
  },
];

/** Top stories are the news posts marked with a top-story tag. */
export const TOP_STORIES: TopStory[] = NEWS.filter((n) => n.topTag).map((n) => ({
  id: n.id,
  tag: n.topTag!,
  title: n.title,
  date: n.date,
}));

export const CERTIFICATES: Certificate[] = [
  { src: CERT_IMG + 'K-WorldBridge-Certificate.png', alt: 'K-WorldBridge certificate' },
  { src: CERT_IMG + 'Red-Cross-K-WorldBridge-2026.png', alt: 'Red Cross recognition, K-WorldBridge 2026' },
  { src: CERT_IMG + 'Red-Cross-Oxley-WorldBridge-2026.png', alt: 'Red Cross recognition, Oxley-WorldBridge 2026' },
];

export const MILESTONES: Milestone[] = [
  { year: '1992', items: ['Logistic service contracts with embassies and UN agencies'] },
  { year: '1998', items: ['Shipping and logistics for June Textiles, supplying Nike'] },
  { year: '2004', items: ['Service contract signed with Maersk Shipping'] },
  { year: '2006', items: ['GSA agreement signed with Thai Air Cargo'] },
  { year: '2008', items: ['Logistics agreement signed with Huawei'] },
  { year: '2009', items: ['Agreement with Vietnam Air Cargo', 'Sear Rithy bestowed the “Oknha” title'] },
  {
    year: '2012',
    items: ['Launched WorldBridge Secure Logistics', 'Launched NRG89FM', 'The Bridge formed by WorldBridge Land'],
  },
  {
    year: '2014',
    items: ['Agreement with Qatar Air Cargo', 'Groundbreaking of The Bridge', 'NRG goes national in 4 more provinces'],
  },
  {
    year: '2015',
    items: [
      'Affordable housing MOU with the Ministry of Urbanization and Construction',
      'Partnered with Kerry Logistics / Express',
      'Acquired Cambodia Express',
      'Majority stake in AusKhmer',
    ],
  },
  {
    year: '2016',
    items: [
      'Acquired stake in Samba',
      'HQ relocated',
      'Real Estate Personality of the Year',
      'Vocational training MOU with the National Polytechnic Institute',
    ],
  },
  {
    year: '2017',
    items: [
      'Singapore Medical Center (Cambodia) incorporated',
      'Kerry WorldBridge SEZ and Customs Bonded Zone, 18 km south of Phnom Penh',
    ],
  },
  { year: '2026', items: ['Mekong Growth Fund with Beryllus Capital, $200M to $500M'] },
];

export const SOCIAL = {
  facebook: 'https://www.facebook.com/worldbridgegroup',
  instagram: 'https://www.instagram.com/worldbridge_group',
};

/** Same list and order as WB_JOB_TYPES in public/api/lib/core.php. */
export const JOB_TYPES = ['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary'] as const;

/** A job's company line: the company, or the group when none was given. */
export const jobCompany = (job: { company: string }) => job.company || 'WorldBridge Group';

export const formatDate = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
