import { PriceBandConfig } from '../types/product';

export const PRICE_SECTIONS: PriceBandConfig[] = [
  {
    id: '99',
    pricePoint: 99,
    label: '₹99',
    minPrice: 49,
    maxPrice: 129,
    tagline: 'Micro-finds & daily essentials',
    description:
      'Curated high-value everyday picks priced around ₹99 (₹49 – ₹129) across Flipkart, Myntra, and Alibaba.',
    badgeText: 'Under ₹129',
  },
  {
    id: '199',
    pricePoint: 199,
    label: '₹199',
    minPrice: 130,
    maxPrice: 249,
    tagline: 'Smart accessories & skincare',
    description:
      'Standout deals clustered around the ₹199 sweet spot (₹130 – ₹249) with verified markdowns.',
    badgeText: '₹130 – ₹249',
  },
  {
    id: '299',
    pricePoint: 299,
    label: '₹299',
    minPrice: 250,
    maxPrice: 349,
    tagline: 'Everyday tech & skincare picks',
    description:
      'Practical daily upgrades clustered around ₹299 (₹250 – ₹349) across indexed marketplaces.',
    badgeText: '₹250 – ₹349',
  },
  {
    id: '399',
    pricePoint: 399,
    label: '₹399',
    minPrice: 350,
    maxPrice: 449,
    tagline: 'Apparel, desk tools & fitness',
    description:
      'Mid-budget discoveries around ₹399 (₹350 – ₹449) ranked by discount depth and utility.',
    badgeText: '₹350 – ₹449',
  },
  {
    id: '599',
    pricePoint: 599,
    label: '₹599',
    minPrice: 450,
    maxPrice: 699,
    tagline: 'Audio, kitchen & lifestyle',
    description:
      'High-impact upgrades priced around ₹599 (₹450 – ₹699) with strong savings ratios.',
    badgeText: '₹450 – ₹699',
  },
  {
    id: '899',
    pricePoint: 899,
    label: '₹899',
    minPrice: 700,
    maxPrice: 949,
    tagline: 'Homeware, fitness & pantry',
    description:
      'High-utility finds priced around ₹899 (₹700 – ₹949) with verified multi-platform discounts.',
    badgeText: '₹700 – ₹949',
  },
  {
    id: '999',
    pricePoint: 999,
    label: '₹999',
    minPrice: 950,
    maxPrice: 999,
    tagline: 'Signature steals up to ₹999',
    description:
      'Flagship budget ceiling up to ₹999 (₹950 – ₹999) featuring apparel, chargers, and essentials.',
    badgeText: '₹950 – ₹999',
  },
];

export const getPriceSectionById = (id: string): PriceBandConfig | undefined =>
  PRICE_SECTIONS.find((section) => section.id === id);
