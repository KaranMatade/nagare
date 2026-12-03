import "server-only";
import { cookies } from "next/headers";

export type PublicLanguage = "en" | "mr";

export async function publicLanguage(): Promise<PublicLanguage> {
  return (await cookies()).get("sl-lang")?.value === "mr" ? "mr" : "en";
}

export const rupees = (paise: number, language: PublicLanguage) =>
  new Intl.NumberFormat(language === "mr" ? "mr-IN" : "en-IN", {
    style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2,
  }).format(paise / 100);

export function numberLabel(value: number, language: PublicLanguage) {
  return new Intl.NumberFormat(language === "mr" ? "mr-IN" : "en-IN").format(value);
}
