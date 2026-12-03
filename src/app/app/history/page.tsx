import { memberContext, memberWallet } from "@/components/customer/data";
import { SectionTitle, Panel, PurchaseRow } from "@/components/customer/frame";
import { Pages } from "@/components/customer/paging";
import { pageNumber, translator, money } from "@/components/customer/format";
import type { MemberPurchase } from "@/components/customer/contracts";

export default async function History({searchParams}:{searchParams:Promise<{page?:string}>}) {
  const [{lang,client,membership},wallet,query]=await Promise.all([memberContext(),memberWallet(),searchParams]);
  const t=translator(lang),page=pageNumber(query.page);
  const {data,count,error}=await client.from("purchases").select("id,cycle_id,invoice_number,eligible_gold_value_paise,making_charges_paise,discount_rate,discount_amount_paise,final_making_charges_paise,milestone_number,status,created_at,finalized_at",{count:"exact"})
    .eq("membership_id",membership.id).order("created_at",{ascending:false}).order("id").range((page-1)*20,page*20-1);
  if(error)throw new Error("Unable to load history.");
  return <><SectionTitle title={t("Purchase history","खरेदी इतिहास")} description={t("Total discounts on finalized invoices","पूर्ण झालेल्या बिलांवरील एकूण सवलत")+" · "+money(wallet.totalSavings,lang)}/>
    <Panel title={t("Your invoices","तुमची बिले")}>{data?.length ? (data as MemberPurchase[]).map(p=><PurchaseRow key={p.id} purchase={p} lang={lang}/>) : <p>{t("No invoices on this page.","या पृष्ठावर बिले उपलब्ध नाहीत.")}</p>}</Panel>
    <Pages base="/app/history" lang={lang} page={page} total={count??0}/></>;
}
