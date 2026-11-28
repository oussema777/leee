import { ArrowLeft, ArrowDown, ExternalLink } from "lucide-react";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { buildPageMetadata } from "@/lib/metadata";
import { deadline, isOpen, torCalls, type TorLocale } from "@/lib/terms-of-reference";
import styles from "../tor.module.css";

type Props = { params: Promise<{ locale: TorLocale; slug: string }> };
const labels = {
  en: {
    back: "All terms of reference", guide: "How to apply", closed: "Applications closed",
    date: "Application deadline", zone: "Beirut time", effort: "Time commitment", days: "working days",
    fee: "Consultancy fee", location: "Location", scope: "Scope of work", experience: "Relevant experience",
    proposal: "Your technical proposal", subject: "Email subject", application: "View application instructions",
    original: "View original call", programme: "About the programme", submission: "Submission requirements",
  },
  ar: {
    back: "كل الشروط المرجعية", guide: "طريقة التقديم", closed: "انتهت مهلة التقديم",
    date: "آخر موعد للتقديم", zone: "بتوقيت بيروت", effort: "مدة المهمة", days: "يوم عمل",
    fee: "الأتعاب الاستشارية", location: "الموقع", scope: "نطاق العمل", experience: "الخبرة المطلوبة",
    proposal: "العرض الفني", subject: "عنوان رسالة البريد الإلكتروني", application: "اطّلع على تعليمات التقديم",
    original: "عرض الإعلان الأصلي", programme: "عن البرنامج", submission: "متطلبات تقديم العروض",
  },
};

function findCall(slug: string) {
  return torCalls.find(call => call.slug === slug) ?? notFound();
}

export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const call = findCall(slug);
  return buildPageMetadata({
    title: call.title[locale], description: call.summary[locale], locale,
    path: `terms-of-reference/${slug}`, ogImage: call.programme.cover?.[locale] ?? `/images/tor/tor-cover-${locale}.jpg`,
  });
}

export default async function TorDetail({ params }: Props) {
  const { locale, slug } = await params;
  const call = findCall(slug);
  const programme = call.programme;
  const t = labels[locale];
  const open = isOpen(call, Date.now());
  return (
    <div className={styles.page}>
      <header className={styles.detailHero}>
        <div className={styles.detailInner}>
          <Link href="/terms-of-reference" className={styles.back}><ArrowLeft className={styles.arrow} aria-hidden="true" /> {t.back}</Link>
          <p className={styles.programmeLabel}>{programme.name[locale]}</p>
          <h1>{call.title[locale]}</h1>
          <p className={styles.lead}>{call.summary[locale]}</p>
          <a className={styles.heroButton} href="#submission">{open ? t.guide : t.submission}<ArrowDown aria-hidden="true" /></a>
        </div>
      </header>
      <div className={styles.detailBody}>
        <aside className={styles.sidebar}>
          {programme.logos && <div className={styles.logos}>{programme.logos.map(logo => <img key={logo.src} src={logo.src} alt={logo.alt} />)}</div>}
          <dl>
            <div><dt>{open ? t.date : t.closed}</dt><dd><time dateTime={call.closesAt}>{deadline(call, locale, true)}</time> {call.timeZone === "Asia/Beirut" ? t.zone : call.timeZone}</dd></div>
            <div><dt>{t.effort}</dt><dd>{call.days.toLocaleString(locale)} {t.days}<br />{call.period[locale]}</dd></div>
            <div><dt>{t.fee}</dt><dd>{call.fee[locale]}</dd></div>
            <div><dt>{t.location}</dt><dd>{programme.location[locale]}</dd></div>
          </dl>
        </aside>
        <article className={styles.article}>
          <section><h2>{t.scope}</h2>{call.scope.map(p => <p key={p.en}>{p[locale]}</p>)}</section>
          <section><h2>{t.experience}</h2><p>{call.experience[locale]}</p></section>
          <section><h2>{t.proposal}</h2><p>{call.proposal[locale]}</p></section>
          <section><h2>{t.programme}</h2><p>{programme.background[locale]}</p></section>
          <section id="submission" className={styles.submission}>
            <h2>{open ? t.guide : t.closed}</h2>
            <ol>{call.instructions.map(p => <li key={p.en}>{p[locale]}</li>)}</ol>
            <div className={styles.subject}><strong>{t.subject}</strong><span dir="ltr">{call.emailSubject}</span></div>
            <a className={styles.button} href={call.listing}>{open ? t.application : t.original}<ExternalLink aria-hidden="true" /></a>
          </section>
        </article>
      </div>
    </div>
  );
}
