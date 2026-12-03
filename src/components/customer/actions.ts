"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { memberContext } from "./data";
import { translator } from "./format";
import { limit } from "@/lib/limits";

export async function switchLanguage(form: FormData) {
  const { client, lang } = await memberContext();
  const selected = z.enum(["en", "mr"]).safeParse(form.get("language"));
  if (!selected.success) return {error:translator(lang)("Unknown language.","भाषा अवैध आहे.")};
  const { error } = await client.rpc("set_member_language", {p_language:selected.data});
  if (error) return {error:translator(lang)("Could not switch language.","भाषा बदलता आली नाही.")};
  (await cookies()).set("sl-lang",selected.data,{sameSite:"lax",path:"/",secure:process.env.NODE_ENV==="production",maxAge:31536000});
  revalidatePath("/app","layout");
  return {};
}

export async function savePreferences(form: FormData) {
  const {client,membership,lang}=await memberContext("/app/profile");
  const t=translator(lang);
  const result=z.object({
    fullName:z.string().trim().min(1).max(100),language:z.enum(["en","mr"]),
    channels:z.array(z.enum(["marketing","sms","whatsapp","email"])).max(4),
  }).safeParse({fullName:form.get("fullName"),language:form.get("language"),channels:form.getAll("channels")});
  if(!result.success) return {error:t("Enter your full name and a supported language.","पूर्ण नाव आणि उपलब्ध भाषा निवडा.")};
  const {error}=await client.rpc("update_member_settings",{p_member:membership.id,p_name:result.data.fullName,p_language:result.data.language,p_channels:result.data.channels});
  if(error) return {error:t("Settings could not be saved. Please try again.","सेटिंग्ज जतन झाल्या नाहीत. पुन्हा प्रयत्न करा.")};
  (await cookies()).set("sl-lang",result.data.language,{sameSite:"lax",path:"/",secure:process.env.NODE_ENV==="production",maxAge:31536000});
  revalidatePath("/app","layout");
  return {message:translator(result.data.language)("Preferences saved.","पसंती जतन केली.")};
}

export async function requestData(form:FormData) {
  const {client,membership,lang}=await memberContext("/app/profile");
  const kind=z.enum(["export","deletion"]).safeParse(form.get("kind"));
  if(!kind.success) return {error:translator(lang)("Invalid request.","विनंती अवैध आहे.")};
  const {error}=await client.rpc("request_member_data",{p_member:membership.id,p_kind:kind.data});
  if(error) return {error:translator(lang)("Request could not be recorded.","विनंती नोंदवण्यात अडचण आली.")};
  revalidatePath("/app/profile");
  return {message:translator(lang)("Your request is with the store owner.","तुमची विनंती दुकानाच्या मालकांकडे पाठवली आहे.")};
}

export async function markRead(form:FormData) {
  const {client,lang}=await memberContext("/app/notifications");
  const ids=z.array(z.uuid()).min(1).max(50).safeParse(form.getAll("notice"));
  if(!ids.success) return {error:translator(lang)("Select valid notifications.","वैध सूचना निवडा.")};
  const {error}=await client.rpc("read_member_notices",{p_ids:ids.data});
  if(error) return {error:translator(lang)("Please try again.","पुन्हा प्रयत्न करा.")};
  revalidatePath("/app/notifications");
  return {message:translator(lang)("Notifications marked as read.","सूचना वाचलेल्या म्हणून नोंदवल्या.")};
}

export async function confirmInvoice(form:FormData) {
  const token=form.get("token");
  const {client,user,lang}=await memberContext(typeof token==="string" && /^[a-f0-9]{64}$/.test(token) ? "/claim/"+token : "/app/scan");
  const t=translator(lang);
  if(typeof token!=="string" || !/^[a-f0-9]{64}$/.test(token)) return {error:t("Invalid invoice code.","इनव्हॉइस कोड अवैध आहे.")};
  try {
    await limit("member-claim", user.id, 30, 60);
  } catch { return {error:t("Please wait a minute and try again.","एक मिनिट थांबून पुन्हा प्रयत्न करा.")}; }
  const {data,error}=await client.rpc("confirm_claim",{p_token:token});
  if(error || !data?.id) return {error:t("Confirmation failed. Ask the billing staff to check this invoice or issue a fresh QR.","पुष्टी झाली नाही. कर्मचाऱ्यांना इनव्हॉइस तपासण्यास किंवा नवीन QR देण्यास सांगा.")};
  revalidatePath("/app/history");
  redirect("/app/history/"+data.id+"?watch=1");
}
