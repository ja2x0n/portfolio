import { setRequestLocale } from "next-intl/server";
import CursorLogo from "@/components/CursorLogo/CursorLogo";
import About from "@/components/sections/About";
import Contact from "@/components/sections/Contact";
import Experience from "@/components/sections/Experience";
import HeroScrollStage from "@/components/sections/HeroScrollStage";
import Home from "@/components/sections/Home";
import Projects from "@/components/sections/Projects";
import TechStack from "@/components/sections/TechStack";
import Values from "@/components/sections/Values";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <main>
      <HeroScrollStage hero={<Home />} about={<About />} />
      <Values />
      <TechStack />
      <Projects />
      <Experience />
      <Contact />
      <CursorLogo />
    </main>
  );
}
