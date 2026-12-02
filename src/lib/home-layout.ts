import content from "@/content/home-layout.json";

export const HOME_LAYOUT_FILE = "src/content/home-layout.json";
export const HOME_LAYOUT_MESSAGE = "yrstudio-home-layout";
export const HOME_SECTIONS = {
  intro: "المقدمة",
  work: "أعمال مختارة",
  studio: "الاستوديو",
  clients: "العملاء",
  voices: "آراء العملاء",
  latest: "أحدث المقالات",
} as const;

export type HomeSection = keyof typeof HOME_SECTIONS;
export type HomeLayout = {
  order: HomeSection[];
  hidden: HomeSection[];
  intro: { lineOne: string; lineTwo: string; emphasis: string; description: string };
  statement: string;
};

export const publishedHomeLayout = content as HomeLayout;

export function isHomeSection(value: unknown): value is HomeSection {
  return typeof value === "string" && Object.hasOwn(HOME_SECTIONS, value);
}
