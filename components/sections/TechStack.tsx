import Image from "next/image";
import { getTranslations } from "next-intl/server";
import Section from "@/components/Section/Section";
import { skills } from "@/content/skills";
import styles from "./TechStack.module.css";

export default async function TechStack() {
  const t = await getTranslations("TechStack");

  return (
    <Section id="stack" title={t("title")}>
      <ul className={styles.list}>
        {skills.map((skill) => (
          <li key={skill.name}>
            {/* 로고를 받치는 밝은 바탕. 검은 로고도 어두운 테마에서 보인다. */}
            <span className={styles.plate}>
              <Image src={skill.logo} alt="" width={28} height={28} />
            </span>
            {skill.name}
          </li>
        ))}
      </ul>
    </Section>
  );
}
