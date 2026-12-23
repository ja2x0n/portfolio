import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Reveal from "@/components/Reveal/Reveal";
import { Link } from "@/i18n/navigation";
import styles from "./ProjectList.module.css";

type Item = {
  slug: string;
  name: string;
  summary: string;
  image: string;
  period?: string;
  stack?: string[];
};

type Labels = { viewDetail: string };

/** 프로젝트 목록. 서버에서 그리고, 움직임은 CSS가 맡는다. */
export default function ProjectList({
  items,
  labels,
}: {
  items: Item[];
  labels: Labels;
}) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item.slug} data-project={item.slug}>
          <Reveal>
            <Link
              href={`/projects/${item.slug}`}
              className={styles.row}
              data-mask
            >
              <div className={styles.cover}>
                {/* 원본 그대로 내보낸다. 글자가 든 화면은 다시 압축하면 흐려진다. */}
                <Image src={item.image} alt="" fill unoptimized />
              </div>

              <div className={styles.body}>
                <h3 className={styles.name}>{item.name}</h3>
                <p className={styles.summary}>{item.summary}</p>
                {item.stack?.length ? (
                  <p className={styles.stack}>{item.stack.join("\u00a0· ")}</p>
                ) : null}
                {item.period ? (
                  <p className={styles.period}>{item.period}</p>
                ) : null}
                <span className={styles.go}>
                  {labels.viewDetail}
                  <ArrowRight
                    className={styles.arrow}
                    size={16}
                    aria-hidden="true"
                  />
                </span>
              </div>
            </Link>
          </Reveal>
        </li>
      ))}
    </ul>
  );
}
