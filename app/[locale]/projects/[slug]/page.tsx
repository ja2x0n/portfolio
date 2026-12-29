import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Fragment } from "react";
import CloseButton from "@/components/CloseButton/CloseButton";
import HoverButton from "@/components/HoverButton/HoverButton";
import Sequence from "@/components/motion/Sequence";
import panel from "@/components/PageMask/PageMask.module.css";
import ProjectDetailShell, {
  ScrollProgressRing,
} from "@/components/ProjectDetail/ProjectDetailShell";
import { projects } from "@/content/projects";
import { basePath } from "@/content/site";
import { routing } from "@/i18n/routing";
import styles from "./page.module.css";

type Text = { title: string; desc: string };
type LinkItem = { label: string; href: string };
type Stat = { value: string; label: string };

// architecture.webp 의 실제 픽셀 크기
const ARCH_SIZE: Record<string, { width: number; height: number }> = {
  focuson: { width: 4291, height: 2083 },
  capteam: { width: 4291, height: 2354 },
  hanzanhae: { width: 2916, height: 1587 },
};

/** messages 의 ProjectDetail.{slug}. 프로젝트마다 없는 묶음은 화면에서 빠진다. */
type Detail = {
  highlights: Stat[];
  background: string[];
  approach: string;
  intro: string;
  role: Text[];
  roleNote: string;
  screens: Text[];
  screensNote?: string;
  arch: { note: string; alt: string };
  troublesTitle?: string;
  troubles: {
    title: string;
    results?: Stat[];
    problem: string;
    cause?: string;
    fix: string;
    note?: string;
    links?: LinkItem[];
  }[];
  improve?: {
    lead: string;
    items: {
      title: string;
      result: string;
      desc: string;
      links?: LinkItem[];
    }[];
    limit: string;
  };
  ai?: { how: Text[]; casesTitle: string; cases: Text[] };
};

type Props = { params: Promise<{ locale: string; slug: string }> };

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    projects.map((project) => ({ locale, slug: project.slug })),
  );
}

export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const project = projects.find((p) => p.slug === slug);
  if (!project) return {};

  const t = await getTranslations({ locale, namespace: "Projects" });
  return {
    title: project.name,
    description: t(`items.${slug}.summary`),
  };
}

const external = { target: "_blank", rel: "noopener noreferrer" };

function Refs({ items }: { items?: LinkItem[] }) {
  if (!items) return null;
  return (
    <p className={styles.refs}>
      {items.map((link) => (
        <a key={link.href} href={link.href} {...external}>
          {link.label} ↗
        </a>
      ))}
    </p>
  );
}

/** "전 → 후" 는 전을 작게, 후를 크게 보인다. 화살표가 정확히 하나일 때만 나눈다. */
function Value({ text, step }: { text: string; step?: 3 }) {
  const parts = text.split(/\s*→\s*/);
  if (parts.length !== 2) return <span data-step={step}>{text}</span>;
  return (
    <>
      <span className={styles.before}>
        {parts[0]}
        {"\u00a0"}→
      </span>{" "}
      <span data-step={step}>{parts[1]}</span>
    </>
  );
}

/** 양쪽이 모두 수치인 "전 → 후". "3분 뒤 한꺼번에 → …" 처럼 숫자로 시작하는 문장은 빠진다. */
const NUMERIC = /^\d\S*\s*→\s*\d\S*$/;

/** "앱 이미지 30.92 → 1.13MB, 확장 10.27 → 0.43MB" 를 이름과 수치로 나눈다. 모양이 다르면 글 그대로 둔다. */
function parseResult(text: string): Partial<Stat>[] {
  return text.split(/(?<=→[^,、]*)[,、]\s*/).map((part) => {
    const match = part.match(/^(\D.*?)\s*(\d[\d.]*\s*→\s*\d\S*)$/);
    return match ? { label: match[1], value: match[2] } : { value: part };
  });
}

function Case({
  index,
  title,
  links,
  results,
  children,
}: {
  index: number;
  title: string;
  links?: LinkItem[];
  results?: Partial<Stat>[];
  children: React.ReactNode;
}) {
  return (
    <Sequence as="article" className={styles.case} gap={420} start={40}>
      <header className={styles.caseHead} data-step={1}>
        <span className={styles.caseNum}>
          {String(index + 1).padStart(2, "0")}
        </span>
        <h3>{title}</h3>
        <Refs items={links} />
      </header>
      <div className={styles.grid}>
        {results ? (
          <dl className={`${styles.results} ${styles.side}`} data-step={2}>
            {results.map(({ label, value = "" }) => (
              <div key={value}>
                {label ? <dt>{label}</dt> : null}
                <dd data-text={NUMERIC.test(value) ? undefined : ""}>
                  <Value text={value} step={3} />
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className={results ? styles.content : undefined}>{children}</div>
      </div>
    </Sequence>
  );
}

function Rows({ items }: { items: Text[] }) {
  return (
    <ol className={styles.rows}>
      {items.map((item) => (
        <Sequence as="li" key={item.title} data-step={1} start={26}>
          <strong>{item.title}</strong>
          <span>{item.desc}</span>
        </Sequence>
      ))}
    </ol>
  );
}

export default async function ProjectDetailPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  const project = projects.find((p) => p.slug === slug);
  if (!project) notFound();

  const t = await getTranslations("Projects");
  const d = await getTranslations("ProjectDetail");
  const x = d.raw(slug) as Detail;
  const aiSteps = d.raw("aiSteps") as string[];
  const label = (name: string) => d(`labels.${name}`);
  const footer = await getTranslations("Footer");

  const index = projects.indexOf(project);
  const count = projects.length;
  const prevProject = projects[(index - 1 + count) % count];
  const nextProject = projects[(index + 1) % count];
  const arch = `${basePath}/images/projects/${slug}/architecture.webp`;
  const lastShot = project.screens[project.screens.length - 1];

  // 긴 첫 문장은 굵은 큰 글자로 읽기 힘들다.
  const [first, ...rest] = x.background;
  const lead = first.length <= 70;
  const steps = ["problem", "cause", "fix"] as const;

  return (
    <main className={styles.main}>
      <div
        className={`${panel.backdrop} ${styles.backdrop}`}
        data-backdrop-close
      />
      <div
        className={`${panel.panelFrame} ${panel.surface} ${styles.panel}`}
        data-detail-sheet
      >
        <div className={styles.sheetBody} data-sheet-body>
          <CloseButton label={d("back")} />
          {/* data-lenis-prevent: 관성 스크롤이 패널의 휠을 가로채지 않게 한다. */}
          <div
            className={styles.scroll}
            tabIndex={-1}
            data-panel-content
            data-lenis-prevent
          >
            <article className={styles.article}>
              <div className={`${styles.grid} ${styles.head}`}>
                <div className={styles.headMain}>
                  <h1 className={styles.name}>{project.name}</h1>
                  <p className={styles.summary}>{t(`items.${slug}.summary`)}</p>
                  <p className={styles.award}>{t(`items.${slug}.award`)}</p>
                </div>
                <ul className={styles.links}>
                  {project.links.map((link, i) => (
                    <li key={link.href}>
                      <HoverButton
                        href={link.href}
                        variant={i === 0 ? "primary" : "secondary"}
                        size="sm"
                        icon={<ArrowUpRight size={14} />}
                        external
                      >
                        {link.label}
                      </HoverButton>
                    </li>
                  ))}
                </ul>
              </div>

              <dl className={styles.meta} aria-label={label("info")}>
                <div>
                  <dt>{t("period")}</dt>
                  <dd>{project.period}</dd>
                </div>
                <div>
                  <dt>{label("team")}</dt>
                  <dd>
                    {project.team.map((part, i) => {
                      // 직군 안의 "·" 는 항목 구분과 섞이지 않게 "/" 로 바꾼다.
                      const name = part.label.replace(/\s*·\s*/g, "/");
                      return (
                        <Fragment key={part.label}>
                          {i ? "\u00a0· " : null}
                          {part.mine ? (
                            <strong>{name}</strong>
                          ) : (
                            <span>{name}</span>
                          )}
                        </Fragment>
                      );
                    })}
                  </dd>
                </div>
                <div>
                  <dt>{t("role")}</dt>
                  <dd>{t(`items.${slug}.role`)}</dd>
                </div>
                <div>
                  <dt>{t("stack")}</dt>
                  <dd>
                    {project.stack.map((name, i) => (
                      <Fragment key={name}>
                        {i ? "\u00a0· " : null}
                        <span>{name}</span>
                      </Fragment>
                    ))}
                  </dd>
                </div>
              </dl>

              <Image
                className={styles.cover}
                src={project.image}
                alt=""
                width={1600}
                height={900}
                preload
                unoptimized
              />

              <Sequence
                as="dl"
                gap={220}
                start={20}
                className={styles.stats}
                aria-label={label("highlights")}
              >
                {x.highlights.map((stat, i) => (
                  <div key={stat.label} data-step={i + 1}>
                    <dt>{stat.label}</dt>
                    <dd>
                      <Value text={stat.value} />
                    </dd>
                  </div>
                ))}
              </Sequence>

              <Sequence
                as="section"
                gap={520}
                start={35}
                className={`${styles.section} ${styles.grid}`}
              >
                <div className={styles.side} data-step={1}>
                  <h2 className={styles.heading}>{d("sections.background")}</h2>
                </div>
                <div className={styles.content}>
                  <div className={styles.callout} data-step={1}>
                    {lead ? <p className={styles.lead}>{first}</p> : null}
                    {(lead ? rest : x.background).map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                  </div>
                  <div className={styles.service} data-step={2}>
                    <h3>{label("approach")}</h3>
                    <p>{x.approach}</p>
                  </div>
                  <div className={styles.service} data-step={3}>
                    <h3>{label("service")}</h3>
                    <p>{x.intro}</p>
                  </div>
                </div>
              </Sequence>

              <section className={`${styles.section} ${styles.grid}`}>
                <Sequence data-step={1} className={styles.side}>
                  <h2 className={styles.heading}>{d("sections.role")}</h2>
                  <p className={styles.note}>{x.roleNote}</p>
                </Sequence>
                <div className={styles.content}>
                  <Rows items={x.role} />
                </div>
              </section>

              <section className={styles.section}>
                <Sequence as="h2" data-step={1} className={styles.heading}>
                  {d("sections.screens")}
                </Sequence>
                <ul
                  className={styles.shots}
                  style={
                    {
                      "--shot": `${lastShot.width} / ${lastShot.height}`,
                    } as React.CSSProperties
                  }
                >
                  {project.screens.map((shot, i) => (
                    <Sequence as="li" key={shot.src} data-step={1} start={24}>
                      <figure>
                        <Image
                          src={shot.src}
                          alt={x.screens[i].title}
                          width={shot.width}
                          height={shot.height}
                          unoptimized
                        />
                        <figcaption>
                          <strong>{x.screens[i].title}</strong>
                          <span>{x.screens[i].desc}</span>
                        </figcaption>
                      </figure>
                    </Sequence>
                  ))}
                </ul>
                {x.screensNote ? (
                  <p className={styles.note}>{x.screensNote}</p>
                ) : null}
              </section>

              <Sequence
                as="section"
                gap={420}
                start={35}
                className={styles.section}
              >
                <div className={styles.grid} data-step={1}>
                  <div className={styles.side}>
                    <h2 className={styles.heading}>
                      {d("sections.architecture")}
                    </h2>
                  </div>
                  <div className={styles.content}>
                    <p>{x.arch.note}</p>
                  </div>
                </div>
                <a
                  className={styles.arch}
                  data-no-scrub
                  data-step={2}
                  href={arch}
                  {...external}
                >
                  <span className={styles.archBox}>
                    <Image
                      src={arch}
                      alt={x.arch.alt}
                      {...ARCH_SIZE[slug]}
                      unoptimized
                    />
                  </span>
                  <span className={styles.archZoom}>{label("zoom")} ↗</span>
                </a>
              </Sequence>

              <section className={styles.section}>
                <Sequence as="h2" data-step={1} className={styles.heading}>
                  {x.troublesTitle ?? d("sections.troubles")}
                </Sequence>
                {x.troubles.map((item, i) => {
                  // 수치 상자가 없으면 빈 박자가 생기지 않게 당긴다.
                  const last = item.results ? 3 : 2;
                  return (
                    <Case
                      key={item.title}
                      index={i}
                      title={item.title}
                      links={item.links}
                      results={item.results}
                    >
                      <dl className={styles.steps}>
                        {steps.map((name) =>
                          item[name] ? (
                            <div
                              key={name}
                              data-step={name === "fix" ? last : 1}
                            >
                              <dt>{label(name)}</dt>
                              <dd>{item[name]}</dd>
                            </div>
                          ) : null,
                        )}
                      </dl>
                      {item.note ? (
                        <p className={styles.note} data-step={last}>
                          {item.note}
                        </p>
                      ) : null}
                    </Case>
                  );
                })}
              </section>

              {x.improve ? (
                <section className={styles.section}>
                  <Sequence as="h2" data-step={1} className={styles.heading}>
                    {d("sections.improve")}
                  </Sequence>
                  <Sequence as="p" data-step={1} className={styles.intro}>
                    {x.improve.lead}
                  </Sequence>
                  {x.improve.items.map((item, i) => (
                    <Case
                      key={item.title}
                      index={i}
                      title={item.title}
                      links={item.links}
                      results={parseResult(item.result)}
                    >
                      <p data-step={3}>{item.desc}</p>
                    </Case>
                  ))}
                  <p className={styles.note}>
                    {label("limit")}: {x.improve.limit}
                  </p>
                </section>
              ) : null}

              {x.ai ? (
                <section className={styles.section}>
                  <Sequence as="h2" data-step={1} className={styles.heading}>
                    {d("sections.ai")}
                  </Sequence>
                  <Sequence
                    as="ol"
                    gap={320}
                    start={28}
                    className={styles.flow}
                  >
                    {x.ai.how.map((step, i) => (
                      <li key={step.title} data-step={i + 1}>
                        <strong>{aiSteps[i]}</strong>
                        <em>{step.title}</em>
                        <span>{step.desc}</span>
                      </li>
                    ))}
                  </Sequence>
                  <div className={`${styles.grid} ${styles.flaws}`}>
                    <Sequence data-step={1} className={styles.side}>
                      <h3>{x.ai.casesTitle}</h3>
                    </Sequence>
                    <div className={styles.content}>
                      <Rows items={x.ai.cases} />
                    </div>
                  </div>
                </section>
              ) : null}

              <nav className={styles.bottom} aria-label={d("nav")}>
                <HoverButton
                  href="/#projects"
                  variant="secondary"
                  size="sm"
                  icon={<ArrowLeft size={16} />}
                  iconFirst
                  data-close
                >
                  {d("back")}
                </HoverButton>
                <div>
                  <HoverButton
                    href={`/projects/${prevProject.slug}`}
                    variant="secondary"
                    size="sm"
                    icon={<ArrowLeft size={16} />}
                    iconFirst
                    data-project-switch="prev"
                    aria-label={`${t("prev")}: ${prevProject.name}`}
                  >
                    {prevProject.name}
                  </HoverButton>
                  <HoverButton
                    href={`/projects/${nextProject.slug}`}
                    variant="secondary"
                    size="sm"
                    icon={<ArrowRight size={16} />}
                    data-project-switch="next"
                    aria-label={`${t("next")}: ${nextProject.name}`}
                  >
                    {nextProject.name}
                  </HoverButton>
                </div>
              </nav>
            </article>
            {/* 링은 첫 자식인 article 의 높이를 본다. 순서를 바꾸지 않는다. */}
            <div className={styles.progress}>
              <ScrollProgressRing
                currentIndex={index}
                total={count}
                topLabel={footer("top")}
              />
            </div>
          </div>
        </div>
      </div>
      <ProjectDetailShell
        prev={{ slug: prevProject.slug, name: prevProject.name }}
        next={{ slug: nextProject.slug, name: nextProject.name }}
        prevLabel={t("prev")}
        nextLabel={t("next")}
      />
    </main>
  );
}
