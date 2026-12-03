import { notFound } from "next/navigation";
import Link from "next/link";
import { memberContext } from "@/components/customer/data";
import { Panel, SectionTitle, StampCard, RewardSummary } from "@/components/customer/frame";
import { Pages } from "@/components/customer/paging";
import { translator, date, pageNumber } from "@/components/customer/format";
import type { Wallet } from "@/components/customer/contracts";

export default async function Rewards({searchParams}:{searchParams:Promise<{cycle?:string;page?:string}>}) {
  const {client,lang,membership}=await memberContext();
  const t=translator(lang),query=await searchParams,page=pageNumber(query.page);
  const cycle=query.cycle?Number(query.cycle):null;
  if(cycle!==null && (!Number.isSafeInteger(cycle)||cycle<=0||cycle>2147483647))notFound();
  const [wallet,cards]=await Promise.all([
    client.rpc("member_wallet",{p_member:membership.id,p_cycle:cycle}),
    client.from("loyalty_cycles").select("id,cycle_number,started_at,status",{count:"exact"}).eq("membership_id",membership.id).order("cycle_number",{ascending:false}).range((page-1)*20,page*20-1),
  ]);
  if(wallet.error?.code==="P0002")notFound();
  if(wallet.error||cards.error) throw new Error("Unable to retrieve rewards.");
  const card=wallet.data as Wallet;
  return <><SectionTitle title={t("My rewards","माझे लाभ")}/>
    <div className="member-grid"><StampCard wallet={card} code={membership.membership_code} lang={lang}/><RewardSummary wallet={card} lang={lang}/></div>
    <Panel title={t("Stamp details","स्टॅम्प तपशील")}><ol className="member-milestones">
      {card.rates.map((rate,i)=>{
        const earned=card.earned.find(event=>event.milestone===i+1);
        return <li key={i}><span>{i+1}</span><div><strong>{earned?.rate ?? rate}% {t("off making charges","घडणावळीवर सवलत")}</strong>
          {earned ? <Link href={"/app/history/"+earned.purchase}>{earned.invoice} · {date(earned.earned,lang)}</Link> : <small>{card.state==="active" && i===card.earned.length ? t("Next eligible purchase","पुढील पात्र खरेदी") : t("Locked","बंद")}</small>}</div></li>;
      })}
    </ol></Panel>
    <Panel title={t("Card archive","कार्ड संग्रह")}>{cards.data?.map(c=><Link className="member-archive" key={c.id} href={"/app/rewards?cycle="+c.cycle_number+"&page="+page}><strong>{t("Card","कार्ड")} {c.cycle_number}</strong><span>{date(c.started_at,lang)} · {c.status==="completed" ? t("Completed","पूर्ण") : c.status==="expired" ? t("Expired","कालबाह्य") : t("Active","सक्रिय")}</span></Link>)}
      <Pages base="/app/rewards" page={page} total={cards.count??0} lang={lang}/></Panel></>;
}
