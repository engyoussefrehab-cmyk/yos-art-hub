import type { PortfolioDTO } from "./portfolio.functions";

export const FEATURED_WORK_FILE = "src/content/featured-work.json";

export type FeaturedWork = {
  projectId: string;
  image?: string;
  title?: string;
  description?: string;
  detail?: string;
};

export function featuredCard(
  entry: FeaturedWork,
  project: Pick<
    PortfolioDTO,
    "slug" | "category_slug" | "name_ar" | "name_en" | "industry" | "cover"
  >,
) {
  return {
    image: entry.image?.trim() || project.cover,
    name: entry.title?.trim() || project.name_ar || project.name_en,
    description: entry.description?.trim() || project.industry || "",
    detail: entry.detail?.trim() || "",
    href: `/projects/${project.category_slug}/${project.slug}`,
  };
}

export type FeaturedCard = ReturnType<typeof featuredCard>;
