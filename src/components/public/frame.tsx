import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { SiteNav } from "./site-nav";
import type { PublicLanguage } from "./language";
import "./public.css";

export function PublicFrame({ lang, children }: { lang: PublicLanguage; children: ReactNode }) {
  const mr = lang === "mr";
  return <div className="sl-site" lang={lang}>
    <a className="sl-skip" href="#sl-main">{mr ? "मुख्य मजकुराकडे जा" : "Skip to content"}</a>
    <SiteNav lang={lang} />
    <main id="sl-main">{children}</main>
    <footer className="sl-footer"><div className="sl-wrap">
      <div className="sl-foot-main"><div><p className="sl-foot-title" lang="mr">सुवर्ण लाभ</p><p>{mr ? "नागरे सराफ अँड सन्स" : "Nagare Saraf & Sons"}</p></div>
        <nav aria-label={mr ? "इतर दुवे" : "Footer links"}>
          {[
            ["/terms", mr ? "योजनेच्या अटी" : "Scheme terms"], ["/privacy", mr ? "गोपनीयता" : "Privacy"],
            ["/contact", mr ? "दुकानाशी संपर्क" : "Contact the store"], ["/login?next=/staff", mr ? "कर्मचारी लॉगिन" : "Staff login"], ["/login?next=/admin", mr ? "मालक लॉगिन" : "Owner login"],
          ].map(([href, label]) => <Link key={href} href={href}>{label}<ArrowUpRight size={13}/></Link>)}
        </nav></div>
    </div></footer>
  </div>;
}
