import { memberContext } from "@/components/customer/data";
import { ActionForm } from "@/components/customer/action-form";
import { confirmInvoice } from "@/components/customer/actions";
import { MemberFrame, MemberLink, SectionTitle, Panel } from "@/components/customer/frame";
import { translator, money, date } from "@/components/customer/format";
import type { Claim } from "@/components/customer/contracts";
import { limit } from "@/lib/limits";

export const dynamic="force-dynamic";
export const metadata={title:"Confirm invoice · Suvarn Labh",referrer:"no-referrer" as const,robots:{index:false,follow:false}};

export default async function Confirm({params}:{params:Promise<{token:string}>}) {
  const {token}=await params;
  const valid=/^[a-f0-9]{64}$/.test(token);
  const {client,lang,user}=await memberContext(valid ? "/claim/"+token : "/app/scan");
  const t=translator(lang);
  let claim:Claim|null=null;
  let limited=false;
  if(valid) {
    try {await limit("claim-preview",user.id,60,60);} catch {limited=true;}
    if(!limited){
      const {data,error}=await client.rpc("preview_claim",{p_token:token});
      if(!error)claim=data as Claim|null;
    }
  }
  return <MemberFrame lang={lang}>
    <SectionTitle title={t("Review your purchase","तुमची खरेदी तपासा")} description={claim ? t("Invoice","इनव्हॉइस")+" "+claim.invoice_number : undefined}/>
    {claim ? <Panel title={t("Purchase details","खरेदीचे तपशील")}><dl className="member-lines">
      <div><dt>{t("Eligible gold value","पात्र सोन्याचे मूल्य")}</dt><dd>{money(claim.gold,lang)}</dd></div>
      <div><dt>{t("Eligible making charges","पात्र घडणावळ")}</dt><dd>{money(claim.making,lang)}</dd></div>
      <div><dt>{t("Milestone","टप्पा")} {claim.milestone} / 5</dt><dd>{claim.rate}%</dd></div>
      <div className="member-highlight"><dt>{t("You save","तुमची बचत")}</dt><dd>{money(claim.discount,lang)}</dd></div>
      <div><dt>{t("Final making charges","अंतिम घडणावळ")}</dt><dd>{money(claim.final,lang)}</dd></div>
    </dl><p>{t("Valid until","वैधता")} {date(claim.expires_at,lang,true)} IST</p>
    {claim.status==="confirmed" ? <><p>{t("Already confirmed. Staff can now finalize your invoice after payment.","पुष्टी नोंदवली आहे. पेमेंटनंतर कर्मचारी बिल अंतिम करतील.")}</p><MemberLink href={"/app/history/"+claim.id+"?watch=1"}>{t("View purchase status","खरेदीची स्थिती पहा")}</MemberLink></> : <ActionForm action={confirmInvoice} button={t("Confirm purchase details","खरेदीच्या तपशीलांची पुष्टी करा")} lang={lang} primary>
      <input type="hidden" name="token" value={token}/><p>{t("Confirm the amounts with your bill. Staff will issue the stamp after payment.","बिलातील रकमांशी तपशील जुळतात याची खात्री करा. पेमेंटनंतर कर्मचारी स्टॅम्प देतील.")}</p>
    </ActionForm>}</Panel> : <Panel title={t("Claim unavailable","QR सध्या उपलब्ध नाही")}><p role="alert">{limited ? t("Too many requests or the service is unavailable. Please try again in a minute.","अनेक विनंत्या आल्या आहेत किंवा सेवा उपलब्ध नाही. एका मिनिटाने पुन्हा प्रयत्न करा.") : t("This QR may have expired, been used or revoked, or belong to another member. Ask the billing counter to check the invoice.","हा QR कालबाह्य, वापरलेला किंवा रद्द झालेला असू शकतो किंवा दुसऱ्या सदस्याचा असू शकतो. बिलिंग काउंटरवर चौकशी करा.")}</p>
      <MemberLink href="/app/scan">{t("Scan another invoice","दुसरा इनव्हॉइस स्कॅन करा")}</MemberLink><MemberLink href="/app/history">{t("View purchase history","खरेदी इतिहास पहा")}</MemberLink></Panel>}
  </MemberFrame>;
}
