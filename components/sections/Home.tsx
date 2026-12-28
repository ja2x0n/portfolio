import { ArrowRight, ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import FluidCharacter from "@/components/FluidCharacter/FluidCharacter";
import HeroBackdrop from "@/components/HeroBackdrop/HeroBackdrop";
import HoverButton from "@/components/HoverButton/HoverButton";
import Section from "@/components/Section/Section";
import { githubUrl } from "@/content/links";
import { basePath } from "@/content/site";
import HeroName from "./HeroName";
import styles from "./Home.module.css";

/** 이름과 상단 라벨은 모든 언어에서 영문으로 고정한다. */
const nameLines: [string, string] = ["Heo", "JaeWon"];

/** 임시 에셋. 같은 경로의 파일 3장만 바꾸면 실제 피규어가 된다. */
const characterAssets = {
  baseSrc: `${basePath}/images/prototype/character-base.png`,
  paintSrc: `${basePath}/images/prototype/character-paint.png`,
  depthSrc: `${basePath}/images/prototype/character-depth.png`,
} as const;

export default async function Home() {
  const t = await getTranslations("Home");

  return (
    <Section
      id="home"
      title={t("title")}
      hideTitle
      reveal={false}
      variant="hero"
    >
      <HeroBackdrop className={styles.backdrop} />
      <div className={styles.hero}>
        <div className={styles.meta}>
          <span className={styles.status}>Software Engineer</span>
          <span className={styles.metaRight}>
            © 2026
            <br />
            Based in Korea
          </span>
        </div>

        <div className={styles.stage}>
          <HeroName lines={nameLines} ariaLabel="Heo Jae Won" />
          <div className={styles.figure}>
            <FluidCharacter {...characterAssets} alt={t("characterAlt")} />
          </div>
        </div>

        <div className={styles.bottom}>
          <p className={styles.message}>{t("message")}</p>
          <div className={styles.actions}>
            <HoverButton
              href="#projects"
              variant="primary"
              icon={<ArrowRight size={18} />}
            >
              {t("viewProjects")}
            </HoverButton>
            <HoverButton
              href={githubUrl}
              variant="secondary"
              icon={<ArrowUpRight size={18} />}
              external
            >
              {t("github")}
            </HoverButton>
          </div>
        </div>
      </div>
    </Section>
  );
}
