import Link from "next/link";
import { translator, type Language } from "./format";

export function Pages({base,page,total,lang,size=20}:{base:string;page:number;total:number;lang:Language;size?:number}) {
  const pages=Math.max(1,Math.ceil(total/size)),t=translator(lang);
  if(pages===1 && page===1) return null;
  return <nav className="member-pages" aria-label={t("Pages","पृष्ठे")}>
    {page>1 && <Link className="member-button" href={base+"?page="+Math.min(page-1,pages)}>{t("Previous","मागील")}</Link>}
    <span>{t("Page","पृष्ठ")} {page} / {pages}</span>
    {page<pages && <Link className="member-button" href={base+"?page="+(page+1)}>{t("Next","पुढील")}</Link>}
  </nav>;
}
