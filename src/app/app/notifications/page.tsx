import { BellRing } from "lucide-react";
import { memberContext } from "@/components/customer/data";
import { Panel, SectionTitle } from "@/components/customer/frame";
import { ActionForm } from "@/components/customer/action-form";
import { markRead } from "@/components/customer/actions";
import { Pages } from "@/components/customer/paging";
import { translator, date, money, pageNumber, type Language } from "@/components/customer/format";
import type { Notice } from "@/components/customer/contracts";

function noticeText(note:Notice,lang:Language) {
  const t=translator(lang),p=note.payload;
  switch(note.template) {
    case "membership_created":return t("Welcome to Suvarn Labh. Your membership card is ready.","सुवर्ण लाभ योजनेत आपले स्वागत आहे! तुमचे सदस्यत्व कार्ड तयार आहे.");
    case "purchase_finalized":return t("Invoice "+p.invoice+" finalized. Stamp "+p.milestone+" of 5 earned. "+p.rate+"% off making charges saved "+money(p.discount??0,lang)+".","इनव्हॉइस "+p.invoice+" पूर्ण झाला. ५ पैकी "+p.milestone+" स्टॅम्प मिळाले. घडणावळीवर "+p.rate+"% सवलतीमुळे "+money(p.discount??0,lang)+" बचत झाली.");
    case "cycle_completed":return t("All five stamps collected. Your completed card is in My rewards.","पाचही स्टॅम्प मिळाले! पूर्ण कार्ड माझे लाभ मध्ये पहा.");
    case "refund_recorded":
    case "refund_adjustment":return t("The store recorded a refund adjustment. Check your purchase history for details.","दुकानाने परताव्याचे समायोजन नोंदवले आहे. तपशील खरेदी इतिहासात पहा.");
    default:return t("There is an update to your membership. Check your rewards and purchase history.","तुमचे सदस्यत्व अद्ययावत झाले आहे. लाभ व खरेदी इतिहास पहा.");
  }
}
export default async function Notifications({searchParams}:{searchParams:Promise<{page?:string}>}) {
  const {client,user,lang}=await memberContext();
  const page=pageNumber((await searchParams).page),t=translator(lang);
  const {data,count,error}=await client.from("notifications").select("id,template,payload,created_at,read_at",{count:"exact"}).eq("customer_id",user.id).eq("channel","in_app").order("created_at",{ascending:false}).order("id").range((page-1)*20,page*20-1);
  if(error)throw new Error("Unable to load notifications.");
  const notes=(data??[]) as Notice[],unread=notes.filter(n=>!n.read_at);
  return <><SectionTitle title={t("Notifications","सूचना")}/>
    <Panel title={t("Membership updates","सदस्यत्वातील बदल")}>
      {unread.length>0 && <ActionForm action={markRead} lang={lang} button={t("Mark this page as read","हे पृष्ठ वाचले म्हणून नोंदवा")}>{unread.map(n=><input key={n.id} type="hidden" name="notice" value={n.id}/>)}</ActionForm>}
      {notes.map(n=><article className="member-notice" key={n.id}><BellRing size={20} aria-hidden/><div><small>{date(n.created_at,lang,true)}{!n.read_at && " · "+t("Unread","न वाचलेले")}</small><p>{noticeText(n,lang)}</p></div></article>)}
      {!notes.length && <p>{t("No notifications on this page.","या पृष्ठावर सूचना नाहीत.")}</p>}
    </Panel><Pages base="/app/notifications" page={page} total={count??0} lang={lang}/></>;
}
