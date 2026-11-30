import { CategoryDefinition } from '../types/product';

export const CATEGORIES: CategoryDefinition[] = [
  {
    slug: 'fashion',
    name: 'Fashion',
    description: 'Tailored essentials, outerwear, and seasonal drops from Myntra & Flipkart.',
    image: '/images/categories/fashion.jpg',
    subcategories: ['Men', 'Women', 'Kids'],
    accentTint: '#F2EEFC',
  },
  {
    slug: 'electronics',
    name: 'Electronics',
    description: 'Smartphones, laptops, audio gear, and precision components at deep markdowns.',
    image:
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80',
    subcategories: [
      'Smartphones',
      'Laptops',
      'Computer Components',
      'Gaming',
      'Audio',
      'Accessories',
    ],
    accentTint: '#EEF3FC',
  },
  {
    slug: 'groceries',
    name: 'Groceries',
    description: 'Artisanal pantry staples, specialty coffee, and everyday household bundles.',
    image:
      'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Pantry', 'Beverages', 'Organic'],
    accentTint: '#EDF8F2',
  },
  {
    slug: 'beauty-skincare',
    name: 'Beauty & Skincare',
    description: 'Dermatologist-backed serums, clean makeup, and botanical haircare.',
    image:
      'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Skincare', 'Makeup', 'Haircare'],
    accentTint: '#FDF1EC',
  },
  {
    slug: 'kids-toys',
    name: 'Kids & Toys',
    description: 'STEM building kits, wooden classics, and creative playsets.',
    image:
      'https://images.unsplash.com/photo-1566576912321-d58ddd7a6088?auto=format&fit=crop&w=800&q=80',
    subcategories: ['STEM Kits', 'Board Games', 'Creative Play'],
    accentTint: '#FFF6E8',
  },
  {
    slug: 'home-kitchen',
    name: 'Home & Kitchen',
    description: 'Minimalist cookware, espresso tools, and architectural lighting.',
    image:
      'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Cookware', 'Appliances', 'Decor'],
    accentTint: '#F4F3F0',
  },
  {
    slug: 'sports-fitness',
    name: 'Sports & Fitness',
    description: 'Training gear, recovery tools, and outdoor performance equipment.',
    image:
      'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Training', 'Yoga', 'Outdoor'],
    accentTint: '#EEF7F6',
  },
  {
    slug: 'footwear',
    name: 'Footwear',
    description: 'Running silhouettes, leather boots, and everyday court sneakers.',
    image:
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Sneakers', 'Running', 'Formal'],
    accentTint: '#F5EFFC',
  },
  {
    slug: 'health-nutrition',
    name: 'Health & Nutrition',
    description: 'Clean protein, daily micronutrients, and hydration essentials.',
    image:
      'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Supplements', 'Protein', 'Wellness'],
    accentTint: '#ECF7F1',
  },
  {
    slug: 'books-stationery',
    name: 'Books & Stationery',
    description: 'Design monographs, fountain pens, and archival dot-grid notebooks.',
    image:
      'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
    subcategories: ['Books', 'Notebooks', 'Desk Tools'],
    accentTint: '#F9F4EC',
  },
];

export const getCategoryBySlug = (slug: string): CategoryDefinition | undefined =>
  CATEGORIES.find((c) => c.slug === slug);
