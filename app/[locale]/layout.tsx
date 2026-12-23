import type { Metadata } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ThemeProvider } from "next-themes";
import Footer from "@/components/Footer/Footer";
import Header from "@/components/Header/Header";
import PageMask from "@/components/PageMask/PageMask";
import ReloadToTop from "@/components/ReloadToTop";
import { siteUrl } from "@/content/site";
import { routing } from "@/i18n/routing";
import "@/styles/globals.css";

/**
 * 영문. 라틴 글자만 잘라 낸 SUIT 라 한글은 Paperlogy 가 맡는다.
 * SUIT 는 같은 굵기에서 얇아 보여, 400·600·700 자리에 600·700·800 을 넣는다.
 * 900 은 히어로 이름용이다.
 */
const latin = localFont({
  src: [
    { path: "../../fonts/SUIT-600-latin.woff2", weight: "400" },
    { path: "../../fonts/SUIT-700-latin.woff2", weight: "600" },
    { path: "../../fonts/SUIT-800-latin.woff2", weight: "700" },
    { path: "../../fonts/SUIT-900-latin.woff2", weight: "900" },
  ],
  variable: "--font-latin",
  display: "swap",
});

const korean = localFont({
  src: [
    {
      path: "../../fonts/Paperlogy-4Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../fonts/Paperlogy-6SemiBold.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../fonts/Paperlogy-7Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-ko",
  display: "swap",
});

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  const title = t("title");
  const description = t("description");

  // 언어별 주소를 서로 가리켜 검색 엔진이 같은 문서의 번역임을 알게 한다.
  const languages = Object.fromEntries(
    routing.locales.map((id) => [id, `/${id}`]),
  );

  return {
    metadataBase: new URL(siteUrl),
    title,
    description,
    alternates: { canonical: `/${locale}`, languages },
    openGraph: {
      type: "website",
      siteName: "Heo Jae Won",
      url: `/${locale}`,
      locale,
      title,
      description,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html
      lang={locale}
      className={`${latin.variable} ${korean.variable}`}
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider
          attribute="data-theme"
          defaultTheme="system"
          enableSystem
        >
          <NextIntlClientProvider>
            <Header />
            {children}
            <Footer />
            <PageMask />
            <ReloadToTop />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
