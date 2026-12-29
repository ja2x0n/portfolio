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

type LinkItem = { label: string; href: string };
type Stat = { value: string; label: string };
type RoleItem = { title: string; desc: string; tag?: string };
type StepPair = { label: string; text: string };
type ProblemPair = {
  problem: string;
  problemDesc: string;
  solution: string;
  solutionDesc: string;
};
type ServiceLine = { label: string; desc: string };
type ArchFlowStep = {
  title: string;
  desc: string;
  owner?: string;
  mine?: boolean;
};
type ArchFlowGroup = {
  label: string;
  steps: { title: string; desc: string }[];
};
type ArchReason = {
  decision: string;
  reason: string;
  alternative?: string;
};
type TimelineItem = { date: string; title: string; desc: string };
type CaseItem = {
  title: string;
  results?: Stat[];
  steps: StepPair[];
  note?: string;
  links?: LinkItem[];
};

// architecture.webp 의 실제 픽셀 크기
const ARCH_SIZE: Record<string, { width: number; height: number }> = {
  focuson: { width: 4291, height: 2083 },
  capteam: { width: 4291, height: 2354 },
  hanzanhae: { width: 2916, height: 1587 },
};

/** messages 의 ProjectDetail.{slug}. 프로젝트마다 없는 묶음은 화면에서 빠진다. */
type Detail = {
  period?: string;
  highlights: Stat[];
  problemLead: string;
  problemContext: string;
  problemMetrics?: Stat[];
  problemPairs: ProblemPair[];
  serviceLead: string;
  serviceItems: ServiceLine[];
  role: RoleItem[];
  roleNote: string;
  screens: { title: string; desc: string }[];
  screensNote?: string;
  screensExtra?: { title: string; items: Stat[]; note?: string };
  arch: {
    note: string;
    alt: string;
    flowTitle: string;
    flow?: ArchFlowStep[];
    flowGroups?: ArchFlowGroup[];
    reasonsTitle: string;
    reasons: ArchReason[];
  };
  troublesTitle?: string;
  troubles?: CaseItem[];
  improveTitle?: string;
  improve?: {
    lead: string;
    timeline?: TimelineItem[];
    items: CaseItem[];
    feedbackTitle?: string;
    feedback?: { label: string; desc: string }[];
    limit?: string;
  };
  ai: {
    title: string;
    lead?: string;
    steps: string[];
    how: { title: string; desc: string }[];
    casesTitle: string;
    cases: CaseItem[];
  };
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

/** 배열 순서대로 등장. Sequence.module.css 의 마지막 단계가 6 이다. */
const stepOf = (i: number) => Math.min(i + 1, 6);

const num = (i: number) => String(i + 1).padStart(2, "0");

function Case({ index, item }: { index: number; item: CaseItem }) {
  const { title, links, results, steps, note } = item;
  // 수치 상자가 없으면 빈 박자가 생기지 않게 당긴다.
  const last = results ? 3 : 2;
  return (
    <Sequence as="article" className={styles.case} gap={420} start={40}>
      <header className={styles.caseHead} data-step={1}>
        <span className={styles.caseNum}>{num(index)}</span>
        <h3>{title}</h3>
        <Refs items={links} />
      </header>
      <div className={styles.grid}>
        {results ? (
          <dl className={`${styles.results} ${styles.side}`} data-step={2}>
            {results.map(({ label, value }) => (
              <div key={`${label ?? ""}-${value}`}>
                {label ? <dt>{label}</dt> : null}
                <dd data-text={NUMERIC.test(value) ? undefined : ""}>
                  <Value text={value} step={3} />
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className={results ? styles.content : undefined}>
          <dl className={styles.steps}>
            {steps.map((step, i) => (
              <div key={step.label} data-step={i ? last : 1}>
                <dt>{step.label}</dt>
                <dd>{step.text}</dd>
              </div>
            ))}
          </dl>
          {note ? (
            <p className={styles.note} data-step={last}>
              {note}
            </p>
          ) : null}
        </div>
      </div>
    </Sequence>
  );
}

function Rows({ items }: { items: RoleItem[] }) {
  return (
    <ol className={styles.rows}>
      {items.map((item) => (
        <Sequence as="li" key={item.title} data-step={1} start={26}>
          <div className={styles.rowHead}>
            <strong>{item.title}</strong>
            {item.tag ? (
              <span className={styles.roleTag}>{item.tag}</span>
            ) : null}
          </div>
          <span className={styles.rowDesc}>{item.desc}</span>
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
  const label = (name: string) => d(`labels.${name}`);
  const footer = await getTranslations("Footer");

  const index = projects.indexOf(project);
  const count = projects.length;
  const prevProject = projects[(index - 1 + count) % count];
  const nextProject = projects[(index + 1) % count];
  const arch = `${basePath}/images/projects/${slug}/architecture.webp`;
  const lastShot = project.screens[project.screens.length - 1];

  const { flow, flowGroups, reasons } = x.arch;
  const hasAlternative = reasons.some((item) => item.alternative);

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
                  <dd>{x.period ?? project.period}</dd>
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
                gap={420}
                start={28}
                className={styles.section}
              >
                <div className={styles.grid}>
                  <div className={styles.side} data-step={1}>
                    <h2 className={styles.heading}>
                      {d("sections.background")}
                    </h2>
                  </div>
                  <div className={styles.content}>
                    <div className={styles.stack} data-step={1}>
                      <p className={styles.lead}>{x.problemLead}</p>
                      <p>{x.problemContext}</p>
                      {x.problemMetrics ? (
                        <dl className={styles.metrics}>
                          {x.problemMetrics.map((stat) => (
                            <div key={stat.label}>
                              <dt>{stat.label}</dt>
                              <dd>
                                <Value text={stat.value} />
                              </dd>
                            </div>
                          ))}
                        </dl>
                      ) : null}
                    </div>
                  </div>
                </div>
                <div className={styles.pairs} data-step={2}>
                  <div className={styles.pairHead} aria-hidden="true">
                    <span>{label("problemHeading")}</span>
                    <span>{label("solutionHeading")}</span>
                  </div>
                  <ol>
                    {x.problemPairs.map((pair, i) => (
                      <li key={pair.problem}>
                        <span className={styles.pairNum}>{num(i)}</span>
                        <div className={styles.cell}>
                          <span className={styles.cellLabel}>
                            {label("problemHeading")}
                          </span>
                          <strong>{pair.problem}</strong>
                          <span>{pair.problemDesc}</span>
                        </div>
                        <span className={styles.pairArrow} aria-hidden="true">
                          →
                        </span>
                        <div className={styles.cell}>
                          <span className={styles.cellLabel}>
                            {label("solutionHeading")}
                          </span>
                          <strong>{pair.solution}</strong>
                          <span>{pair.solutionDesc}</span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className={styles.service} data-step={3}>
                  <h3>{label("service")}</h3>
                  <p>{x.serviceLead}</p>
                  <dl className={styles.serviceList}>
                    {x.serviceItems.map((item) => (
                      <div key={item.label}>
                        <dt>{item.label}</dt>
                        <dd>{item.desc}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </Sequence>

              <section className={styles.section}>
                <Sequence data-step={1} className={styles.roleHead}>
                  <h2 className={styles.heading}>{d("sections.role")}</h2>
                  <p className={styles.note}>{x.roleNote}</p>
                </Sequence>
                <Rows items={x.role} />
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
                {x.screensExtra ? (
                  <Sequence data-step={1} className={styles.extra}>
                    <h3>{x.screensExtra.title}</h3>
                    <dl className={styles.extraStats}>
                      {x.screensExtra.items.map((stat) => (
                        <div key={stat.label}>
                          <dt>{stat.label}</dt>
                          <dd>{stat.value}</dd>
                        </div>
                      ))}
                    </dl>
                    {x.screensExtra.note ? (
                      <p className={styles.note}>{x.screensExtra.note}</p>
                    ) : null}
                  </Sequence>
                ) : null}
              </section>

              <section className={styles.section}>
                <Sequence gap={360} start={30}>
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

                <Sequence gap={260} start={26} className={styles.archBlock}>
                  <h3 className={styles.subheading} data-step={1}>
                    {x.arch.flowTitle}
                  </h3>
                  {flow ? (
                    <ol
                      className={`${styles.archFlow} ${
                        flow.length > 4 ? styles.cols3 : styles.cols4
                      }`}
                    >
                      {flow.map((step, i) => (
                        <li key={step.title} data-step={stepOf(i)}>
                          <p className={styles.archNum}>
                            {num(i)}
                            {step.owner ? (
                              <span
                                className={
                                  step.mine
                                    ? styles.ownerMine
                                    : styles.ownerTeam
                                }
                              >
                                {step.owner}
                              </span>
                            ) : null}
                          </p>
                          <strong>{step.title}</strong>
                          <span>{step.desc}</span>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                  {flowGroups?.map((group, g) => (
                    <div
                      key={group.label}
                      className={styles.archGroup}
                      data-step={stepOf(g + 1)}
                    >
                      <h4>{group.label}</h4>
                      <ol className={`${styles.archFlow} ${styles.cols5}`}>
                        {group.steps.map((step, i) => (
                          <li key={step.title}>
                            <p className={styles.archNum}>{num(i)}</p>
                            <strong>{step.title}</strong>
                            <span>{step.desc}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </Sequence>

                <Sequence gap={220} start={26} className={styles.archBlock}>
                  <h3 className={styles.subheading} data-step={1}>
                    {x.arch.reasonsTitle}
                  </h3>
                  <div
                    className={`${styles.reasons} ${
                      hasAlternative ? styles.reasons3 : ""
                    }`}
                    data-step={2}
                  >
                    <div className={styles.reasonHead} aria-hidden="true">
                      <span>{label("decision")}</span>
                      <span>{label("reason")}</span>
                      {hasAlternative ? (
                        <span>{label("alternative")}</span>
                      ) : null}
                    </div>
                    <ul>
                      {reasons.map((item) => (
                        <li key={item.decision}>
                          <div className={styles.cell}>
                            <span className={styles.srOnly}>
                              {label("decision")}
                            </span>
                            <strong>{item.decision}</strong>
                          </div>
                          <div className={styles.cell}>
                            <span className={styles.srOnly}>
                              {label("reason")}
                            </span>
                            <span>{item.reason}</span>
                          </div>
                          {item.alternative ? (
                            <div className={styles.cell}>
                              <span className={styles.cellLabel}>
                                {label("alternative")}
                              </span>
                              <span>{item.alternative}</span>
                            </div>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Sequence>
              </section>

              {x.troubles?.length ? (
                <section className={styles.section}>
                  <Sequence as="h2" data-step={1} className={styles.heading}>
                    {x.troublesTitle ?? d("sections.troubles")}
                  </Sequence>
                  {x.troubles.map((item, i) => (
                    <Case key={item.title} index={i} item={item} />
                  ))}
                </section>
              ) : null}

              {x.improve ? (
                <section className={styles.section}>
                  <Sequence as="h2" data-step={1} className={styles.heading}>
                    {x.improveTitle ?? d("sections.improve")}
                  </Sequence>
                  <Sequence as="p" data-step={1} className={styles.intro}>
                    {x.improve.lead}
                  </Sequence>
                  {x.improve.timeline ? (
                    <Sequence
                      as="ol"
                      gap={180}
                      start={26}
                      className={styles.timeline}
                    >
                      {x.improve.timeline.map((item, i) => (
                        <li key={item.date} data-step={stepOf(i)}>
                          <p className={styles.date}>{item.date}</p>
                          <div className={styles.cell}>
                            <strong>{item.title}</strong>
                            <span className={styles.rowDesc}>{item.desc}</span>
                          </div>
                        </li>
                      ))}
                    </Sequence>
                  ) : null}
                  <div>
                    {x.improve.items.map((item, i) => (
                      <Case key={item.title} index={i} item={item} />
                    ))}
                  </div>
                  {x.improve.feedback ? (
                    <Sequence data-step={1} className={styles.extra}>
                      <h3>{x.improve.feedbackTitle}</h3>
                      <dl className={styles.feedback}>
                        {x.improve.feedback.map((item) => (
                          <div key={item.label}>
                            <dt>{item.label}</dt>
                            <dd>{item.desc}</dd>
                          </div>
                        ))}
                      </dl>
                    </Sequence>
                  ) : null}
                  {x.improve.limit ? (
                    <p className={styles.note}>
                      {label("limit")}: {x.improve.limit}
                    </p>
                  ) : null}
                </section>
              ) : null}

              <section className={styles.section}>
                <Sequence as="h2" data-step={1} className={styles.heading}>
                  {x.ai.title}
                </Sequence>
                {x.ai.lead ? (
                  <Sequence as="p" data-step={1} className={styles.intro}>
                    {x.ai.lead}
                  </Sequence>
                ) : null}
                <Sequence as="ol" gap={320} start={28} className={styles.flow}>
                  {x.ai.how.map((step, i) => (
                    <li key={step.title} data-step={stepOf(i)}>
                      <strong>{x.ai.steps[i]}</strong>
                      <em>{step.title}</em>
                      <span>{step.desc}</span>
                    </li>
                  ))}
                </Sequence>
                <div className={styles.flaws}>
                  <Sequence data-step={1}>
                    <h3 className={styles.subheading}>{x.ai.casesTitle}</h3>
                  </Sequence>
                  <div>
                    {x.ai.cases.map((item, i) => (
                      <Case key={item.title} index={i} item={item} />
                    ))}
                  </div>
                </div>
              </section>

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
