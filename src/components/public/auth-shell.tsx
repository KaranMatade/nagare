import type { ReactNode } from "react";
import type { PublicLanguage } from "./language";

export function AuthShell({lang,children}:{lang:PublicLanguage;children:ReactNode}) {
  return <section className="sl-auth"><div className="sl-wrap"><div className="sl-auth-grid">
    <aside className="sl-auth-visual" aria-hidden="true"><p lang="mr">सुवर्ण लाभ</p><span>{lang === "mr" ? "डिजिटल गोल्ड रिवॉर्ड्स" : "Digital Gold Rewards"}</span></aside>
    <div className="sl-auth-panel">{children}</div>
  </div></div></section>;
}
