import { getTranslations } from "next-intl/server";
import Sequence from "@/components/motion/Sequence";
import Section from "@/components/Section/Section";
import { Link } from "@/i18n/navigation";
import styles from "./Values.module.css";

type Row = {
  slug: string;
  /** text 는 수치가 아닌 전후 비교라 글자를 작게 둔다. */
  kind: "number" | "text";
  title: string;
  method: string;
  from: string;
  to: string;
  meta: string;
};

export default async function Values() {
  const t = await getTranslations("Values");
  const p = await getTranslations("Projects");
  const headline = t.raw("headline") as string[];
  const rows = t.raw("rows") as Row[];

  return (
    // 섹션 제목 "Values"는 스크린리더용으로 두고, 화면에는 헤드라인을 보여준다.
    <Section id="values" title={t("title")} hideTitle>
      <h3 className={styles.headline}>
        {/* 줄바꿈은 문구가 정한다. */}
        {headline.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </h3>

      <ol className={styles.ledger}>
        {rows.map((row) => (
          // 같은 프로젝트가 두 줄에 나오므로 slug 는 key 가 될 수 없다.
          <Sequence as="li" key={row.title} gap={360} start={8}>
            <Link
              href={`/projects/${row.slug}`}
              className={styles.entry}
              data-kind={row.kind}
              data-mask
              data-cursor-logo={row.slug}
            >
              <span className={styles.text} data-step={1}>
                <span className={styles.title}>{row.title}</span>{" "}
                <span className={styles.method}>{row.method}</span>
              </span>{" "}
              <span className={styles.metric}>
                <span className={styles.value}>
                  <span className={styles.from} data-step={2}>
                    {row.from} →
                  </span>{" "}
                  <span data-step={3}>{row.to}</span>
                </span>{" "}
                <span className={styles.meta} data-step={3}>
                  {row.meta}
                </span>
              </span>{" "}
              <span className={styles.go} data-step={4}>
                {p("viewDetail")} →
              </span>
            </Link>
          </Sequence>
        ))}
      </ol>
    </Section>
  );
}
