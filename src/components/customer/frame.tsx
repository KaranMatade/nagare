import Image from "next/image";
import Link from "next/link";
import { Bell, Check, ChevronRight, CircleDot, LockKeyhole, ReceiptText } from "lucide-react";
import type { ReactNode } from "react";
import { translator, money, date, type Language } from "./format";
import { MemberNav } from "./navigation";
import { ActionForm } from "./action-form";
import { switchLanguage } from "./actions";
import type { Wallet, MemberPurchase } from "./contracts";
import "./member.css";

export function MemberFrame({lang,children}:{lang:Language;children:ReactNode}) {
  const t=translator(lang);
  return <div className="member" lang={lang}>
    <a href="#member-main" className="member-skip">{t("Skip to content","मजकुराकडे जा")}</a>
    <header className="member-top"><div>
      <Link href="/app" aria-label={t("Nagare Saraf & Sons member home","नागरे सराफ अँड सन्स सदस्य मुख्यपृष्ठ")}><Image src="/brand/nagare-saraf.png" width={197} height={40} alt="नागरे सराफ अँड सन्स" priority /></Link>
      <div className="member-top-links"><ActionForm action={switchLanguage} lang={lang} button={t("मराठी","English")}><input type="hidden" name="language" value={lang==="en"?"mr":"en"}/></ActionForm><Link href="/app/notifications" aria-label={t("Notifications","सूचना")}><Bell size={20} aria-hidden /></Link></div>
    </div></header>
    <MemberNav lang={lang}/>
    <main id="member-main" className="member-main">{children}</main>
  </div>;
}

export function SectionTitle({title,description}:{title:string;description?:string}) {
  return <header className="member-title"><h1>{title}</h1>{description && <p>{description}</p>}</header>;
}

export function Panel({title,children}:{title:string;children:ReactNode}) {
  return <section className="member-panel"><h2>{title}</h2>{children}</section>;
}

export function MemberLink({href,children,primary=false}:{href:string;children:ReactNode;primary?:boolean}) {
  return <Link className={primary ? "member-button primary" : "member-button"} href={href}>{children}<ChevronRight size={16} aria-hidden /></Link>;
}

export function purchaseState(status:string,lang:Language) {
  const t=translator(lang);
  return ({
    pending:t("Awaiting your confirmation","तुमच्या पुष्टीची प्रतीक्षा"),
    confirmed:t("Awaiting staff finalization","कर्मचाऱ्यांच्या अंतिम पुष्टीची प्रतीक्षा"),
    completed:t("Finalized","पूर्ण"),cancelled:t("Cancelled","रद्द"),
  })[status] ?? status;
}

export function PurchaseRow({purchase,lang}:{purchase:MemberPurchase;lang:Language}) {
  const t=translator(lang);
  return <Link className="member-ledger-row" href={"/app/history/"+purchase.id}>
    <span className="member-ledger-icon"><ReceiptText size={21} aria-hidden /></span>
    <span><strong>{purchase.invoice_number}</strong><small>{date(purchase.finalized_at ?? purchase.created_at,lang)}{purchase.status && " · "+purchaseState(purchase.status,lang)}</small></span>
    <span className="member-ledger-amount">{money(purchase.discount_amount_paise,lang)}<small>{purchase.status && purchase.status!=="completed" ? t("quoted savings","अंदाजित बचत") : t("saved","बचत")}</small></span>
    <ChevronRight size={16} aria-hidden />
  </Link>;
}

export function StampCard({wallet,code,lang}:{wallet:Wallet;code:string;lang:Language}) {
  const t=translator(lang);
  const active=wallet.state==="active";
  return <section className="stamp-card" aria-label={t("Your digital stamp card","तुमचे डिजिटल स्टॅम्प कार्ड")}>
    <div className="stamp-card-top"><Image src="/brand/nagare-saraf.png" width={138} height={28} alt="नागरे सराफ अँड सन्स"/><span>{t("Card","कार्ड")} {wallet.cycle.toString().padStart(2,"0")}</span></div>
    <h2 lang="mr">सुवर्ण लाभ</h2><p>{t("Digital stamp card","डिजिटल स्टॅम्प कार्ड")}</p>
    <ol className="stamp-track">
      {wallet.rates.map((rate,index)=>{
        const issued=wallet.earned.find(stamp=>stamp.milestone===index+1);
        const upcoming=!issued && active && index===wallet.earned.length;
        const state=issued ? t("Earned","मिळाला") : upcoming ? t("Up next","पुढील") : t("Locked","बंद");
        const Icon=issued ? Check : upcoming ? CircleDot : LockKeyhole;
        return <li key={index} data-state={issued ? "earned" : upcoming ? "next" : "locked"}>
          <span className="stamp-seal"><Icon size={20} aria-hidden /></span>
          <strong>{issued?.rate ?? rate}%</strong><small>{index+1} · {state}</small>
          {issued && <Link aria-label={state+" "+(index+1)+", "+issued.invoice+", "+date(issued.earned,lang)} href={"/app/history/"+issued.purchase}/>}
        </li>;
      })}
    </ol>
    <progress aria-label={t("Stamps collected","मिळालेले स्टॅम्प")} max={5} value={wallet.earned.length}/>
    <div className="stamp-card-foot"><span>{wallet.earned.length} / 5 {t("stamps collected","स्टॅम्प मिळाले")}</span><span title={code}>…{code.slice(-8)}</span></div>
  </section>;
}

export function RewardSummary({wallet,lang}:{wallet:Wallet;lang:Language}) {
  const t=translator(lang);
  if(wallet.state==="completed") return <div className="member-completion" role="status"><Check size={30} aria-hidden/><h2>{t("Five stamps collected","पाच स्टॅम्प पूर्ण")}</h2>
    <p>{t("Savings on this card","या कार्डवरील बचत")} <strong>{money(wallet.cycleSavings,lang)}</strong></p></div>;
  if(wallet.state!=="active") return <Panel title={wallet.state==="expired" ? t("Card expired","कार्डची मुदत संपली") : t("Scheme paused","योजना स्थगित")}><p>{t("Contact the store about your next eligible purchase.","पुढील पात्र खरेदीबद्दल दुकानाशी संपर्क साधा.")}</p></Panel>;
  return <div className="member-next"><span>{t("Your next reward","तुमचा पुढील लाभ")}</span><strong>{wallet.rates[wallet.earned.length]}% <em>{t("off","सवलत")}</em></strong>
    <p>{t("On eligible making charges when you purchase gold worth","पात्र घडणावळीवर सवलत मिळवण्यासाठी किमान सोने खरेदी")} {money(wallet.minimum,lang)}{t(" or more.",".")}</p></div>;
}
