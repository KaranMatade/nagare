import { notFound } from "next/navigation";
import { z } from "zod";
import { memberContext } from "@/components/customer/data";
import { SectionTitle, Panel, MemberLink, purchaseState } from "@/components/customer/frame";
import { PurchaseWatch, StampPressed } from "@/components/customer/purchase-watch";
import { translator, money, date } from "@/components/customer/format";
import type { MemberPurchase, Wallet } from "@/components/customer/contracts";

export default async function Purchase({params,searchParams}:{params:Promise<{purchaseId:string}>;searchParams:Promise<{watch?:string}>}) {
  const {purchaseId}=await params;
  if(!z.uuid().safeParse(purchaseId).success)notFound();
  const {lang,client,membership}=await memberContext();
  const [record,events,returns,query]=await Promise.all([
    client.from("purchases").select("id,cycle_id,invoice_number,eligible_gold_value_paise,making_charges_paise,discount_rate,discount_amount_paise,final_making_charges_paise,milestone_number,status,created_at,finalized_at").eq("id",purchaseId).eq("membership_id",membership.id).maybeSingle(),
    client.from("stamp_events").select("event_type,created_at").eq("purchase_id",purchaseId),
    client.from("refunds").select("id,amount_paise,created_at").eq("purchase_id",purchaseId).order("created_at"),
    searchParams,
  ]);
  if(record.error||events.error||returns.error) throw new Error("Unable to retrieve purchase.");
  if(!record.data)notFound();
  const p=record.data as MemberPurchase,t=translator(lang);
  const reversed=events.data?.some(event=>event.event_type==="reversed");
  let completedCard:Wallet|undefined;
  if(p.status==="completed" && !reversed && p.milestone_number===5) {
    const cycle=await client.from("loyalty_cycles").select("cycle_number").eq("id",p.cycle_id).eq("membership_id",membership.id).single();
    if(cycle.error)throw new Error("Unable to retrieve reward card.");
    const result=await client.rpc("member_wallet",{p_member:membership.id,p_cycle:cycle.data.cycle_number});
    if(result.error)throw new Error("Unable to retrieve reward card.");
    completedCard=result.data as Wallet;
  }
  return <><SectionTitle title={p.invoice_number} description={purchaseState(p.status,lang)+" · "+date(p.finalized_at??p.created_at,lang,true)}/>
    {p.status==="completed" && !reversed && (query.watch==="1" || completedCard) && <StampPressed lang={lang} milestone={p.milestone_number}/>}
    {completedCard && <p>{t("Savings on this completed card","या पूर्ण कार्डवरील बचत")} <strong>{money(completedCard.cycleSavings,lang)}</strong></p>}
    <PurchaseWatch lang={lang} pending={p.status==="confirmed"}/>
    <Panel title={t("Purchase details","खरेदीचे तपशील")}><dl className="member-lines">
      <div><dt>{t("Eligible gold value","पात्र सोन्याचे मूल्य")}</dt><dd>{money(p.eligible_gold_value_paise,lang)}</dd></div>
      <div><dt>{t("Eligible making charges","पात्र घडणावळ")}</dt><dd>{money(p.making_charges_paise,lang)}</dd></div>
      <div><dt>{t("Milestone","टप्पा")} {p.milestone_number}</dt><dd>{p.discount_rate}%</dd></div>
      <div className="member-highlight"><dt>{t("Making-charge discount","घडणावळीतील सवलत")}</dt><dd>{money(p.discount_amount_paise,lang)}</dd></div>
      <div><dt>{t("Final making charges","अंतिम घडणावळ")}</dt><dd>{money(p.final_making_charges_paise,lang)}</dd></div>
    </dl></Panel>
    {Boolean(returns.data?.length) && <Panel title={t("Adjustments","समायोजने")}>
      {returns.data?.map(r=><p key={r.id}>{date(r.created_at,lang)} · {money(r.amount_paise,lang)} {t("refunded eligible value","परत केलेले पात्र मूल्य")}</p>)}
      {reversed && <p>{t("The store reversed the stamp on this invoice.","दुकानाने या बिलावरील स्टॅम्प परत घेतला.")}</p>}
    </Panel>}
    <div className="member-actions"><MemberLink href="/app/history">{t("All purchases","सर्व खरेदी")}</MemberLink><MemberLink href="/app/rewards">{t("My rewards","माझे लाभ")}</MemberLink></div>
  </>;
}
