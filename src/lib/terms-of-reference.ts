export type TorLocale = "en" | "ar";
type Copy = Record<TorLocale, string>;
const copy = (en: string, ar: string): Copy => ({ en, ar });

interface Programme {
  name: Copy;
  background: Copy;
  location: Copy;
  logos?: { src: string; alt: string }[];
  cover?: Copy;
}

export interface TermsOfReference {
  slug: string;
  programme: Programme;
  title: Copy;
  summary: Copy;
  scope: Copy[];
  experience: Copy;
  proposal: Copy;
  instructions: Copy[];
  emailSubject: string;
  listing: string;
  period: Copy;
  fee: Copy;
  days: number;
  closesAt: string;
  timeZone: string;
}

const wte: Programme = {
  name: copy("Women Transforming Economies", "نساء يُغيّرن الاقتصادات"),
  background: copy(
    "The LEE Experience is implementing Christian Aid’s Women Transforming Economies programme in South Lebanon from November 2026 to March 2030. It aims to support 300 women, half internally displaced and half from host communities. Opportunities span food processing, green waste management, vocational training, apprenticeships and digital freelancing.",
    "تنفّذ The LEE Experience برنامج Women Transforming Economies التابع لمنظمة Christian Aid في جنوب لبنان من تشرين الثاني ٢٠٢٦ حتى آذار ٢٠٣٠. يستهدف البرنامج ٣٠٠ امرأة، نصفهنّ من النازحات داخلياً والنصف الآخر من المجتمعات المضيفة. وتشمل مساراته التصنيع الغذائي وإدارة المخلفات الخضراء والتدريب المهني والتلمذة والعمل الحر عبر الإنترنت."
  ),
  location: copy("Saida, Jezzine and Zahrani, Lebanon", "صيدا وجزين والزهراني، لبنان"),
  logos: [
    { src: "/images/tor/lee-experience.png", alt: "The LEE Experience" },
    { src: "/images/tor/christian-aid.jpg", alt: "Christian Aid" },
  ],
  cover: copy("/images/tor/wte-cover-en.jpg", "/images/tor/wte-cover-ar.jpg"),
};

const submission = [
  copy(
    "Individual consultants and consultancy firms may apply. Send a separate application for each assignment. Include your workplan, CVs, a relevant work sample, at least two professional references and the declarations listed in the call. Firms must include their registration and tax documents.",
    "يمكن للاستشاريين الأفراد والمكاتب الاستشارية التقدّم. أرسل طلباً مستقلاً لكل مهمة وأرفق خطة العمل والسير الذاتية ونموذجاً من أعمالك وبيانات مرجعين مهنيين على الأقل والإقرارات المطلوبة. على المكاتب إرفاق وثائق التسجيل والوثائق الضريبية."
  ),
  copy(
    "Prepare two separate PDFs. Keep prices out of the technical proposal. In the financial proposal, use the Annex A budget template, include applicable costs and taxes, and have an authorised person sign. The offer must remain valid for at least 60 days from the deadline.",
    "جهّز ملفَّي PDF منفصلين. خصّص العرض الفني للمنهجية والخبرة، وأدرج الأسعار في العرض المالي وفق نموذج الموازنة في الملحق «أ». احتسب التكاليف والضرائب المنطبقة واحصل على توقيع شخص مخوّل. يجب أن يبقى العرض صالحاً ٦٠ يوماً على الأقل من موعد الإقفال."
  ),
  copy(
    "Use the submission email shown in the official listing and the subject line below. Email any questions to the same address by 7 December 2026. Name your attachments [Applicant]_Technical_Proposal.pdf and [Applicant]_Financial_Proposal.pdf.",
    "أرسل الملفين إلى عنوان البريد الوارد في الإعلان الرسمي واستخدم عنوان الرسالة المبيّن أدناه. يمكن إرسال الأسئلة إلى العنوان نفسه حتى ٧ كانون الأول ٢٠٢٦. سمِّ الملفين ‎[Applicant]_Technical_Proposal.pdf و‎[Applicant]_Financial_Proposal.pdf."
  ),
];

const wteTerms = {
  programme: wte,
  closesAt: "2026-12-11T23:59:59.999+02:00",
  timeZone: "Asia/Beirut",
  period: copy("December 2026 to February 2027", "من كانون الأول ٢٠٢٦ إلى شباط ٢٠٢٧"),
  instructions: submission,
};
const expertFee = copy("Up to USD 4,999, all costs included", "حتى ٤٬٩٩٩ دولاراً أميركياً شاملة جميع التكاليف");
const expertProposal = copy(
  "Allow up to 10 pages for the technical proposal, excluding CVs and annexes. Explain how you will consult women safely, including survivors of gender-based violence and women with disabilities. Show how you will coordinate with the other assignments and attend the joint kick-off, check-in and validation week.",
  "الحد الأقصى للعرض الفني ١٠ صفحات، باستثناء السير الذاتية والملاحق. اشرح كيف ستجري المشاورات بأمان مع النساء، بمن فيهنّ الناجيات من العنف القائم على النوع الاجتماعي والنساء ذوات الإعاقة. بيّن كيف ستنسّق مع أصحاب المهام الأخرى وتشارك في اجتماع الانطلاق والمتابعة وأسبوع مراجعة النتائج."
);

export const torCalls: TermsOfReference[] = [
  {
    ...wteTerms,
    slug: "market-gap-study",
    title: copy("Market-Gap Study and Programme Baseline", "دراسة فجوات السوق وخط الأساس للبرنامج"),
    summary: copy(
      "Identify where women can find buyers, paid work and customers across three districts, and establish a baseline to track change over the programme.",
      "تحديد فرص وصول النساء إلى المشترين والزبائن والعمل المأجور في ثلاث مناطق، ووضع خط أساس لقياس التغيّر على امتداد البرنامج."
    ),
    scope: [
      copy("Map how products, services and money move through local markets. Investigate where women encounter obstacles in reaching employers and buyers, accessing finance or finding digital work. Jezzine is new to the programme. Its dispersed communities and travel distances make direct local research especially important.",
        "ادرس حركة المنتجات والخدمات والأموال في الأسواق المحلية. حدّد الصعوبات التي تواجهها النساء في الوصول إلى أصحاب العمل والمشترين والتمويل وفرص العمل الرقمي. جزين منطقة جديدة للبرنامج، ويكتسب البحث الميداني فيها أهمية خاصة بسبب تباعد البلدات ومسافات التنقّل."),
      copy("Design one research approach for the market study and baseline. Explain whom you will consult, how you will reach women with disabilities and survivors of gender-based violence safely, and how you will verify findings. Design tools that LEE can use again at the programme’s midpoint and end.",
        "ضع منهجية موحّدة لدراسة السوق وخط الأساس. حدّد الفئات التي ستستشيرها وكيف ستصل بأمان إلى النساء ذوات الإعاقة والناجيات من العنف القائم على النوع الاجتماعي، واشرح آلية التحقق من النتائج. صمّم أدوات يستطيع الفريق استخدامها مجدداً في منتصف البرنامج وعند نهايته."),
    ],
    experience: copy("Describe at least three comparable assignments, including one in Lebanon or the wider Middle East and North Africa. Include a market assessment, value-chain study, baseline or evaluation report you have produced.",
      "اعرض ثلاث مهام مماثلة على الأقل، إحداها في لبنان أو في منطقة الشرق الأوسط وشمال أفريقيا. أرفق تقييماً للسوق أو دراسة لسلسلة قيمة أو تقرير خط أساس أو تقييماً سبق أن أعددته."),
    proposal: copy("The technical proposal may run to 12 pages, excluding CVs and annexes. Set out sampling, fieldwork, quality checks and the allocation of working days. State your availability for later evaluation phases and include an indicative daily rate for those phases in the financial proposal.",
      "الحد الأقصى للعرض الفني ١٢ صفحة، باستثناء السير الذاتية والملاحق. وضّح اختيار العينة والعمل الميداني وضبط الجودة وتوزيع أيام العمل. حدّد تفرّغك لمراحل التقييم اللاحقة وأدرج في العرض المالي سعراً يومياً استرشادياً لتلك المراحل."),
    fee: copy("USD 8,000–12,000, all costs included", "من ٨٬٠٠٠ إلى ١٢٬٠٠٠ دولار أميركي شاملة جميع التكاليف"),
    days: 40,
    listing: "https://daleel-madani.org/civil-society-directory/lee-experience/calls/market-gap-study",
    emailSubject: "Baseline, Midline, Endline and Market-Gap Study – Technical and Financial Proposal – [applicant name]",
  },
  {
    ...wteTerms,
    slug: "zowada-feasibility-study",
    title: copy("Social Enterprise Development Expert for the Zowada Feasibility Study", "خبير تطوير المؤسسات الاجتماعية لدراسة جدوى زوّادة"),
    summary: copy("Assess demand, costs and ways of working close to home to determine whether Zowada can offer viable work in food processing and green-waste upcycling.",
      "تقييم الطلب والكلفة وإمكان العمل بالقرب من المنزل لتحديد جدوى فرص العمل التي يمكن أن توفّرها زوّادة في التصنيع الغذائي وتدوير المخلفات الخضراء."),
    scope: [
      copy("Which Zowada products would buyers purchase, and what would it cost to produce them? Analyse market demand and product choices, then build a financial model that LEE can use to assess viability and readiness for investment.",
        "أيّ منتجات زوّادة سيشتريها الزبائن، وكم سيكلّف إنتاجها؟ حلّل الطلب واختيار المنتجات وابنِ نموذجاً مالياً يساعد الفريق على تقييم الجدوى والاستعداد للاستثمار."),
      copy("Examine legal and registration requirements and how production could work close to women’s homes. Consult women about the practicalities of work alongside care responsibilities. Define the criteria LEE should use to decide whether to proceed.",
        "ادرس المتطلبات القانونية وإجراءات التسجيل وإمكان تنظيم الإنتاج بالقرب من منازل النساء. استشرهنّ بشأن التوفيق بين العمل ومسؤوليات الرعاية. حدّد معايير تساعد الفريق على اتخاذ قرار بشأن المضي في المشروع."),
    ],
    experience: copy("Describe at least three comparable assignments, preferably including one in Lebanon or the wider region. Include a feasibility study, business plan or financial model you prepared.",
      "اعرض ثلاث مهام مماثلة على الأقل، ويُفضَّل أن تكون إحداها في لبنان أو المنطقة. أرفق دراسة جدوى أو خطة أعمال أو نموذجاً مالياً من إعدادك."),
    proposal: expertProposal, fee: expertFee, days: 30,
    listing: "https://daleel-madani.org/civil-society-directory/lee-experience/calls/social-enterprise-development-expert-zowada-feasibility-study",
    emailSubject: "Zowada Feasibility Study – Technical and Financial Proposal – [applicant name]",
  },
  {
    ...wteTerms,
    slug: "advocacy-expert-policy-and-networking",
    title: copy("Advocacy Expert for Policy and Networking", "خبير مناصرة للسياسات وبناء الشبكات"),
    summary: copy("Bring women’s experiences into policy discussions and identify the institutions that can act on barriers to earning a living in South Lebanon.",
      "نقل تجارب النساء إلى نقاشات السياسات وتحديد الجهات القادرة على معالجة العقبات التي تحول دون كسبهنّ الدخل في جنوب لبنان."),
    scope: [
      copy("Map the public institutions, employers and other decision-makers who influence women’s access to work. Support the programme’s advisory committee, prepare a policy brief and facilitate a roundtable informed by women’s experiences in the three districts.",
        "حدّد المؤسسات العامة وأصحاب العمل والجهات التي تؤثّر في وصول النساء إلى العمل. ادعم اللجنة الاستشارية للبرنامج وأعدّ موجز سياسات ويسّر طاولة مستديرة تستند إلى تجارب النساء في المناطق الثلاث."),
      copy("Design an Outcome Harvesting approach. This means identifying changes in what institutions or decision-makers actually do, gathering evidence of those changes, and examining how the programme contributed.",
        "صمّم منهجية لحصاد النتائج، أي رصد التغيّر الفعلي في ممارسات المؤسسات وصنّاع القرار، وجمع الأدلة عليه، ودراسة إسهام البرنامج فيه."),
    ],
    experience: copy("Describe at least three comparable assignments, preferably including one in Lebanon or the wider region. Include a policy brief, position paper or advocacy strategy you produced. Declare any current or recent affiliations with government institutions or political actors.",
      "اعرض ثلاث مهام مماثلة على الأقل، ويُفضَّل أن تكون إحداها في لبنان أو المنطقة. قدّم موجز سياسات أو ورقة موقف أو استراتيجية مناصرة من إعدادك. اذكر أي ارتباط حالي أو حديث بمؤسسات حكومية أو جهات سياسية."),
    proposal: expertProposal, fee: expertFee, days: 30,
    listing: "https://daleel-madani.org/civil-society-directory/lee-experience/calls/advocacy-expert-policy-and-networking",
    emailSubject: "Advocacy Expert (Policy and Network) – Technical and Financial Proposal – [applicant name]",
  },
];

export function isOpen(call: TermsOfReference, now: number) {
  return now <= Date.parse(call.closesAt);
}

export function deadline(call: TermsOfReference, locale: TorLocale, withTime = false) {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-LB" : "en-GB", {
    timeZone: call.timeZone, day: "numeric", month: "long", year: "numeric",
    ...(withTime && { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  }).format(new Date(call.closesAt));
}
