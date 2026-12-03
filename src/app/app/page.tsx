import { Banknote, ShoppingBag, QrCode, ScanLine } from "lucide-react";
import { memberContext, memberWallet } from "@/components/customer/data";
import { translator, money } from "@/components/customer/format";
import { SectionTitle, StampCard, RewardSummary, Panel, MemberLink, PurchaseRow } from "@/components/customer/frame";

export default async function Home() {
  const [{lang,profile,membership},wallet]=await Promise.all([memberContext(),memberWallet()]);
  const t=translator(lang);
  return <>
    <SectionTitle title={t("Welcome, ","नमस्कार, ")+profile.full_name} />
    <div className="member-grid"><StampCard wallet={wallet} code={membership.membership_code} lang={lang}/>
      <div className="member-stack"><RewardSummary wallet={wallet} lang={lang}/>
        <div className="member-stats"><div><Banknote aria-hidden/><span>{t("Total invoice savings","एकूण बिल बचत")}</span><strong>{money(wallet.totalSavings,lang)}</strong></div>
          <div><ShoppingBag aria-hidden/><span>{t("Eligible purchases","पात्र खरेदी")}</span><strong>{wallet.totalPurchases}</strong></div></div>
      </div>
    </div>
    <div className="member-actions"><MemberLink primary href="/app/scan"><ScanLine size={19} aria-hidden/>{t("Scan invoice QR","इनव्हॉइस QR स्कॅन करा")}</MemberLink>
      <MemberLink href="/app/card"><QrCode size={19} aria-hidden/>{t("Show membership QR","सदस्यत्व QR दाखवा")}</MemberLink>
      <MemberLink href="/app/rewards">{t("My rewards","माझे लाभ")}</MemberLink></div>
    <Panel title={t("Last purchase","शेवटची खरेदी")}>{wallet.last ? <PurchaseRow purchase={wallet.last} lang={lang}/> : <p>{t("Your first finalized invoice will appear here after the billing staff issues your stamp.","कर्मचाऱ्यांनी स्टॅम्प दिल्यावर तुमचे पहिले पूर्ण झालेले बिल येथे दिसेल.")}</p>}
      <MemberLink href="/app/history">{t("Purchase history","खरेदी इतिहास")}</MemberLink></Panel>
  </>;
}
