import type { ReactNode } from "react";
import { memberContext } from "@/components/customer/data";
import { MemberFrame } from "@/components/customer/frame";

export const dynamic="force-dynamic";

export default async function MemberLayout({children}:{children:ReactNode}) {
  const {lang}=await memberContext();
  return <MemberFrame lang={lang}>{children}</MemberFrame>;
}
