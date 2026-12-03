import Link from "next/link";
import { ArrowRight, ScrollText } from "lucide-react";
import { PublicFrame } from "./frame";
import { publicLanguage, rupees, numberLabel } from "./language";
import { Milestones, WorkedExample } from "./program";
import { getPublicScheme } from "@/lib/public-data";

export type InformationPage = "scheme" | "terms" | "privacy" | "contact";
export async function Information({ page }: {page:InformationPage}) {
  const [lang,scheme] = await Promise.all([publicLanguage(),getPublicScheme()]);
  const mr = lang === "mr";
  const gold = rupees(scheme.minimumPaise,lang);
  const rates = scheme.rates.map(r=>numberLabel(r,lang)+"%").join(", ");
  const pages = {
    scheme: mr ? {
      title:"सुवर्ण लाभ योजना",lede:"सोन्याची पात्र खरेदी करा आणि प्रत्येक पुढच्या टप्प्यावर घडणावळीवर अधिक सवलत मिळवा.",
      sections:[
        ["पात्रता", "एकाच पडताळलेल्या बिलातील पात्र सोन्याचे मूल्य किमान " + gold + " असावे. पात्र सोन्याचे मूल्य आणि घडणावळ बिलिंग काउंटरवर स्वतंत्रपणे निश्चित केली जाते."],
        ["तुमची बचत", "प्रत्येक पात्र बिलावर एक स्टॅम्प मिळतो. त्या खरेदीच्या पात्र घडणावळीवर तुमच्या टप्प्याची सवलत लागू होते."],
        ["तुमच्या मोबाइलवरील कार्ड", "सदस्य QR आणि पूर्ण झालेली कार्डे तुमच्या खात्यात उपलब्ध असतात. प्रत्येक अंतिम बिलातील सवलत आणि बचत खरेदी इतिहासात पाहता येते."],
      ],
    } : {
      title:"The Suvarn Labh scheme.",lede:"Collect five digital stamps as you purchase eligible gold. Each milestone unlocks a higher discount on the making charges for that purchase.",
      sections:[
        ["Qualifying purchases", "The eligible gold value on one verified invoice must be at least " + gold + ". The billing team identifies eligible gold value and eligible making charges separately."],
        ["Your savings", "Each qualifying invoice earns one stamp. The corresponding rate applies to the eligible making charges for that invoice."],
        ["Your card, on your phone", "Find your membership QR and completed cards in your account. Your purchase history records each finalized invoice and the amount you saved."],
      ],
    },
    terms: mr ? {
      title:"योजनेच्या अटी",lede:"या अटी सुवर्ण लाभ डिजिटल गोल्ड रिवॉर्ड्स योजनेतील सदस्यत्व, स्टॅम्प आणि सवलतींसाठी आहेत.",
      sections:[
        ["सदस्यत्व", "तुमचे नाव, काउंटर शोधासाठी भारतीय मोबाइल क्रमांक आणि पडताळलेला ईमेल (किंवा Google खाते) वापरून नोंदणी करा. तुमच्या ईमेलवरील पडताळणी कोड खाजगी ठेवा. दुकानाचा QR सदस्यत्व नोंदणीसाठी आहे."],
        ["पात्र बिल", "सध्याच्या योजनेनुसार एका बिलात पात्र सोन्याचे मूल्य किमान " + gold + " असावे. बिलातील पात्र रक्कम दुकानाकडून निश्चित केली जाते. GST, खडे किंवा इतर शुल्क स्वतंत्रपणे तपासा."],
        ["स्टॅम्प आणि सवलत", "एका पात्र बिलावर एकच स्टॅम्प मिळतो. अनुक्रमे " + rates + " सवलत प्रत्येक संबंधित खरेदीच्या पात्र घडणावळीवर लागू होते. सवलती एकत्र जोडल्या जात नाहीत."],
        ["बिलाची पुष्टी", "बिल क्रमांक, पात्र रक्कम, सवलत आणि अंतिम घडणावळ तपासा. तुमची पुष्टी आणि दुकानाकडून देयकाची अंतिम पडताळणी झाल्यानंतरच स्टॅम्प जमा होतो."],
        ["कार्ड आणि योजनेतील बदल", "प्रत्येक कार्डासाठी लागू आवृत्ती आणि प्रत्येक अंतिम बिलावरील दर जतन केला जातो. नवीन आवृत्तीतील बदल जुन्या बिलांवर लागू होत नाहीत. पुढील कार्ड किंवा मुदतीबद्दल दुकानाकडून तपशील जाणून घ्या."],
        ["परतावा आणि दुरुस्ती", "बिल परत किंवा रद्द करताना मूळ बिल क्रमांकासह दुकानाशी संपर्क करा. मंजूर समायोजन स्वतंत्रपणे नोंदवले जाते. नंतरच्या स्टॅम्पवर परिणाम होत असल्यास मालक प्रकरण तपासतात."],
      ],
    } : {
      title:"Scheme terms.",lede:"These terms describe membership, digital stamps and discounts in the Suvarn Labh Digital Gold Rewards program.",
      sections:[
        ["Membership", "Register with your name, Indian mobile number for counter lookup, and verified email (or Continue with Google). Keep your one-time sign-in code private. The store QR opens enrollment."],
        ["Eligible invoices", "The current minimum eligible gold value is " + gold + " on a single invoice. The store determines the eligible gold value and making charges from the bill. Check the treatment of taxes, stones and other charges with the billing team."],
        ["Stamps and discounts", "One eligible invoice earns one stamp. The five rates in order are " + rates + ". Each rate applies exclusively to eligible making charges on its corresponding purchase. Rates do not accumulate."],
        ["Confirmation at the counter", "Review the invoice number, eligible amounts, discount and final making charges. The stamp is issued after you confirm the claim and the store verifies payment and finalizes the purchase."],
        ["Cards and scheme changes", "The program records the scheme version for each card and the rate on each finalized invoice. Changes apply prospectively. Ask the store about the expiry and restart settings for your card."],
        ["Returns and corrections", "Contact the store with the original invoice reference for a refund or cancellation. Approved adjustments are recorded separately. An owner reviews cases that affect subsequent milestones."],
      ],
    },
    privacy: mr ? {
      title:"गोपनीयता धोरण",lede:"नागरे सराफ अँड सन्स तुमचे सुवर्ण लाभ सदस्यत्व चालवण्यासाठी खालील माहिती वापरते.",
      sections:[
        ["माहिती आणि वापर", "तुमचे नाव, ईमेल पत्ता, काउंटरवरील शोधासाठी मोबाइल क्रमांक, भाषा आणि संमतीच्या नोंदी सदस्यत्वासाठी वापरल्या जातात. सदस्य क्रमांक, पात्र बिलांची रक्कम, स्टॅम्प, परतावे आणि बचत तुमचे कार्ड व खरेदी इतिहास चालवण्यासाठी वापरले जातात."],
        ["सदस्य QR आणि प्रवेश", "तुमच्या सदस्य QR मध्ये सदस्यत्वाचा अभिज्ञापक असतो. अधिकृत कर्मचारी सदस्य शोधण्यासाठी आणि बिल पडताळण्यासाठी तो वापरू शकतात. तुमचे वैयक्तिक खाते ईमेल पडताळणी किंवा Google लॉगिनने सुरक्षित केले जाते."],
        ["सेवा पुरवठादार आणि संदेश", "खाते पडताळणीसाठी तुमचा ईमेल प्रमाणीकरण व ईमेल सेवा पुरवठादारांकडून प्रक्रिया केला जातो. योजनेतील नोंदी आणि सेवा संदेश चालवण्यासाठी होस्टिंग, डेटाबेस व कॉन्फिगर केलेल्या संदेश सेवा वापरल्या जातात. विपणन संमती स्वतंत्र आणि ऐच्छिक आहे."],
        ["कुकीज व प्राधान्ये", "लॉगिन सत्र, प्रलंबित पडताळणी आणि भाषा निवड जतन करण्यासाठी आवश्यक कुकीज वापरल्या जातात. तुमच्या प्रोफाइलमधून भाषा किंवा संदेश प्राधान्ये बदला."],
        ["प्रत, दुरुस्ती किंवा हटवण्याची विनंती", "तुमच्या खात्याची प्रत किंवा दुरुस्ती मागण्यासाठी तुमचे प्रोफाइल उघडा किंवा दुकानाशी संपर्क करा. खाते हटवण्याच्या विनंतीची ओळख पडताळली जाते. आवश्यक बिलिंग आणि ऑडिट नोंदी दुकानाच्या नोंदधारणेच्या कर्तव्यांनुसार हाताळल्या जातात."],
      ],
    } : {
      title:"Privacy policy.",lede:"Nagare Saraf & Sons uses the following information to operate your Suvarn Labh membership.",
      sections:[
        ["Information used by the program", "Your name, verified email, mobile number for counter lookup, language and consent records support your membership. Membership identifiers, eligible invoice amounts, stamp events, refunds and savings support the card and purchase history."],
        ["Membership QR and access", "Your membership QR contains a membership identifier. Authorized store staff use it to locate your card and verify purchases. Email verification or Google sign-in protects access to your customer account."],
        ["Service providers and messages", "Authentication and email providers process your email address to deliver sign-in verification. Hosting, database and configured messaging providers process the records needed to operate the program and its service messages. Marketing consent is separate and optional."],
        ["Cookies and preferences", "Essential cookies maintain your authenticated session, pending verification and selected language. You can update your language and communication preferences in your profile."],
        ["Copies, corrections and deletion requests", "Use your profile or contact the store to request a copy or correction of your account information. The store verifies account deletion requests and handles invoice and audit records according to its recordkeeping obligations."],
      ],
    },
  };
  if (page === "contact") {
    const fields = [
      [mr ? "दुकानाचा पत्ता" : "Shop address",scheme.contact.address],
      [mr ? "दूरध्वनी" : "Telephone",scheme.contact.phone],
      [mr ? "ईमेल" : "Email",scheme.contact.email],
      [mr ? "दुकानाच्या वेळा" : "Opening hours",scheme.contact.hours],
    ].filter((entry):entry is [string,string]=>typeof entry[1] === "string" && entry[1].trim().length > 0);
    return <PublicFrame lang={lang}><article className="sl-doc sl-wrap"><p className="sl-overline">{mr ? "नागरे सराफ अँड सन्स" : "Nagare Saraf & Sons"}</p><h1>{mr ? "दुकानाशी संपर्क" : "Contact the store."}</h1>
      {fields.length ? <dl className="sl-contact-list">{fields.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl> : <p className="sl-doc-intro">{mr ? "पडताळलेले पत्ता आणि संपर्क तपशील अद्याप प्रकाशित झालेले नाहीत. सदस्यत्वाविषयी मदतीसाठी दुकानातील बिलिंग काउंटरवर विचारा." : "Verified location and contact details have yet to be published. For membership assistance, speak with the billing team at the store."}</p>}
      <section><h2>{mr ? "खाते आणि बिलासंबंधी मदत" : "Membership and invoice assistance"}</h2><p>{mr ? "खरेदीविषयी मदत हवी असल्यास तुमचा सदस्य क्रमांक आणि मूळ बिल संदर्भ द्या. तुमचा OTP शेअर करू नका." : "Have your membership ID and original invoice reference ready when asking about a purchase. Keep your one-time sign-in code private."}</p></section>
      <section><h2>{mr ? "मोबाइल क्रमांक हरवला किंवा बदलला असल्यास पुनर्प्राप्ती" : "Recovering access if you lose your mobile number"}</h2><p>{mr ? "जर तुमचा नोंदणीकृत मोबाइल क्रमांक उपलब्ध नसेल, तर मूळ छायाचित्र ओळखपत्र (आधार किंवा पॅन), तुमचा सदस्य क्रमांक आणि मागील खरेदीचा बिल संदर्भ घेऊन दुकानाच्या काउंटरवर या. मालकाच्या समक्ष ओळख पडताळणीनंतर तुमचे विद्यमान सदस्यत्व व स्टॅम्प इतिहास सुरक्षितपणे अद्ययावत केले जातात." : "If you lose access to your registered mobile number, visit the Nagare Saraf & Sons counter with a valid photo ID, your membership ID, and a recent invoice reference. After owner-verified identity checks, your existing membership and stamp balance are preserved and recovered without creating a duplicate card."}</p></section></article></PublicFrame>;
  }
  const data = pages[page];
  return <PublicFrame lang={lang}><article className="sl-doc sl-wrap"><p className="sl-overline"><ScrollText size={15}/>{mr ? "सुवर्ण लाभ" : "Suvarn Labh"}</p>
    <h1>{data.title}</h1><p className="sl-doc-intro">{data.lede}</p>
    {data.sections.map(([title,content])=><section key={title}><h2>{title}</h2><p>{content}</p></section>)}
    {page === "scheme" && <WorkedExample lang={lang} scheme={scheme} />}
    {page === "scheme" ? <div className="sl-actions"><Link className="sl-dark sl-button" href={"/join/" + encodeURIComponent(scheme.slug)}>{mr ? "योजनेत सामील व्हा" : "Join Rewards"}<ArrowRight size={17}/></Link><Link className="sl-inline" href="/terms">{mr ? "पूर्ण अटी वाचा" : "Read the full terms"}</Link></div> : <div className="sl-actions"><Link className="sl-inline" href="/contact">{mr ? "दुकानाशी संपर्क" : "Contact the store"}<ArrowRight size={16}/></Link></div>}
  </article>{page === "scheme" && <Milestones lang={lang} scheme={scheme}/>}</PublicFrame>;
}
