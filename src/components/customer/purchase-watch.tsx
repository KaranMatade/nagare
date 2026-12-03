"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { translator, type Language } from "./format";

export function PurchaseWatch({lang,pending}:{lang:Language;pending:boolean}) {
  const router=useRouter();
  const [busy,start]=useTransition();
  const t=translator(lang);
  useEffect(()=>{
    if(!pending)return;
    const id=window.setInterval(()=>{if(navigator.onLine && document.visibilityState==="visible")start(()=>router.refresh());},8000);
    return ()=>window.clearInterval(id);
  },[pending,router]);
  if(!pending)return null;
  return <div className="member-await"><p>{t("Your confirmation is recorded. The billing staff will issue your stamp after payment.","तुमची पुष्टी नोंदली आहे. पेमेंट झाल्यावर बिलिंग कर्मचारी स्टॅम्प देतील.")}</p>
    <button className="member-button" type="button" disabled={busy} onClick={()=>start(()=>router.refresh())}>{t("Check status","स्थिती तपासा")}</button></div>;
}

export function StampPressed({lang,milestone}:{lang:Language;milestone:number}) {
  const t=translator(lang),reduced=useReducedMotion();
  return <div className="member-success" role="status"><motion.div className="stamp-success-icon" initial={reduced ? false : {scale:1.25,opacity:0}} animate={{scale:1,opacity:1}} transition={{duration:0.3}}><Check aria-hidden size={34}/></motion.div>
    <h2>{milestone===5 ? t("Five stamps collected","पाचही स्टॅम्प मिळाले") : t("Digital stamp added","डिजिटल स्टॅम्प मिळाला")}</h2>
    <p>{t("Milestone","टप्पा")} {milestone} / 5</p></div>;
}
