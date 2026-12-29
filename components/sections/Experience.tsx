import { ArrowUpRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Line from "@/components/Line/Line";
import Section from "@/components/Section/Section";
import {
  activityIds,
  awardIds,
  educationId,
  experienceLinks,
  type ExperienceId,
} from "@/content/experience";
import { Link } from "@/i18n/navigation";
import styles from "./Experience.module.css";

export default async function Experience() {
  const t = await getTranslations("Experience");

  const groups = [
    { key: "awards", ids: awardIds },
    { key: "activity", ids: activityIds },
  ] as const;

  // 링크가 있는 항목은 행 전체를 누를 수 있게 감싼다.
  const entry = (id: ExperienceId, period: string, name: React.ReactNode) => {
    const link = experienceLinks[id];
    const text = (
      <>
        <span className={styles.period}>{period}</span>
        <span className={styles.name}>{name}</span>
      </>
    );
    if (!link) return text;

    const inner = (
      <>
        {text}
        <ArrowUpRight
          className={styles.rowArrow}
          size={16}
          aria-hidden="true"
        />
      </>
    );
    return link.external ? (
      <a
        href={link.href}
        className={styles.rowLink}
        target="_blank"
        rel="noopener noreferrer"
      >
        {inner}
      </a>
    ) : (
      <Link
        href={link.href}
        className={styles.rowLink}
        data-mask
        data-cursor-logo={link.href.split("/").pop()}
      >
        {inner}
      </Link>
    );
  };

  return (
    <Section id="experience" title={t("title")}>
      {/* 수상을 앞에 둔다. 세 묶음이 같은 날짜 열을 쓴다. */}
      {groups.map(({ key, ids }) => (
        <div key={key} className={styles.group} data-kind={key}>
          <h3 className={styles.label}>{t(`${key}Label`)}</h3>
          <Line className={styles.topLine} />
          <ul className={styles.list}>
            {ids.map((id) => (
              <li key={id} className={styles.row}>
                {entry(id, t(`items.${id}.period`), t(`items.${id}.label`))}
                <Line className={styles.rowLine} />
              </li>
            ))}
          </ul>
        </div>
      ))}

      <div className={styles.group}>
        <h3 className={styles.label}>{t("educationLabel")}</h3>
        <Line className={styles.topLine} />
        <div className={styles.list}>
          <div className={styles.row}>
            {entry(
              educationId,
              t("education.year"),
              <>
                {t(`items.${educationId}.label`)}
                <span className={styles.status}>{t("education.status")}</span>
              </>,
            )}
            <Line className={styles.rowLine} />
          </div>
        </div>
      </div>
    </Section>
  );
}
