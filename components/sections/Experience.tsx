import { getTranslations } from "next-intl/server";
import Section from "@/components/Section/Section";
import { activityIds, awardIds, educationId } from "@/content/experience";
import styles from "./Experience.module.css";

export default async function Experience() {
  const t = await getTranslations("Experience");

  const groups = [
    { key: "awards", ids: awardIds },
    { key: "activity", ids: activityIds },
  ] as const;

  return (
    <Section id="experience" title={t("title")} paint="right">
      {/* 수상을 앞에 둔다. 세 묶음이 같은 날짜 열을 쓴다. */}
      {groups.map(({ key, ids }) => (
        <div key={key} className={styles.group} data-kind={key}>
          <h3 className={styles.label}>{t(`${key}Label`)}</h3>
          <ul className={styles.list}>
            {ids.map((id) => (
              <li key={id} className={styles.row}>
                <span className={styles.period}>{t(`items.${id}.period`)}</span>
                <span className={styles.name}>{t(`items.${id}.label`)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}

      <div className={styles.group}>
        <h3 className={styles.label}>{t("educationLabel")}</h3>
        <div className={styles.list}>
          <div className={styles.row}>
            <span className={styles.period}>{t("education.year")}</span>
            <span className={styles.name}>
              {t(`items.${educationId}.label`)}
              <span className={styles.status}>{t("education.status")}</span>
            </span>
          </div>
        </div>
      </div>
    </Section>
  );
}
