import { getTranslations } from "next-intl/server";
import Section from "@/components/Section/Section";
import TechDock from "@/components/TechDock/TechDock";
import { skills } from "@/content/skills";
import styles from "./TechStack.module.css";

export default async function TechStack() {
  const t = await getTranslations("TechStack");

  return (
    <Section id="stack" title={t("title")}>
      <div className={styles.dock}>
        <TechDock items={skills} />
      </div>
    </Section>
  );
}
