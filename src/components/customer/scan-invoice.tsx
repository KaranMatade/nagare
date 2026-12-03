"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Scanner from "@/components/Scanner";
import { claimToken, translator, type Language } from "./format";

export function ScanInvoice({ lang }: { lang: Language }) {
  const [invalid, setInvalid] = useState(false);
  const router = useRouter();
  return <>
    <Scanner language={lang} onScan={value => {
      const token = claimToken(value, window.location.origin);
      setInvalid(!token);
      if (token) router.push("/claim/" + token);
    }} />
    {invalid && <p role="alert">{translator(lang)("Enter the invoice claim code or scan the QR shown by the billing staff.", "बिलिंग कर्मचाऱ्यांनी दिलेला इनव्हॉइस कोड टाका किंवा QR स्कॅन करा.")}</p>}
  </>;
}
