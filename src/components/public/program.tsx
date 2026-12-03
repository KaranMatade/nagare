import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, Calculator, CircleHelp, Gem, LogIn, Plus, ScanLine, Smartphone, Stamp } from "lucide-react";
import { getPublicScheme, storagePublicUrl } from "@/lib/public-data";
import { HeroPhoto, type HeroSlide } from "./hero-photo";
import { JewelleryGallery, type ShowcasePiece } from "./jewellery-gallery";
import { numberLabel, rupees, type PublicLanguage } from "./language";

export type PublicScheme = Awaited<ReturnType<typeof getPublicScheme>>;
const enOrdinals = ["First", "Second", "Third", "Fourth", "Fifth"];
const mrOrdinals = ["पहिली", "दुसरी", "तिसरी", "चौथी", "पाचवी"];

const defaultHeroSlides = [
  {
    desktopPath: "brand-media/hero-mangalsutra-dark.webp",
    mobilePath: "brand-media/hero-mangalsutra-dark-mobile.webp",
    fallbackDesktop: "/brand/hero-mangalsutra-dark.webp",
    fallbackMobile: "/brand/hero-mangalsutra-dark-mobile.webp",
    altEn: "Traditional gold mangalsutra with ornate pendant and jhumka earrings in dark brocade saree",
    altMr: "काळ्या जरतारी साडीवर नक्षीदार सुवर्ण मंगळसूत्र आणि झुमके",
  },
  {
    desktopPath: "brand-media/hero-mangalsutra-warm.webp",
    mobilePath: "brand-media/hero-mangalsutra-warm-mobile.webp",
    fallbackDesktop: "/brand/hero-mangalsutra-warm.webp",
    fallbackMobile: "/brand/hero-mangalsutra-warm-mobile.webp",
    altEn: "Ornate black-beaded gold mangalsutra, temple pendant, jhumkas and gold bangle on ivory silk",
    altMr: "रेशमी साडीवर नक्षीदार मंगळसूत्र, झुमके आणि सोन्याची पाटली",
  },
];

const defaultShowcase = [
  {
    id: "tray",
    path: "brand-media/collection-tray.webp",
    fallback: "/brand/collection-tray.webp",
    titleEn: "Daily-wear mangalsutra tray",
    titleMr: "रोजच्या वापरातील नाजूक मंगळसूत्रे",
    captionEn: "Delicate everyday mangalsutra designs.",
    captionMr: "दैनिक वापरासाठी हलकी व मोहक मंगळसूत्र डिझाइन्स.",
    altEn: "Four delicate gold and black-bead mangalsutra necklaces arranged on a velvet tray",
    altMr: "मखमली ट्रेमध्ये मांडलेली चार नाजूक सोन्याची मंगळसूत्रे",
  },
  {
    id: "pendant",
    path: "brand-media/collection-pendant.webp",
    fallback: "/brand/collection-pendant.webp",
    titleEn: "Festive ruby-emerald pendant set",
    titleMr: "माणिक-पाचू जडित पेंडंट व कानातले",
    captionEn: "Intricate stonework paired with matching drops.",
    captionMr: "नाजूक खड्यांची कलाकुसर व जुळणारे कानातले.",
    altEn: "Gold mangalsutra featuring a traditional paisley pendant accented with red and green stones and matching earrings",
    altMr: "लाल आणि हिरव्या खड्यांचे पारंपरिक पेंडंट व जुळणारे कानातले",
  },
  {
    id: "bridal",
    path: "brand-media/collection-bridal.webp",
    fallback: "/brand/collection-bridal.webp",
    titleEn: "Layered bridal haar & long mangalsutra",
    titleMr: "सुवर्ण हार व लांब मंगळसूत्र संच",
    captionEn: "Classic wedding heirloom pairing.",
    captionMr: "लग्नसराईसाठी पारंपरिक आणि राजेशाही अलंकार संच.",
    altEn: "Layered traditional gold necklace paired with a long ornate mangalsutra and jhumkas",
    altMr: "पारंपरिक सुवर्ण नेकलेस, लांब मंगळसूत्र आणि झुमक्यांचा संच",
  },
  {
    id: "haar",
    path: "brand-media/collection-haar.webp",
    fallback: "/brand/collection-haar.webp",
    titleEn: "Three-strand gold necklace & ring",
    titleMr: "तीन पदरी सोन्याचा हार व अंगठी",
    captionEn: "Detailed gold beadwork and medallion craft.",
    captionMr: "मण्यांची सुबक गुंफण आणि सूर्य-नक्षीचे पदक.",
    altEn: "Three-strand beaded gold necklace with sun-medallion pendant and statement square ring",
    altMr: "सूर्य-नक्षी पेंडंटसह तीन पदरी सोन्याचा हार आणि अंगठी",
  },
];

export function WorkedExample({ scheme, lang }: { scheme: PublicScheme; lang: PublicLanguage }) {
  const mr = lang === "mr";
  const rate = scheme.rates[2] ?? 15;
  const makingPaise = 500000;
  const discountPaise = Math.floor((makingPaise * rate + 50) / 100);
  const finalPaise = makingPaise - discountPaise;
  return (
    <div className="sl-example" aria-label={mr ? "सवलतीचे उदाहरण" : "Worked discount example"}>
      <div className="sl-example-head">
        <Calculator size={17} aria-hidden="true" />
        <strong>
          {mr ? "तिसऱ्या पात्र खरेदीचे उदाहरण" : "Worked example — third qualifying purchase"}
        </strong>
      </div>
      <p>
        {mr ? (
          <>
            पात्र घडणावळ <strong>{rupees(makingPaise, lang)}</strong> असल्यास{" "}
            <strong>{numberLabel(rate, lang)}%</strong> स्टॅम्प सवलतीमुळे{" "}
            <strong>{rupees(discountPaise, lang)}</strong> बचत होते आणि अंतिम घडणावळ{" "}
            <strong>{rupees(finalPaise, lang)}</strong> राहते.
          </>
        ) : (
          <>
            On <strong>{rupees(makingPaise, lang)}</strong> in eligible making charges, your{" "}
            <strong>{numberLabel(rate, lang)}%</strong> third-stamp discount saves{" "}
            <strong>{rupees(discountPaise, lang)}</strong>, leaving{" "}
            <strong>{rupees(finalPaise, lang)}</strong> in final making charges.
          </>
        )}
      </p>
    </div>
  );
}

export function Milestones({ scheme, lang }: { scheme: PublicScheme; lang: PublicLanguage }) {
  const mr = lang === "mr";
  const minimum = rupees(scheme.minimumPaise, lang);
  return <section className="sl-milestones" id="milestones"><div className="sl-wrap">
    <div className="sl-section-intro"><div><p className="sl-overline"><Stamp size={15}/>{mr ? "तुमचे डिजिटल स्टॅम्प कार्ड" : "Your digital stamp card"}</p>
      <h2>{mr ? "प्रत्येक स्टॅम्पसोबत वाढणारी सवलत" : "A reward at every milestone."}</h2></div>
      <p>{mr ? `प्रत्येक ${minimum} किंवा अधिक पात्र सोन्याच्या खरेदीवर एक स्टॅम्प मिळवा. त्या खरेदीच्या पात्र घडणावळीवर दाखवलेली सवलत लागू होते.` : `Earn one stamp per qualifying gold purchase of ${minimum} or more. Each stamp applies to that purchase’s eligible making charges.`}</p></div>
    <ol className="sl-stamp-track">{scheme.rates.map((rate, i) => <li key={i}>
      <div className={"sl-seal sl-seal-" + i} aria-hidden="true"><span>{numberLabel(rate,lang)}<small>%</small></span></div>
      <span className="sl-sr">{numberLabel(rate,lang)}% {mr ? "सवलत" : "discount"} — </span>
      <strong>{mr ? mrOrdinals[i] + " खरेदी" : enOrdinals[i] + " purchase"}</strong>
    </li>)}</ol>
    <WorkedExample scheme={scheme} lang={lang} />
    {scheme.eligibleDefinition && (
      <p className="sl-published-note">
        <strong>{mr ? "प्रकाशित पात्रता नियम:" : "Published eligibility rule:"}</strong>{" "}
        {scheme.eligibleDefinition}
        {scheme.expiryDays ? (mr ? ` कार्ड मुदत: ${numberLabel(scheme.expiryDays, lang)} दिवस.` : ` Card validity: ${scheme.expiryDays} days.`) : ""}
      </p>
    )}
  </div></section>;
}

export function HomeProgram({ scheme, lang }: { scheme: PublicScheme; lang: PublicLanguage }) {
  const mr = lang === "mr";
  const minimum = rupees(scheme.minimumPaise,lang);
  const maximum = numberLabel(Math.max(...scheme.rates),lang);
  const join = "/join/" + encodeURIComponent(scheme.slug);
  const useStorage = process.env.BRAND_MEDIA_STORAGE === "1";

  const dbHeroes = (scheme.media ?? []).filter((m) => m.slot === "hero");
  const heroSlides: HeroSlide[] = (dbHeroes.length ? dbHeroes : defaultHeroSlides).map((item, idx) => {
    const fb = defaultHeroSlides[idx % defaultHeroSlides.length];
    return {
      desktopSrc: useStorage ? storagePublicUrl(item.desktopPath, fb.fallbackDesktop) : fb.fallbackDesktop,
      mobileSrc: useStorage ? storagePublicUrl(item.mobilePath, fb.fallbackMobile) : fb.fallbackMobile,
      fallbackDesktop: fb.fallbackDesktop,
      fallbackMobile: fb.fallbackMobile,
      alt: mr ? item.altMr : item.altEn,
    };
  });

  const dbShowcase = (scheme.media ?? []).filter((m) => m.slot === "showcase");
  const galleryPieces: ShowcasePiece[] = dbShowcase.length
    ? dbShowcase.map((item, idx) => {
        const fb = defaultShowcase[idx % defaultShowcase.length];
        return {
          id: "db-" + idx,
          src: useStorage ? storagePublicUrl(item.desktopPath, fb.fallback) : fb.fallback,
          fallbackSrc: fb.fallback,
          title: mr ? item.titleMr : item.titleEn,
          caption: mr ? item.captionMr : item.captionEn,
          alt: mr ? item.altMr : item.altEn,
        };
      })
    : defaultShowcase.map((item) => ({
        id: item.id,
        src: item.fallback,
        fallbackSrc: item.fallback,
        title: mr ? item.titleMr : item.titleEn,
        caption: mr ? item.captionMr : item.captionEn,
        alt: mr ? item.altMr : item.altEn,
      }));

  const steps = mr ? [
    ["ईमेल किंवा Google ने सामील व्हा", "दुकानातील QR स्कॅन करा किंवा ऑनलाइन नोंदणी करा. काउंटरवर शोधासाठी तुमचा मोबाइल क्रमांक द्या आणि ईमेल किंवा Google ने पडताळणी करा."],
    ["बिलिंग काउंटरवर कार्ड दाखवा", minimum + " किंवा त्याहून अधिक किमतीची पात्र सोन्याची खरेदी करताना तुमचा सदस्य QR दाखवा."],
    ["बिल तपासा आणि स्टॅम्प मिळवा", "बिलाचा QR स्कॅन करून तपशीलांची पुष्टी करा. कर्मचाऱ्याने बिल अंतिम केल्यानंतर तुमचे कार्ड अद्ययावत होते."],
  ] : [
    ["Join with email or Google", "Scan the store QR or register online. Enter your mobile number for counter lookup and verify via email or Google."],
    ["Show your membership card", "Present your membership QR at billing when you buy eligible gold worth " + minimum + " or more."],
    ["Confirm and collect", "Scan the invoice QR, review the discount and confirm. Your stamp appears once the store finalizes your purchase."],
  ];
  const icons = [Smartphone, Gem, BadgeCheck];
  const faq = mr ? [
    ["सवलत कशावर मिळते?", "सवलत फक्त त्या पात्र खरेदीच्या घडणावळीवर लागू होते. सोन्याचे मूल्य सवलतीच्या गणनेत धरले जात नाही."],
    ["कोणती खरेदी पात्र ठरते?", "एकाच अंतिम आणि पडताळलेल्या बिलात पात्र सोन्याचे मूल्य किमान " + minimum + " असावे. काउंटरवर तुमच्या बिलातील पात्र रक्कम तपासा."],
    ["पाच स्टॅम्प मिळाल्यानंतर काय होते?", "पूर्ण झालेले कार्ड आणि त्याची बचत तुमच्या इतिहासात दिसतात. नवीन कार्ड दुकानाच्या योजनेतील पुनरारंभ नियमांनुसार सुरू होऊ शकते."],
    ["माझा फोन बदलला तर काय करावे?", "त्याच नोंदणीकृत ईमेलवर कोड मिळवून किंवा Google ने पुन्हा लॉगिन करा. ईमेल उपलब्ध नसेल तर दुकानात खाते पडताळणीसाठी संपर्क करा."],
  ] : [
    ["What does the discount apply to?", "The discount applies to eligible making charges on the corresponding purchase. The gold value is excluded from the discount calculation."],
    ["Which purchases qualify?", "A single finalized and verified invoice must include at least " + minimum + " in eligible gold. Ask the billing team to identify the eligible amount on your invoice."],
    ["What happens after five stamps?", "Your completed card and savings remain in your history. A new card can begin if the store has enabled another reward cycle."],
    ["Can I access my card on a new phone?", "Sign in with your registered email code or Continue with Google. If you have lost access to that account, contact the store for verification."],
  ];
  return <>
    <section className="sl-hero">
      <HeroPhoto slides={heroSlides} />
      <div className="sl-wrap sl-hero-inner"><div className="sl-hero-copy">
        <p className="sl-hero-label"><span/> <span lang="mr">सुवर्ण लाभ</span><i/> {mr ? "डिजिटल गोल्ड रिवॉर्ड्स" : "Digital Gold Rewards"}</p>
        <h1>{mr ? <>५ डिजिटल <em>स्टॅम्प योजना</em></> : <>5 Digital <em>Stamp Scheme</em></>}</h1>
        <p className="sl-lede">{mr ? <>पात्र सोने <strong>{minimum}</strong> किंवा त्याहून अधिक किमतीचे खरेदी करा आणि घडणावळीवर <strong>{maximum}% पर्यंत सवलत</strong> मिळवा.</> : <>Purchase eligible gold worth <strong>{minimum}</strong> or more and unlock <strong>up to {maximum}% off</strong> making charges.</>}</p>
        <div className="sl-actions">
          <Link href={join} className="sl-button sl-gold">{mr ? "योजनेत सामील व्हा" : "Join Rewards"} <ArrowRight size={17}/></Link>
          <Link href="/login" className="sl-button sl-outline"><LogIn size={17}/> {mr ? "सदस्य लॉगिन" : "Existing Member Login"}</Link>
        </div>
        <p className="sl-hero-secondary"><Link href="/app/scan" className="sl-inline-light"><ScanLine size={16}/> {mr ? "काउंटरवर इनव्हॉइस QR स्कॅन करा" : "At the counter? Scan invoice QR"} <ArrowUpRight size={15}/></Link></p>
      </div></div>
    </section>
    <Milestones scheme={scheme} lang={lang}/>
    <JewelleryGallery
      overline={mr ? "नागरे सराफ विशेष" : "Nagare Saraf & Sons"}
      heading={mr ? "पारंपरिक सुवर्ण संग्रह" : "Crafted for every milestone."}
      subheading={mr ? "दैनिक वापरापासून ते लग्नसराईपर्यंत—प्रत्येक पात्र सुवर्ण खरेदीवर स्टॅम्प मिळवा. तपशील पाहण्यासाठी छायाचित्रावर क्लिक करा." : "From everyday mangalsutras to bridal heirlooms—earn a stamp on every eligible gold purchase. Select any piece to inspect."}
      pieces={galleryPieces}
    />
    <section id="how-it-works" className="sl-how"><div className="sl-wrap sl-how-grid">
      <div><p className="sl-overline"><ScanLine size={15}/>{mr ? "सदस्यत्व" : "Membership"}</p><h2>{mr ? "कसे काम करते" : "How it works."}</h2>
        <p className="sl-detail">{mr ? "तुमचे कार्ड तुमच्या मोबाइलवरच असते. वेगळे ॲप डाउनलोड करावे लागत नाही." : "Your card lives on your phone. Open it in your browser whenever you visit the store."}</p>
        <Link href="/scheme" className="sl-inline">{mr ? "योजनेचे सर्व तपशील" : "Explore the scheme"} <ArrowUpRight size={16}/></Link></div>
      <ol className="sl-steps">{steps.map(([title, copy],i) => {const Icon = icons[i]; return <li key={title}><Icon size={24} strokeWidth={1.45}/><div><h3>{title}</h3><p>{copy}</p></div></li>;})}</ol>
    </div></section>
    <section id="questions" className="sl-faq"><div className="sl-wrap sl-how-grid"><div><p className="sl-overline"><CircleHelp size={15}/>{mr ? "मदत" : "Member guide"}</p><h2>{mr ? "नेहमीचे प्रश्न" : "Common questions."}</h2></div>
      <div>{faq.map(([q,a]) => <details key={q}><summary>{q}<Plus size={18}/></summary><p>{a}</p></details>)}</div>
    </div></section>
  </>;
}
