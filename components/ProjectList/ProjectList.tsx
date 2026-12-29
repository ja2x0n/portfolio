import Reveal from "@/components/Reveal/Reveal";
import { Link } from "@/i18n/navigation";
import ProjectThumbSlider, { type ThumbSlide } from "./ProjectThumbSlider";
import styles from "./ProjectList.module.css";

type Item = {
  slug: string;
  name: string;
  slides: ThumbSlide[];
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
  prevSlide,
  nextSlide,
}: {
  items: Item[];
  viewDetail: string;
  prevSlide: string;
  nextSlide: string;
}) {
  return (
    <div className={styles.list}>
      {items.map((item, i) => (
        <article key={item.slug} className={styles.row}>
          <ProjectThumbSlider
            slug={item.slug}
            slides={item.slides}
            prevLabel={prevSlide}
            nextLabel={nextSlide}
          />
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
