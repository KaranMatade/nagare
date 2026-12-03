"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowUpRight, Globe2, Menu, X } from "lucide-react";
import type { PublicLanguage } from "./language";

export function SiteNav({ lang }: { lang: PublicLanguage }) {
  const mr = lang === "mr";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event:KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        menuButton.current?.focus();
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);
  function switchLanguage() {
    document.cookie = "sl-lang=" + (mr ? "en" : "mr") + "; Path=/; Max-Age=31536000; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
    setOpen(false);
    startTransition(() => router.refresh());
  }
  const links = [
    ["/scheme", mr ? "योजना" : "The scheme"],
    ["/#how-it-works", mr ? "कसे काम करते" : "How it works"],
    ["/#questions", mr ? "प्रश्नोत्तरे" : "FAQs"],
  ];
  return <header className="sl-header"><div className="sl-wrap sl-nav">
    <Link href="/" className="sl-brand" aria-label={mr ? "नागरे सराफ अँड सन्स मुख्यपृष्ठ" : "Nagare Saraf & Sons home"}>
      <Image src="/brand/nagare-saraf.png" alt="नागरे सराफ अँड सन्स — विश्वासाचं सुवर्ण नातं" width={393} height={80} priority />
    </Link>
    <nav aria-label={mr ? "मुख्य नेव्हिगेशन" : "Main navigation"} className="sl-nav-links">
      {links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
    </nav>
    <div className="sl-nav-actions">
      <button type="button" disabled={pending} onClick={switchLanguage} className="sl-language" aria-label={mr ? "Switch to English" : "मराठीमध्ये वाचा"}><Globe2 size={16}/><span lang={mr ? "en" : "mr"}>{mr ? "EN" : "मराठी"}</span></button>
      <Link className="sl-member" href="/login">{mr ? "सदस्य लॉगिन" : "Member login"} <ArrowUpRight size={16}/></Link>
      <button ref={menuButton} type="button" className="sl-menu-button" aria-expanded={open} aria-controls={open ? "sl-mobile-menu" : undefined} aria-label={mr ? "नेव्हिगेशन मेनू" : "Navigation menu"} onClick={() => setOpen(!open)}>{open ? <X/> : <Menu/>}</button>
    </div>
  </div>
  {open && <nav id="sl-mobile-menu" className="sl-mobile-menu" aria-label={mr ? "मोबाइल नेव्हिगेशन" : "Mobile navigation"}>
    {[...links, ["/login", mr ? "सदस्य लॉगिन" : "Member login"]].map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)}>{label} <ArrowUpRight size={15}/></Link>)}
  </nav>}
  </header>;
}
