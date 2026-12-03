import { PublicFrame } from "@/components/public/frame";
import { publicLanguage } from "@/components/public/language";
import { AuthEntry } from "@/components/public/auth-ui";
import { AuthShell } from "@/components/public/auth-shell";
import { authConfigured, authProvidersStatus } from "@/lib/supabase/server";
import { getPublicScheme } from "@/lib/public-data";

export default async function Login({ searchParams }:{searchParams:Promise<{next?:string}>}) {
  const [lang,scheme,query,providers] = await Promise.all([publicLanguage(),getPublicScheme(),searchParams,authProvidersStatus()]);
  const phoneReady = authConfigured() && providers.phone;
  const emailReady = authConfigured() && providers.email;
  const googleReady = authConfigured() && providers.google;
  return <PublicFrame lang={lang}><AuthShell lang={lang}><AuthEntry lang={lang} mode="login" slug={scheme.slug} active={phoneReady} authReady={phoneReady} emailReady={emailReady} googleReady={googleReady} next={typeof query.next === "string" ? query.next : ""}/></AuthShell></PublicFrame>;
}
