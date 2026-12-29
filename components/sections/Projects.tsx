import { getTranslations } from "next-intl/server";
import ProjectList from "@/components/ProjectList/ProjectList";
import Section from "@/components/Section/Section";
import { projects } from "@/content/projects";

export default async function Projects() {
  const t = await getTranslations("Projects");
  const d = await getTranslations("ProjectDetail");

  const items = projects.map((p) => {
    const [highlight] = d.raw(`${p.slug}.highlights`) as {
      value: string;
      label: string;
    }[];
    const screenTexts = d.raw(`${p.slug}.screens`) as { title: string }[];
    const slides = [
      { src: p.image, alt: "", isThumb: true },
      ...p.screens.map((s, i) => ({
        src: s.src,
        alt: `${p.name} — ${screenTexts[i]?.title ?? ""}`,
        portrait: s.width < s.height,
      })),
    ];
    return {
      slug: p.slug,
      name: p.name,
      slides,
      summary: t(`items.${p.slug}.summary`),
      role: t(`items.${p.slug}.role`),
      highlight,
    };
  });

  return (
    // 등장 효과는 줄마다 글에만 건다. 커버가 움직이면 PageMask 가 돌아올 자리를 잘못 잰다.
    <Section id="projects" title={t("title")} reveal={false}>
      <ProjectList
        items={items}
        viewDetail={t("viewDetail")}
        prevSlide={t("prevSlide")}
        nextSlide={t("nextSlide")}
      />
    </Section>
  );
}
