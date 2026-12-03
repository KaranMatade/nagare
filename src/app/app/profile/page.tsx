import { LogOut } from "lucide-react";
import { logout } from "@/lib/auth-actions";
import { memberContext } from "@/components/customer/data";
import { SectionTitle,Panel } from "@/components/customer/frame";
import { ActionForm } from "@/components/customer/action-form";
import { requestData, savePreferences } from "@/components/customer/actions";
import { translator, date } from "@/components/customer/format";

export default async function Profile() {
  const {client,user,profile,membership,lang}=await memberContext(),t=translator(lang);
  const [consents,requests]=await Promise.all([
    client.from("consents").select("consent_type").eq("customer_id",user.id).is("revoked_at",null),
    client.from("member_data_requests").select("id,kind,status,created_at").eq("membership_id",membership.id).order("created_at",{ascending:false}).limit(20),
  ]);
  if(consents.error||requests.error)throw new Error("Unable to retrieve preferences.");
  const granted=new Set(consents.data?.map(x=>x.consent_type));
  return <><SectionTitle title={t("My profile","माझे प्रोफाइल")} description={t("Member since ","सदस्यत्व दिनांक ")+date(membership.created_at,lang)}/>
    <div className="member-grid member-profile"><section className="member-panel" id="preferences"><h2>{t("Personal preferences","वैयक्तिक पसंती")}</h2>
      <ActionForm action={savePreferences} button={t("Save preferences","पसंती जतन करा")} lang={lang} primary>
        <label>{t("Full name","पूर्ण नाव")}<input name="fullName" required maxLength={100} autoComplete="name" defaultValue={profile.full_name}/></label>
        <p>{t("Verified mobile","सत्यापित मोबाइल")} · +91 •••••• {String(profile.phone_e164).slice(-4)}</p>
        <label>{t("Display language","भाषा")}<select name="language" defaultValue={lang}><option value="en">English</option><option value="mr" lang="mr">मराठी</option></select></label>
        <fieldset><legend>{t("Optional communications","ऐच्छिक संपर्क")}</legend>
          {([
            ["sms",t("SMS purchase updates","SMS खरेदी सूचना")],
            ["whatsapp",t("WhatsApp purchase updates","WhatsApp खरेदी सूचना")],
            ...(user.email_confirmed_at ? [["email",t("Email purchase updates","ईमेल खरेदी सूचना")]] : []),
            ["marketing",t("Promotional messages from the store","दुकानाकडून प्रचारात्मक संदेश")],
          ] as const).map(([key,label])=><label key={key} className="member-check"><input type="checkbox" name="channels" value={key} defaultChecked={granted.has(key)}/>{label}</label>)}
        </fieldset>
      </ActionForm></section>
      <div className="member-stack"><Panel title={t("Privacy requests","गोपनीयता विनंत्या")}>
        <p>{t("Ask the owner for a copy of your data or a review for deletion. The owner will check your request and any billing records that must be retained.","तुमच्या माहितीची प्रत किंवा माहिती हटवण्याची विनंती मालकांकडे करा. मालक विनंती आणि ठेवणे आवश्यक असलेली बिलांची नोंद तपासतील.")}</p>
        <ActionForm action={requestData} lang={lang} button={t("Send request","विनंती पाठवा")}><label>{t("Request type","विनंती प्रकार")}<select name="kind"><option value="export">{t("Copy of my data","माझ्या माहितीची प्रत")}</option><option value="deletion">{t("Account deletion review","खाते हटवण्याची विनंती")}</option></select></label></ActionForm>
        {requests.data?.map(r=><p className="member-request" key={r.id}>{r.kind==="export" ? t("Data copy","माहितीची प्रत") : t("Deletion review","खाते हटवणे")} · {r.status==="pending" ? t("Pending","प्रलंबित") : t("Resolved","निकाली")}<small>{date(r.created_at,lang)}</small></p>)}
      </Panel><form action={logout}><button type="submit" className="member-button"><LogOut size={18} aria-hidden/>{t("Sign out","लॉगआउट")}</button></form></div>
    </div></>;
}
