import type { Metadata } from "next";
import { findGuide, helpGuides } from "@/features/help/guides";
import { HelpGuidePage } from "@/features/help/help-components";

export function generateStaticParams() {
  return helpGuides.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = findGuide(slug);
  return {
    title: guide ? `${guide.title.es} · Centro de ayuda MagicBox` : "Centro de ayuda · MagicBox",
    description: guide?.summary.es,
  };
}

export default async function HelpGuideRoute({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <HelpGuidePage slug={slug} />;
}
