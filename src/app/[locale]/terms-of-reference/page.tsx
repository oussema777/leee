import Image from "next/image";
import { ArrowDown, ArrowRight, CalendarDays, Clock3 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buildPageMetadata } from "@/lib/metadata";
import { deadline, isOpen, torCalls, type TermsOfReference, type TorLocale } from "@/lib/terms-of-reference";
import styles from "./tor.module.css";

type Props = { params: Promise<{ locale: TorLocale }> };

const text = {
  en: {
    title: "Terms of Reference",
    seoTitle: "Terms of Reference and Consultancy Opportunities",
    intro: "Explore consultancy opportunities with The LEE Experience. Read the scope of work, check the requirements and find out how to submit a proposal.",
    jump: "Browse opportunities", open: "Open calls", closed: "Past calls",
    empty: "There are currently no open calls. New opportunities will appear here.",
    read: "Read terms of reference", due: "Deadline", days: "working days",
    photo: "Two participants in conversation during a LEE mentoring session",
  },
  ar: {
    title: "الشروط المرجعية",
    seoTitle: "الشروط المرجعية والفرص الاستشارية",
    intro: "اكتشف الفرص الاستشارية لدى The LEE Experience. اطّلع على نطاق العمل ومتطلبات كل مهمة وطريقة تقديم عرضك.",
    jump: "تصفّح الفرص", open: "فرص مفتوحة", closed: "فرص سابقة",
    empty: "لا توجد فرص مفتوحة حالياً. ستُضاف الفرص الجديدة هنا عند الإعلان عنها.",
    read: "اقرأ الشروط المرجعية", due: "آخر موعد", days: "يوم عمل",
    photo: "مشاركان يتحدثان خلال جلسة توجيه لدى The LEE Experience",
  },
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return buildPageMetadata({
    title: text[locale].seoTitle, description: text[locale].intro, locale,
    path: "terms-of-reference", ogImage: `/images/tor/tor-cover-${locale}.jpg`,
  });
}

function CallList({ calls, locale }: { calls: TermsOfReference[]; locale: TorLocale }) {
  const t = text[locale];
  const programmes = [...new Set(calls.map(call => call.programme))];
  return programmes.map(programme => (
    <section key={programme.name.en} className={styles.programme}>
      <div className={styles.programmeHead}>
        <div>
          <h3>{programme.name[locale]}</h3>
          <p>{programme.location[locale]}</p>
        </div>
        {programme.logos && <div className={styles.logos}>
          {programme.logos.map(logo => <img key={logo.src} src={logo.src} alt={logo.alt} />)}
        </div>}
      </div>
      <p className={styles.programmeIntro}>{programme.background[locale]}</p>
      <div className={styles.cards}>
        {calls.filter(call => call.programme === programme).map(call => (
          <article key={call.slug} className={styles.card}>
            <h4>{call.title[locale]}</h4>
            <p>{call.summary[locale]}</p>
            <div className={styles.cardFoot}>
              <div className={styles.fact}><Clock3 aria-hidden="true" /> {call.days.toLocaleString(locale)} {t.days}</div>
              <div className={styles.fact}><CalendarDays aria-hidden="true" /> {t.due} <time dateTime={call.closesAt}>{deadline(call, locale)}</time></div>
              <Link href={`/terms-of-reference/${call.slug}`} className={styles.cardLink} aria-label={`${t.read} · ${call.title[locale]}`}>
                {t.read} <ArrowRight aria-hidden="true" className={styles.arrow} />
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  ));
}

export default async function TorHub({ params }: Props) {
  const { locale } = await params;
  const t = text[locale];
  const now = Date.now();
  const open = torCalls.filter(call => isOpen(call, now)).sort((a, b) => Date.parse(a.closesAt) - Date.parse(b.closesAt));
  const closed = torCalls.filter(call => !isOpen(call, now)).sort((a, b) => Date.parse(b.closesAt) - Date.parse(a.closesAt));
  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.heroCopy}>
            <h1>{t.title}</h1>
            <p>{t.intro}</p>
            <a className={styles.heroButton} href="#opportunities">{t.jump}<ArrowDown aria-hidden="true" /></a>
          </div>
          <div className={styles.photo}><Image src="/images/mentoring-session.jpg" alt={t.photo} fill priority sizes="(max-width: 760px) 100vw, 46vw" /></div>
        </div>
      </header>
      <div id="opportunities" className={styles.directory}>
        <h2>{t.open}</h2>
        {open.length ? <CallList calls={open} locale={locale} /> : <p className={styles.empty}>{t.empty}</p>}
        {closed.length > 0 && <><h2 className={styles.archive}>{t.closed}</h2><CallList calls={closed} locale={locale} /></>}
      </div>
    </div>
  );
}
