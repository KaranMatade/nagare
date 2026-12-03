"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, unstable_rethrow } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, Mail, Smartphone } from "lucide-react";
import { emailSchema, phoneSchema } from "@/lib/validation";
import { completeOAuthEnrollment, requestEmailOtp, requestOtp, resendOtp, startGoogleAuth, verifyOtp } from "@/lib/auth-actions";
import type { PublicLanguage } from "./language";

type EntryProps = {
  lang: PublicLanguage;
  mode: "join" | "login";
  slug: string;
  next: string;
  active: boolean;
  authReady?: boolean;
  emailReady?: boolean;
  googleReady?: boolean;
  oauthUser?: { name: string; email: string } | null;
};

function GoogleButton({ lang, slug, next }: { lang: PublicLanguage; slug: string; next: string }) {
  const mr = lang === "mr";
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  return (
    <div className="sl-oauth-block">
      <div className="sl-auth-divider"><span>{mr ? "किंवा" : "or"}</span></div>
      <button
        type="button"
        className="sl-button sl-google-btn"
        disabled={pending}
        onClick={() => {
          setError("");
          const form = new FormData();
          form.set("storeSlug", slug);
          form.set("next", next);
          startTransition(async () => {
            try {
              const res = await startGoogleAuth(form);
              if (res?.error) setError(res.error);
            } catch (cause) {
              unstable_rethrow(cause);
              setError(mr ? "Google लॉगिन सुरू होऊ शकले नाही." : "Could not start Google sign-in.");
            }
          });
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"/>
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"/>
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"/>
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"/>
        </svg>
        {pending ? (mr ? "जोडत आहे…" : "Connecting…") : (mr ? "Google ने पुढे जा" : "Continue with Google")}
      </button>
      {error && <p className="sl-feedback sl-error" role="alert">{error}</p>}
    </div>
  );
}

function OAuthFinishForm({ lang, slug, next, oauthUser }: { lang: PublicLanguage; slug: string; next: string; oauthUser: { name: string; email: string } }) {
  const mr = lang === "mr";
  const schema = z.object({
    fullName: z.string().trim().min(2, mr ? "तुमचे पूर्ण नाव द्या." : "Enter your full name.").max(100),
    phone: z.string().trim().refine((v) => phoneSchema.safeParse(v).success, mr ? "वैध १० अंकी भारतीय मोबाइल क्रमांक द्या." : "Enter a valid 10-digit Indian mobile number."),
    terms: z.boolean().refine(Boolean, mr ? "पुढे जाण्यासाठी अटी स्वीकारा." : "Accept the terms to join."),
    marketing: z.boolean().optional(),
  });
  type Fields = z.infer<typeof schema>;
  const { register, handleSubmit, formState: { errors } } = useForm<Fields>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: oauthUser.name, phone: "", terms: false, marketing: false },
  });
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <h1>{mr ? "नोंदणी पूर्ण करा" : "Complete your membership."}</h1>
      <p className="sl-form-lede">
        {mr
          ? `${oauthUser.email} या Google खात्याद्वारे लॉगिन झाले आहे. काउंटरवरील बिलांसाठी तुमचा मोबाइल क्रमांक जोडा.`
          : `Signed in as ${oauthUser.email}. Add your mobile number so counter staff can look up your card.`}
      </p>
      <form
        noValidate
        onSubmit={handleSubmit((fields) => {
          if (pending) return;
          setError("");
          const form = new FormData();
          form.set("storeSlug", slug);
          form.set("next", next);
          form.set("fullName", fields.fullName);
          form.set("phone", fields.phone);
          if (fields.terms) form.set("terms", "on");
          if (fields.marketing) form.set("marketing", "on");
          startTransition(async () => {
            try {
              const res = await completeOAuthEnrollment(form);
              if (res?.error) setError(res.error);
            } catch (cause) {
              unstable_rethrow(cause);
              setError(mr ? "नोंदणी पूर्ण होऊ शकली नाही." : "Could not finish enrollment. Please try again.");
            }
          });
        })}
      >
        <label className="sl-field">
          <span>{mr ? "पूर्ण नाव" : "Full name"}</span>
          <input autoComplete="name" maxLength={100} aria-invalid={!!errors.fullName} {...register("fullName")} />
          {errors.fullName && <small className="sl-field-error">{errors.fullName.message}</small>}
        </label>
        <label className="sl-field">
          <span>{mr ? "भारतीय मोबाइल क्रमांक" : "Indian mobile number"}</span>
          <div className="sl-phone">
            <span aria-hidden="true">+91</span>
            <input inputMode="numeric" type="tel" autoComplete="tel-national" maxLength={24} aria-invalid={!!errors.phone} {...register("phone")} />
          </div>
          {errors.phone && <small className="sl-field-error">{errors.phone.message}</small>}
        </label>
        <label className="sl-check">
          <input type="checkbox" aria-invalid={!!errors.terms} {...register("terms")} />
          <span>{mr ? <>मी <Link href="/terms" target="_blank">योजनेच्या अटी</Link> आणि <Link href="/privacy" target="_blank">गोपनीयता धोरण</Link> स्वीकारतो / स्वीकारते.</> : <>I accept the <Link href="/terms" target="_blank">scheme terms</Link> and <Link href="/privacy" target="_blank">privacy policy</Link>.</>}</span>
        </label>
        {errors.terms && <p className="sl-field-error">{errors.terms.message}</p>}
        <label className="sl-check">
          <input type="checkbox" {...register("marketing")} />
          <span>{mr ? "दुकानाकडून विपणन संदेश मिळवण्यास मी संमती देतो / देते (ऐच्छिक)." : "I would like to receive marketing updates from the store (optional)."}</span>
        </label>
        {error && <p className="sl-feedback sl-error" role="alert">{error}</p>}
        <button type="submit" className="sl-button sl-dark" disabled={pending}>
          {pending ? (mr ? "जतन करत आहे…" : "Saving…") : (mr ? "सदस्यत्व कार्ड उघडा" : "Open my stamp card")} <ArrowRight size={17}/>
        </button>
      </form>
    </>
  );
}

export function AuthEntry({
  lang,
  mode,
  slug,
  next,
  active,
  authReady = active,
  emailReady = false,
  googleReady = false,
  oauthUser = null,
}: EntryProps) {
  const mr = lang === "mr";
  const join = mode === "join";
  const [channel, setChannel] = useState<"sms" | "email">(authReady ? "sms" : emailReady ? "email" : "sms");

  const phoneFormSchema = z.object({
    phone: z.string().trim().refine(value => phoneSchema.safeParse(value).success, mr ? "वैध १० अंकी भारतीय मोबाइल क्रमांक द्या." : "Enter a valid 10-digit Indian mobile number."),
    fullName: join ? z.string().trim().min(2, mr ? "तुमचे पूर्ण नाव द्या." : "Enter your full name.").max(100) : z.string().optional(),
    terms: join ? z.boolean().refine(Boolean, mr ? "पुढे जाण्यासाठी अटी स्वीकारा." : "Accept the terms to join.") : z.boolean().optional(),
    marketing: z.boolean().optional(),
  });
  type PhoneFields = z.infer<typeof phoneFormSchema>;
  const phoneForm = useForm<PhoneFields>({
    resolver: zodResolver(phoneFormSchema),
    defaultValues: { fullName: "", phone: "", terms: false, marketing: false },
  });

  const emailFormSchema = z.object({
    email: z.string().trim().refine(value => emailSchema.safeParse(value).success, mr ? "वैध ईमेल पत्ता द्या." : "Enter a valid email address."),
    phone: join ? z.string().trim().refine(value => phoneSchema.safeParse(value).success, mr ? "वैध १० अंकी भारतीय मोबाइल क्रमांक द्या." : "Enter a valid 10-digit Indian mobile number.") : z.string().optional(),
    fullName: join ? z.string().trim().min(2, mr ? "तुमचे पूर्ण नाव द्या." : "Enter your full name.").max(100) : z.string().optional(),
    terms: join ? z.boolean().refine(Boolean, mr ? "पुढे जाण्यासाठी अटी स्वीकारा." : "Accept the terms to join.") : z.boolean().optional(),
    marketing: z.boolean().optional(),
  });
  type EmailFields = z.infer<typeof emailFormSchema>;
  const emailForm = useForm<EmailFields>({
    resolver: zodResolver(emailFormSchema),
    defaultValues: { email: "", fullName: "", phone: "", terms: false, marketing: false },
  });

  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  if (join && oauthUser) {
    return <OAuthFinishForm lang={lang} slug={slug} next={next} oauthUser={oauthUser} />;
  }

  function submitPhone(fields: PhoneFields) {
    if (pending) return;
    setError("");
    const form = new FormData();
    form.set("mode", mode); form.set("phone", fields.phone); form.set("storeSlug", slug); form.set("next", next);
    if (join) { form.set("fullName", fields.fullName ?? ""); if (fields.terms) form.set("terms", "on"); if (fields.marketing) form.set("marketing", "on"); }
    startTransition(async () => {
      try { const result = await requestOtp(form); if (result?.error) setError(result.error); }
      catch (cause) { unstable_rethrow(cause); setError(mr ? "सेवेशी संपर्क झाला नाही. पुन्हा प्रयत्न करा." : "Could not reach the sign-in service. Please try again."); }
    });
  }

  function submitEmail(fields: EmailFields) {
    if (pending) return;
    setError("");
    const form = new FormData();
    form.set("mode", mode); form.set("email", fields.email); form.set("storeSlug", slug); form.set("next", next);
    if (join) {
      form.set("fullName", fields.fullName ?? "");
      form.set("phone", fields.phone ?? "");
      if (fields.terms) form.set("terms", "on");
      if (fields.marketing) form.set("marketing", "on");
    }
    startTransition(async () => {
      try { const result = await requestEmailOtp(form); if (result?.error) setError(result.error); }
      catch (cause) { unstable_rethrow(cause); setError(mr ? "ईमेल सेवेशी संपर्क झाला नाही. पुन्हा प्रयत्न करा." : "Could not reach the email sign-in service. Please try again."); }
    });
  }

  const showMethodTabs = emailReady;
  const mobileUnavailableMsg = !join && !active
    ? (mr ? "मोबाइल लॉगिन सध्या उपलब्ध नाही. कृपया दुकानाशी संपर्क साधा." : "Mobile login is awaiting SMS service setup. Please contact the store.")
    : join && !authReady
      ? (mr ? "नवीन नोंदणीसाठी मोबाइल OTP सेवा सध्या कार्यान्वित होत आहे. कृपया दुकानाशी संपर्क साधा." : "Enrollment OTP is awaiting SMS service setup. Please contact the store.")
      : join && !active
        ? (mr ? "या दुकानात सध्या नवीन नोंदणी बंद आहे." : "Enrollment is currently closed at this store.")
        : null;

  return <>
    <h1>{join ? (mr ? "सुवर्ण लाभमध्ये सामील व्हा" : "Join Suvarn Labh.") : (mr ? "खात्यात लॉगिन करा" : "Welcome back.")}</h1>
    <p className="sl-form-lede">
      {join
        ? (mr ? "डिजिटल स्टॅम्प कार्ड मिळवण्यासाठी तुमचा मोबाइल किंवा ईमेल पडताळा." : "Verify your mobile number or email to open your digital stamp card.")
        : (mr ? "नोंदणीकृत मोबाइल किंवा ईमेलवर सहा अंकी कोड मिळवा." : "We’ll send a six-digit verification code to open your membership card.")}
    </p>

    {mobileUnavailableMsg && (
      <p className={join && authReady && !active ? "sl-feedback sl-error" : "sl-feedback"} role="status">
        {mobileUnavailableMsg}
      </p>
    )}

    {showMethodTabs && (
      <div className="sl-auth-tabs" role="tablist" aria-label={mr ? "लॉगिन पर्याय" : "Sign-in method"}>
        <button
          type="button"
          role="tab"
          aria-selected={channel === "email"}
          className={channel === "email" ? "is-active" : undefined}
          onClick={() => { setChannel("email"); setError(""); }}
        >
          <Mail size={15} aria-hidden="true" />
          {mr ? "ईमेल कोड (मोफत)" : "Email code (Free)"}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={channel === "sms"}
          className={channel === "sms" ? "is-active" : undefined}
          onClick={() => { setChannel("sms"); setError(""); }}
        >
          <Smartphone size={15} aria-hidden="true" />
          {mr ? "मोबाइल OTP" : "Mobile OTP"}
        </button>
      </div>
    )}

    {channel === "sms" && !mobileUnavailableMsg && (
      <form onSubmit={phoneForm.handleSubmit(submitPhone)} noValidate>
        {join && <label className="sl-field"><span>{mr ? "पूर्ण नाव" : "Full name"}</span><input autoComplete="name" maxLength={100} aria-invalid={!!phoneForm.formState.errors.fullName} aria-describedby={phoneForm.formState.errors.fullName ? "sl-name-error" : undefined} {...phoneForm.register("fullName")}/>{phoneForm.formState.errors.fullName && <small id="sl-name-error" className="sl-field-error">{phoneForm.formState.errors.fullName.message}</small>}</label>}
        <label className="sl-field"><span>{mr ? "भारतीय मोबाइल क्रमांक" : "Indian mobile number"}</span><div className="sl-phone"><span aria-hidden="true">+91</span><input inputMode="numeric" type="tel" autoComplete="tel-national" maxLength={24} aria-invalid={!!phoneForm.formState.errors.phone} aria-describedby={phoneForm.formState.errors.phone ? "sl-phone-error" : undefined} {...phoneForm.register("phone")}/></div>{phoneForm.formState.errors.phone && <small id="sl-phone-error" className="sl-field-error">{phoneForm.formState.errors.phone.message}</small>}</label>
        {join && <>
          <label className="sl-check"><input type="checkbox" aria-invalid={!!phoneForm.formState.errors.terms} aria-describedby={phoneForm.formState.errors.terms ? "sl-terms-error" : undefined} {...phoneForm.register("terms")}/><span>{mr ? <>मी <Link href="/terms" target="_blank">योजनेच्या अटी</Link> आणि <Link href="/privacy" target="_blank">गोपनीयता धोरण</Link> स्वीकारतो / स्वीकारते.</> : <>I accept the <Link href="/terms" target="_blank">scheme terms</Link> and <Link href="/privacy" target="_blank">privacy policy</Link>.</>}</span></label>
          {phoneForm.formState.errors.terms && <p id="sl-terms-error" className="sl-field-error">{phoneForm.formState.errors.terms.message}</p>}
          <label className="sl-check"><input type="checkbox" {...phoneForm.register("marketing")}/><span>{mr ? "दुकानाकडून विपणन संदेश मिळवण्यास मी संमती देतो / देते (ऐच्छिक)." : "I would like to receive marketing updates from the store (optional)."}</span></label>
        </>}
        {error && <p className="sl-feedback sl-error" role="alert">{error}</p>}
        <button type="submit" className="sl-button sl-dark" disabled={pending}>{pending ? (mr ? "पाठवत आहे…" : "Sending…") : (mr ? "OTP पाठवा" : "Send OTP")} <ArrowRight size={17}/></button>
      </form>
    )}

    {channel === "email" && emailReady && (
      <form onSubmit={emailForm.handleSubmit(submitEmail)} noValidate>
        {join && <label className="sl-field"><span>{mr ? "पूर्ण नाव" : "Full name"}</span><input autoComplete="name" maxLength={100} aria-invalid={!!emailForm.formState.errors.fullName} {...emailForm.register("fullName")}/>{emailForm.formState.errors.fullName && <small className="sl-field-error">{emailForm.formState.errors.fullName.message}</small>}</label>}
        <label className="sl-field"><span>{mr ? "ईमेल पत्ता" : "Email address"}</span><input type="email" autoComplete="email" maxLength={254} aria-invalid={!!emailForm.formState.errors.email} {...emailForm.register("email")}/>{emailForm.formState.errors.email && <small className="sl-field-error">{emailForm.formState.errors.email.message}</small>}</label>
        {join && <label className="sl-field"><span>{mr ? "भारतीय मोबाइल क्रमांक (काउंटर बिलांसाठी)" : "Indian mobile number (for counter lookup)"}</span><div className="sl-phone"><span aria-hidden="true">+91</span><input inputMode="numeric" type="tel" autoComplete="tel-national" maxLength={24} aria-invalid={!!emailForm.formState.errors.phone} {...emailForm.register("phone")}/></div>{emailForm.formState.errors.phone && <small className="sl-field-error">{emailForm.formState.errors.phone.message}</small>}</label>}
        {join && <>
          <label className="sl-check"><input type="checkbox" aria-invalid={!!emailForm.formState.errors.terms} {...emailForm.register("terms")}/><span>{mr ? <>मी <Link href="/terms" target="_blank">योजनेच्या अटी</Link> आणि <Link href="/privacy" target="_blank">गोपनीयता धोरण</Link> स्वीकारतो / स्वीकारते.</> : <>I accept the <Link href="/terms" target="_blank">scheme terms</Link> and <Link href="/privacy" target="_blank">privacy policy</Link>.</>}</span></label>
          {emailForm.formState.errors.terms && <p className="sl-field-error">{emailForm.formState.errors.terms.message}</p>}
          <label className="sl-check"><input type="checkbox" {...emailForm.register("marketing")}/><span>{mr ? "दुकानाकडून विपणन संदेश मिळवण्यास मी संमती देतो / देते (ऐच्छिक)." : "I would like to receive marketing updates from the store (optional)."}</span></label>
        </>}
        {error && <p className="sl-feedback sl-error" role="alert">{error}</p>}
        <button type="submit" className="sl-button sl-dark" disabled={pending}>{pending ? (mr ? "पाठवत आहे…" : "Sending…") : (mr ? "ईमेल कोड पाठवा" : "Send email code")} <ArrowRight size={17}/></button>
      </form>
    )}

    {googleReady && <GoogleButton lang={lang} slug={slug} next={next} />}

    <p className="sl-auth-note">{join ? (mr ? "आधीपासून सदस्य आहात?" : "Already a member?") : (mr ? "पहिलीच भेट?" : "New to Suvarn Labh?")} <Link href={(join ? "/login" : "/join/" + encodeURIComponent(slug)) + (next ? "?next=" + encodeURIComponent(next) : "")}>{join ? (mr ? "लॉगिन करा" : "Log in") : (mr ? "नोंदणी करा" : "Join rewards")}</Link></p>
    {!join && <p className="sl-auth-note"><Link href="/contact">{mr ? "मोबाइल क्रमांक उपलब्ध नाही?" : "Lost access to your number?"}</Link></p>}
  </>;
}

type OtpProps = { lang: PublicLanguage; targetLabel: string; channel: "sms" | "email"; readyAt: number; expiresAt: number; back: string };
export function OtpForm({lang,targetLabel,channel,readyAt,expiresAt,back}: OtpProps) {
  const mr = lang === "mr";
  const router = useRouter();
  const [clock, setClock] = useState<number | null>(null);
  const [pending,startTransition] = useTransition();
  const [otp,setOtp] = useState("");
  const [feedback,setFeedback] = useState<{ message: string; error: boolean } | null>(null);
  useEffect(() => { const tick = () => setClock(Date.now()); const kickoff = setTimeout(tick,0); const interval = setInterval(tick,1000); return () => {clearTimeout(kickoff);clearInterval(interval);}; }, []);
  const expired = clock !== null && clock >= expiresAt;
  const seconds = clock === null ? null : Math.max(0,Math.ceil((readyAt-clock)/1000));
  function submit(resending: boolean) {
    if (pending) return;
    if (!resending && !/^\d{6}$/.test(otp)) { setFeedback({message:mr ? "सहा अंकी कोड द्या." : "Enter the six-digit code.",error:true}); return; }
    setFeedback(null);
    startTransition(async () => {
      try {
        const form = new FormData();form.set("otp",otp);
        const result = resending ? await resendOtp() : await verifyOtp(form);
        if(result?.error) setFeedback({message:result.error,error:true});
        else if(resending) {setOtp("");setFeedback({message:mr ? "नवीन कोड पाठवला आहे." : "A new code has been requested.",error:false});router.refresh();}
      } catch(cause) { unstable_rethrow(cause); setFeedback({message:mr ? "सेवेशी संपर्क झाला नाही. पुन्हा प्रयत्न करा." : "Connection failed. Please try again.", error:true}); }
    });
  }
  return <>
    <h1>{mr ? "कोड पडताळा" : "Verify your code."}</h1>
    <p className="sl-form-lede">
      {channel === "email"
        ? (mr ? `${targetLabel} या ईमेलवर पाठवलेला सहा अंकी कोड द्या.` : `Enter the six-digit code sent to ${targetLabel}.`)
        : (mr ? `${targetLabel} या क्रमांकावर पाठवलेला सहा अंकी कोड द्या.` : `Enter the six-digit code sent to your mobile number ending in ${targetLabel}.`)}
    </p>
    {expired ? <p className="sl-feedback sl-error" role="status">{mr ? "या विनंतीची मुदत संपली आहे." : "Your verification session has expired."} <Link href={back} className="sl-inline">{mr ? "पुन्हा सुरू करा" : "Start again"}</Link></p> : <>
      <form onSubmit={event=>{event.preventDefault();submit(false);}}>
        <label className="sl-field"><span>{mr ? "एकवेळ संकेतांक" : "One-time code"}</span><input className="sl-otp" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required value={otp} onPaste={e=>{const pasted=e.clipboardData.getData("text").replace(/\D/g,"").slice(0,6);if(pasted){e.preventDefault();setOtp(pasted);}}} onChange={e=>setOtp(e.target.value.replace(/\D/g,"").slice(0,6))}/></label>
        <button className="sl-button sl-dark" disabled={pending} type="submit">{mr ? "पडताळा आणि पुढे जा" : "Verify & continue"}<ArrowRight size={16}/></button>
      </form>
      <button className="sl-textbutton" type="button" disabled={pending || seconds !== 0} onClick={()=>submit(true)}>{mr ? "कोड पुन्हा पाठवा" : "Resend code"}{seconds !== null && seconds > 0 ? " (" + seconds + "s)" : ""}</button>
    </>}
    {feedback && <p className={"sl-feedback" + (feedback.error ? " sl-error" : "")} role={feedback.error ? "alert" : "status"}>{feedback.message}</p>}
    <p className="sl-auth-note"><Link href={back}>{mr ? "दुसरा क्रमांक किंवा ईमेल वापरा" : "Use a different mobile or email"}</Link></p>
  </>;
}
