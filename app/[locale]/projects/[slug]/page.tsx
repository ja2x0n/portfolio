import { ArrowLeft, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import HoverButton from "@/components/HoverButton/HoverButton";
import Reveal from "@/components/Reveal/Reveal";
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

function Block({
  title,
  wide,
  children,
}: {
  title: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Reveal>
      <section
        className={wide ? `${styles.section} ${styles.wide}` : styles.section}
      >
        <h2 className={styles.title}>{title}</h2>
        <div className={styles.body}>{children}</div>
      </section>
    </Reveal>
  );
}

function Links({ items }: { items?: LinkItem[] }) {
  if (!items) return null;
  return (
    <p className={styles.refs}>
      {items.map((link) => (
        <a
          key={link.href}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {link.label} ↗
        </a>
      ))}
    </p>
  );
}

/** "전 → 후" 는 전을 작게, 후를 크게 보인다. 줄은 화살표 뒤에서만 바뀐다. */
function Value({ text }: { text: string }) {
  const [before, after] = text.split(/\s→\s/);
  if (!after) return <span>{text}</span>;
  return (
    <>
      <span className={styles.before}>
        {before}
        {"\u00a0"}→
      </span>{" "}
      <span>{after}</span>
    </>
  );
}

function Stats({ items }: { items: Stat[] }) {
  return (
    <dl className={styles.stats}>
      {items.map((stat) => (
        <div key={stat.label}>
          <dt>{stat.label}</dt>
          <dd>
            <Value text={stat.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Rows({ items }: { items: Text[] }) {
  return (
    <ul className={styles.rows}>
      {items.map((item) => (
        <li key={item.title}>
          <strong>{item.title}</strong>
          <span>{item.desc}</span>
        </li>
      ))}
    </ul>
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
  const next = (name: string) => d(`labels.${name}`);

  return (
    <main className={styles.main} data-project={slug}>
      <article className={styles.article}>
        <HoverButton
          href="/#projects"
          variant="ghost"
          icon={<ArrowLeft size={16} />}
          iconFirst
        >
          {d("back")}
        </HoverButton>

        <header className={styles.hero}>
          <h1 className={styles.name}>{project.name}</h1>
          <p className={styles.summary}>{t(`items.${slug}.summary`)}</p>
          <p className={styles.award}>{t(`items.${slug}.award`)}</p>
          <ul className={styles.links}>
            {project.links.map((link) => (
              <li key={link.href}>
                <HoverButton
                  href={link.href}
                  variant="secondary"
                  icon={<ArrowUpRight size={18} />}
                  external
                >
                  {link.label}
                </HoverButton>
              </li>
            ))}
          </ul>
          <dl className={styles.highlights} aria-label={next("highlights")}>
            {x.highlights.map((stat) => (
              <div key={stat.label}>
                <dt>{stat.label}</dt>
                <dd>{stat.value}</dd>
              </div>
            ))}
          </dl>
          <Image
            className={styles.cover}
            src={project.image}
            alt=""
            width={1600}
            height={1000}
            priority
            unoptimized
          />
        </header>

        <section aria-label={next("info")}>
          <dl className={styles.meta}>
            <div>
              <dt>{t("period")}</dt>
              <dd>{project.period}</dd>
            </div>
            <div>
              <dt>{next("team")}</dt>
              <dd className={styles.team}>
                {project.team.map((part) => (
                  <span key={part.label} data-mine={part.mine}>
                    {part.label}
                  </span>
                ))}
              </dd>
            </div>
            <div>
              <dt>{t("role")}</dt>
              <dd>{t(`items.${slug}.role`)}</dd>
            </div>
            <div>
              <dt>{t("stack")}</dt>
              <dd>{project.stack.join("\u00a0· ")}</dd>
            </div>
          </dl>
        </section>

        <Block title={d("sections.background")}>
          {x.background.map((line) => (
            <p key={line} className={styles.lead}>
              {line}
            </p>
          ))}
          <p>{x.intro}</p>
        </Block>

        <Block title={d("sections.role")}>
          <Rows items={x.role} />
          <p className={styles.note}>{x.roleNote}</p>
        </Block>

        <Block title={d("sections.screens")}>
          <ul className={styles.screens} data-slug={slug}>
            {project.screens.map((shot, i) => (
              <li key={shot.src}>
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
              </li>
            ))}
          </ul>
          {x.screensNote ? (
            <p className={styles.note}>{x.screensNote}</p>
          ) : null}
        </Block>

        <Block title={d("sections.architecture")} wide>
          <p>{x.arch.note}</p>
          <a
            className={styles.diagram}
            href={`${basePath}/images/projects/${slug}/architecture.webp`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Image
              src={`${basePath}/images/projects/${slug}/architecture.webp`}
              alt={x.arch.alt}
              {...ARCH_SIZE[slug]}
              unoptimized
            />
            <span>{next("zoom")} ↗</span>
          </a>
        </Block>

        <Block title={x.troublesTitle ?? d("sections.troubles")}>
          {x.troubles.map((item) => (
            <div key={item.title} className={styles.trouble}>
              <h3>{item.title}</h3>
              {item.results ? <Stats items={item.results} /> : null}
              <dl className={styles.story}>
                <div>
                  <dt>{next("problem")}</dt>
                  <dd>{item.problem}</dd>
                </div>
                {item.cause ? (
                  <div>
                    <dt>{next("cause")}</dt>
                    <dd>{item.cause}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>{next("fix")}</dt>
                  <dd>{item.fix}</dd>
                </div>
              </dl>
              {item.note ? <p className={styles.note}>{item.note}</p> : null}
              <Links items={item.links} />
            </div>
          ))}
        </Block>

        {x.improve ? (
          <Block title={d("sections.improve")}>
            <p>{x.improve.lead}</p>
            {x.improve.items.map((item) => (
              <div key={item.title} className={styles.trouble}>
                <h3>{item.title}</h3>
                <p className={styles.result}>{item.result}</p>
                <p>{item.desc}</p>
                <Links items={item.links} />
              </div>
            ))}
            <p className={styles.note}>
              {next("limit")}: {x.improve.limit}
            </p>
          </Block>
        ) : null}

        {x.ai ? (
          <Block title={d("sections.ai")}>
            <Rows items={x.ai.how} />
            <h3 className={styles.subtitle}>{x.ai.casesTitle}</h3>
            <Rows items={x.ai.cases} />
          </Block>
        ) : null}
      </article>

      <nav className={styles.bottom} aria-label={d("nav")}>
        <HoverButton
          href="/#projects"
          variant="ghost"
          icon={<ArrowLeft size={16} />}
          iconFirst
        >
          {d("back")}
        </HoverButton>
      </nav>
    </main>
  );
}
