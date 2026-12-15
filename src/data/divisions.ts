import type { Company, Division } from './types';
import { COMPANIES } from './companies';

const IMG = 'https://worldbridge.com.kh/assets/Images/Categories/';

export const DIVISIONS: Division[] = [
  {
    id: 'logistics',
    name: 'Logistics',
    icon: 'truck',
    photo: IMG + 'logistic.jpg',
    text: "With a rapidly growing economy, logistics is a critical backbone for Cambodia's growth. As the Kingdom's largest logistics provider, the WorldBridge group of companies provides world-class services and access to global markets for companies of all sizes: secure cash in transit, cold chain, bonded warehousing, air and sea freight. With our global network of partners, we deliver your cargo safely, on time and on budget.",
  },
  {
    id: 'facility',
    name: 'Facility Management',
    icon: 'shield',
    photo: IMG + 'cleaning.jpg',
    text: 'End-to-end facility management designed to protect value and enhance livability. Secure Advisory Services provides security consulting, manpower management and threat assessment. EnviroCam delivers top-tier cleaning, waste management and environmental care.',
  },
  {
    id: 'finance',
    name: 'Banking & Finance',
    icon: 'bank',
    photo: IMG + 'Bank.jpg',
    text: "Built on a commitment to financial inclusion and economic empowerment. Bridge Bank is a full-service commercial bank offering personal and business banking, digital solutions and strategic loans. Cash U Up, Cambodia's pioneering licensed pawnshop, provides immediate, accessible liquidity for individuals and small businesses.",
  },
  {
    id: 'fnb',
    name: 'Food & Beverages',
    icon: 'fork',
    photo: IMG + 'foodandbeverage.jpg',
    text: "Enriching Cambodia's culinary landscape through quality, variety and innovation. AusKhmer supplies the country's top kitchens with premium global ingredients, and WorldBridge Food Industries drives local production quality.",
  },
  {
    id: 'health',
    name: 'Health',
    icon: 'heart',
    photo: IMG + 'SGMC.jpg',
    text: 'Raising the benchmark of medical care in the Kingdom. Singapore Medical Center Cambodia (SGMC) brings Singaporean healthcare standards to Phnom Penh, with state-of-the-art technology, accurate diagnostics, premium primary care and holistic wellness.',
  },
  {
    id: 'gsa',
    name: 'GSA',
    icon: 'plane',
    photo: IMG + 'gsa.jpg',
    text: 'Comprehensive General Sales Agent services for leading aviation and logistics partners. WorldBridge manages sales, marketing, customer service and operational coordination, ensuring optimised cargo capacity and consistent service quality.',
  },
  {
    id: 'hospitality',
    name: 'Hospitality',
    icon: 'hotel',
    photo: IMG + 'shangrila.jpg',
    text: 'Exceptional guest experiences through partnerships with renowned hotel and lifestyle brands, contributing to premium hospitality, tourism and economic development in the region.',
  },
  {
    id: 'realestate',
    name: 'Real Estate',
    icon: 'house',
    photo: IMG + 'thepeak.jpg',
    text: "A dynamic property development and investment group unlocking value in Cambodia's real estate market, using data analytics and strategic foresight to build lasting wealth through smart acquisition, innovative development and rigorous asset management.",
  },
  {
    id: 'community',
    name: 'Community Residence',
    icon: 'community',
    photo: IMG + 'thepalm.png',
    text: "We don't just build houses; we curate environments where communities thrive. From the affordable comfort of WorldBridge Homes to the elegance of The Palm, and WorldBridge Sport Village, Cambodia's first sports-centric township.",
  },
  {
    id: 'services',
    name: 'Business Services',
    icon: 'briefcase',
    photo: IMG + 'MRT.jpg',
    text: 'End-to-end operational excellence. WorldBridge Industrial Developments builds next-generation manufacturing hubs and logistics facilities, MR Job Training Center supplies skilled talent, and WorldBridge Outsource Solution delivers flexible BPO support.',
  },
  {
    id: 'trading',
    name: 'Trading',
    icon: 'trend',
    photo: IMG + 'trading.jpg',
    text: "Keeping Cambodia moving safely. WorldBridge Trading sources and distributes the world's best products, and TyrePlus Cambodia offers premium tyres, expert vehicle checks and routine maintenance.",
  },
  {
    id: 'media',
    name: 'Media',
    icon: 'radio',
    photo: IMG + 'NRG.jpg',
    text: 'Creative services and broadcasting. WorldBridge Media is an integrated agency for digital, events and strategic communications, and NRG 89FM is a leading radio station for music, entertainment and modern Cambodian lifestyle.',
  },
  {
    id: 'passenger',
    name: 'Passenger',
    icon: 'flight',
    photo: IMG + 'passenger.jpg',
    text: "In partnership with Emirates, one of the world's leading airlines, we bring global connectivity to Cambodia through premier passenger flight services, supporting tourism, business travel and Cambodia's integration into the global economy.",
  },
  {
    id: 'dining',
    name: 'Dining',
    icon: 'dining',
    photo: IMG + 'samba.jpg',
    text: 'Distinctive restaurant brands that celebrate quality, culture and memorable dining: authentic Brazilian churrasco at Samba Brazilian Steakhouse, and refined, modern Asian flavours at Sombok.',
  },
];

export type CompanyEntry = [key: string, company: Company];

const ENTRIES: CompanyEntry[] = Object.entries(COMPANIES);

/** Companies belonging to a division, in their original order. */
export const companiesIn = (divId: string): CompanyEntry[] =>
  ENTRIES.filter(([, c]) => c.divId === divId);

/** Companies shown in the logo marquee (those with their own logo). */
export const MARQUEE: CompanyEntry[] = ENTRIES.filter(([, c]) => !c.logo.endsWith('WBG-LOGO.png'));

/** Options for the contact form's "I'm interested in" field. */
export const ENQUIRY_OPTIONS = ['General enquiry', 'Investment & partnerships', ...DIVISIONS.map((d) => d.name)];
