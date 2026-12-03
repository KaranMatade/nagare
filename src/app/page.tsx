import { PublicFrame } from "@/components/public/frame";
import { publicLanguage } from "@/components/public/language";
import { HomeProgram } from "@/components/public/program";
import { getPublicScheme } from "@/lib/public-data";

export default async function Home() {
  const [lang,scheme] = await Promise.all([publicLanguage(),getPublicScheme()]);
  return <PublicFrame lang={lang}><HomeProgram scheme={scheme} lang={lang}/></PublicFrame>;
}
