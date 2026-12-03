import type {
  ThemeDefinition,
  SectionTemplate,
} from "../../src/types/theme";
import { ThemeStatus } from "../../src/types/theme";

export const DEFAULT_SECTION_TEMPLATES: SectionTemplate[] = [
  {
    id: "cover",
    layoutType: "cover",
    label: "Cover",
    description: "Deck opener with hero title and optional background media",
  },
  {
    id: "content",
    layoutType: "content",
    label: "Content",
    description: "Top-aligned markdown content, the workhorse layout",
  },
  {
    id: "center",
    layoutType: "center",
    label: "Center",
    description: "Vertically centered hero content — quotes, stats, section dividers",
  },
  {
    id: "media-left",
    layoutType: "media-left",
    label: "Media Left",
    description: "Full-bleed media on the left, content on the right",
  },
  {
    id: "media-right",
    layoutType: "media-right",
    label: "Media Right",
    description: "Full-bleed media on the right, content on the left",
  },
];

const CLEAN_THEME: ThemeDefinition = {
  id: "theme-clean",
  name: "Clean",
  description:
    "Minimal and modern. Inter font, neutral palette, no visual noise.",
  kind: "single-pager",
  version: "2.0",
  slug: "clean",
  status: ThemeStatus.Published,
  overview:
    "Minimal and modern. Generous whitespace, a neutral palette, and Inter throughout — nothing competes with the content.",
  colors: {
    primary: "#18181b",
    secondary: "#71717a",
    accent: "#2563eb",
    background: "#ffffff",
    surface: "#f4f4f5",
    textPrimary: "#18181b",
    textSecondary: "#3f3f46",
    textMuted: "#a1a1aa",
    textEmphasis: "#09090b",
    mediaEdge: "transparent",
  },
  typography: {
    headingFont: "\"Inter\", ui-sans-serif, system-ui, sans-serif",
    bodyFont: "\"Inter\", ui-sans-serif, system-ui, sans-serif",
    scale: 1.25,
    baseSizeRem: 1,
    headingWeight: 600,
    bodyWeight: 400,
  },
  spacing: {
    density: "normal",
    sectionGapRem: 0,
    contentPaddingRem: 3,
  },
  shape: {
    cornerRadius: 0,
    shadowLevel: "none",
  },
  cards: {
    style: "flat",
    borderWidth: 1,
    opacity: 0.05,
  },
  images: {
    cornerRadius: 0,
    border: false,
    shadow: false,
  },
  sectionTemplates: DEFAULT_SECTION_TEMPLATES,
};

export const DEFAULT_THEMES: ThemeDefinition[] = [CLEAN_THEME];

export const DEFAULT_THEME = CLEAN_THEME;
