"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, ContactRound, ScanLine, BookOpen, UserRound } from "lucide-react";
import { translator, type Language } from "./format";

export function MemberNav({ lang }: { lang: Language }) {
  const t = translator(lang);
  const path = usePathname();
  const items = [
    ["/app", t("Home","मुख्यपृष्ठ"), House],
    ["/app/card", t("My card","माझे कार्ड"), ContactRound],
    ["/app/scan", t("Scan","स्कॅन"), ScanLine],
    ["/app/history", t("History","इतिहास"), BookOpen],
    ["/app/profile", t("Profile","प्रोफाइल"), UserRound],
  ] as const;
  return <nav className="member-nav" aria-label={t("Member navigation","सदस्य नेव्हिगेशन")}>
    {items.map(([href,label,Icon]) => <Link key={href} href={href} aria-current={(href === "/app" ? path === href : path.startsWith(href)) ? "page" : undefined}><Icon size={20} strokeWidth={1.6} aria-hidden />{label}</Link>)}
  </nav>;
}
