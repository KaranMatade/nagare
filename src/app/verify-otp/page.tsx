import Link from "next/link";
import { PublicFrame } from "@/components/public/frame";
import { publicLanguage } from "@/components/public/language";
import { OtpForm } from "@/components/public/auth-ui";
import { AuthShell } from "@/components/public/auth-shell";
import { getPendingOtp } from "@/lib/auth-flow";

function maskEmail(email: string) {
  const [user, domain] = email.split("@");
  if (!user || !domain) return email;
  return user.slice(0, 2) + "***@" + domain;
}

export default async function VerifyOtp() {
  const [lang,session] = await Promise.all([publicLanguage(),getPendingOtp()]);
  const mr = lang === "mr";
  const back = session ? (session.mode === "join" ? "/join/" + encodeURIComponent(session.slug) : "/login") + (session.next ? "?next=" + encodeURIComponent(session.next) : "") : "/login";
  const channel = session?.channel === "email" ? "email" : "sms";
  const targetLabel = session
    ? (channel === "email" && session.email ? maskEmail(session.email) : "•••• " + session.phone.slice(-4))
    : "";
  return <PublicFrame lang={lang}><AuthShell lang={lang}>{session ?
    <OtpForm lang={lang} targetLabel={targetLabel} channel={channel} readyAt={session.readyAt} expiresAt={session.expiresAt} back={back}/> :
    <><h1>{mr ? "नवीन OTP मिळवा" : "Request a new code."}</h1><p className="sl-form-lede">{mr ? "सध्या सक्रिय OTP सत्र नाही. तुमचा मोबाइल क्रमांक पुन्हा द्या." : "There is no active verification session. Enter your mobile number to request a code."}</p><Link className="sl-button sl-dark" href="/login">{mr ? "लॉगिनकडे जा" : "Go to login"}</Link></>}</AuthShell></PublicFrame>;
}
