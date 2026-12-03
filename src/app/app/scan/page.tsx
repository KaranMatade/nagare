import { memberContext } from "@/components/customer/data";
import { ScanInvoice } from "@/components/customer/scan-invoice";
import { SectionTitle } from "@/components/customer/frame";
import { translator } from "@/components/customer/format";

export default async function Scan() {
  const {lang}=await memberContext();
  const t=translator(lang);
  return <><SectionTitle title={t("Scan an invoice","इनव्हॉइस स्कॅन करा")} description={t("Scan the billing counter’s invoice QR to review the purchase and its making-charge discount.","खरेदी व घडणावळीची सवलत तपासण्यासाठी बिलिंग काउंटरवरील इनव्हॉइस QR स्कॅन करा.")}/><section className="member-panel"><ScanInvoice lang={lang}/></section></>;
}
