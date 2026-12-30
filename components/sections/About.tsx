import { getTranslations } from "next-intl/server";
import CountUp from "@/components/motion/CountUp";
import Section from "@/components/Section/Section";
import AboutSignature from "./AboutSignature";
import styles from "./About.module.css";

export default async function About() {
  const t = await getTranslations("About");
  const [lead, rest] = t.raw("greeting") as [string, string];
  const key = t("greetingKey");
  const [beforeKey, afterKey] = rest.split(key);
  const specs = t.raw("specs") as {
    value: string;
    label: string;
    detail?: string;
  }[];

  return (
    // 섹션 제목 "About"은 스크린리더용으로만 두고, 화면에는 첫 문장부터 보여준다.
    <Section id="about" anchored={false} title={t("title")} hideTitle>
      <h3 className={styles.greeting}>
        <span className={styles.index} aria-hidden="true">
          ABOUT
        </span>
        <span className={`${styles.line} ${styles.lead}`}>
          {lead}
          <AboutSignature />
        </span>
        <span className={styles.line}>
          {beforeKey}
          <span className={styles.key}>{key}</span>
          {afterKey}
        </span>
      </h3>
      <p className={styles.body}>{t("body")}</p>
      <dl className={styles.specs}>
        {specs.map((spec) => (
          <div key={spec.label}>
            <dt>
              <span className={styles.label}>{spec.label}</span>{" "}
              {spec.detail ? (
                <span className={styles.detail}>{spec.detail}</span>
              ) : null}
            </dt>
            <dd>
              <CountUp value={spec.value} unitClassName={styles.unit} />
            </dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
