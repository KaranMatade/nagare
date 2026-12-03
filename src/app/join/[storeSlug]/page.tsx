import { notFound } from "next/navigation";
import { PublicFrame } from "@/components/public/frame";
import { publicLanguage } from "@/components/public/language";
import { AuthEntry } from "@/components/public/auth-ui";
import { AuthShell } from "@/components/public/auth-shell";
import { authConfigured, authProvidersStatus, createClient } from "@/lib/supabase/server";
import { getPublicScheme } from "@/lib/public-data";
import { ScanVisit } from "@/components/ScanVisit";

export default async function Join({ params, searchParams }:{params:Promise<{storeSlug:string}>;searchParams:Promise<{next?:string;src?:string;oauth?:string}>}) {
  const [{storeSlug},query,lang,providers] = await Promise.all([params,searchParams,publicLanguage(),authProvidersStatus()]);
  const scheme = await getPublicScheme(storeSlug);
  if(scheme.slug !== storeSlug) notFound();
  const phoneReady = authConfigured() && providers.phone;
  const emailReady = authConfigured() && providers.email;
  const googleReady = authConfigured() && providers.google;

  let oauthUser: { name: string; email: string } | null = null;
  if (query.oauth === "google" && authConfigured()) {
    try {
      const db = await createClient();
      const { data: { user } } = await db.auth.getUser();
      if (user?.email) {
        const metaName = typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name
          : typeof user.user_metadata?.name === "string"
            ? user.user_metadata.name
            : "";
        oauthUser = { name: metaName, email: user.email };
      }
    } catch {
      oauthUser = null;
    }
  }

  return <PublicFrame lang={lang}>{query.src === "qr" && <ScanVisit slug={storeSlug}/>}<AuthShell lang={lang}><AuthEntry lang={lang} mode="join" slug={storeSlug} active={phoneReady && scheme.active} authReady={phoneReady} emailReady={emailReady && scheme.active} googleReady={googleReady && scheme.active} oauthUser={oauthUser} next={typeof query.next === "string" ? query.next : ""}/></AuthShell></PublicFrame>;
}
