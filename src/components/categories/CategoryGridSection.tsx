import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { CATEGORIES } from '../../data/categories';
import { SmartImage } from '../common/SmartImage';

interface CategoryGridSectionProps {
  limit?: number;
  showViewAll?: boolean;
}

export function CategoryGridSection({
  limit = 10,
  showViewAll = true,
}: CategoryGridSectionProps) {
  const displayed = CATEGORIES.slice(0, limit);

  return (
    <section
      id="categories"
      aria-labelledby="categories-heading"
      className="scroll-mt-20 py-10 lg:py-12"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6846E8]">
            Browse by Department
          </p>
          <h2
            id="categories-heading"
            className="mt-1 font-display text-2xl font-bold tracking-tight text-[#191919] sm:text-3xl"
          >
            Explore Categories
          </h2>
        </div>

        {showViewAll && (
          <Link
            to="/categories"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6846E8] transition-colors hover:text-[#5735D9]"
          >
            View All Categories
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {displayed.map((category) => (
          <Link
            key={category.slug}
            to={`/category/${category.slug}`}
            className="group flex flex-col overflow-hidden rounded-xl border border-[#EAEAEA] bg-white transition-all duration-300 hover:-translate-y-0.5 hover:border-[#6846E8]/40 hover:shadow-md"
          >
            <div className="relative overflow-hidden">
              <SmartImage
                src={category.image}
                alt={category.name}
                aspectClassName="aspect-[16/10]"
                className="transition-transform duration-500 ease-out group-hover:scale-105"
              />
            </div>

            <div className="flex flex-1 flex-col justify-between p-3.5">
              <div>
                <h3 className="font-display text-sm font-bold text-[#191919] transition-colors group-hover:text-[#6846E8]">
                  {category.name}
                </h3>
                <p className="mt-1 line-clamp-1 text-[11px] text-[#777777]">
                  {category.subcategories.join(' · ')}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
