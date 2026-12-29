import Image from "next/image";
import Reveal from "@/components/Reveal/Reveal";
import { Link } from "@/i18n/navigation";
import styles from "./ProjectList.module.css";

type Item = {
  slug: string;
  name: string;
  image: string;
  summary: string;
  role: string;
  /** 상세의 주요 성과 중 첫 항목 */
  highlight: { value: string; label: string };
};

/** "전 → 후" 는 전을 작게 보인다. 줄은 화살표 뒤에서만 바뀐다. */
function Value({ text }: { text: string }) {
  const [before, after] = text.split(/\s*→\s*/);
  if (!after) return text;
  return (
    <>
      <span className={styles.before}>{before} →</span> {after}
    </>
  );
}

/** 커버와 글이 좌우로 엇갈리는 목록. 링크 하나가 줄 전체를 덮어 커버를 눌러도 열린다. */
export default function ProjectList({
  items,
  viewDetail,
}: {
  items: Item[];
  viewDetail: string;
}) {
  return (
    <div className={styles.list}>
      {items.map((item, i) => (
        <article key={item.slug} className={styles.row}>
          {/* PageMask 가 이 자리와 이미지 비율을 재서 상세를 열고 닫는다. */}
          <div className={styles.visual} data-card-slug={item.slug}>
            {/* 원본 그대로 내보낸다. 글자가 든 화면은 다시 압축하면 흐려진다. */}
            <Image src={item.image} alt="" fill unoptimized draggable={false} />
          </div>
          <div>
            <Reveal>
              <p className={styles.number}>{String(i + 1).padStart(2, "0")}</p>
              <h3 className={styles.name} data-project={item.slug}>
                {item.name}
              </h3>
              <p className={styles.summary}>{item.summary}</p>
              <dl className={styles.fact}>
                <div>
                  <dt>{item.highlight.label}</dt>
                  <dd>
                    <Value text={item.highlight.value} />
                  </dd>
                </div>
              </dl>
              <p className={styles.role}>{item.role}</p>
            </Reveal>
            {/* Reveal 안에 두면 transform 이 ::after 의 기준이 되어 줄을 덮지 못한다. */}
            <Link
              href={`/projects/${item.slug}`}
              className={styles.go}
              aria-label={`${viewDetail} — ${item.name}`}
              data-mask
            >
              <span className={styles.goText}>{viewDetail} →</span>
            </Link>
          </div>
        </article>
      ))}
    </div>
  );
}
