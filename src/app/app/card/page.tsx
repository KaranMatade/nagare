import Image from "next/image";
import QRCode from "qrcode";
import { memberContext } from "@/components/customer/data";
import { SectionTitle } from "@/components/customer/frame";
import { CardDownload } from "@/components/customer/card-download";
import { translator } from "@/components/customer/format";

export default async function MyCard() {
  const {lang,membership}=await memberContext();
  const t=translator(lang);
  const code=String(membership.membership_code);
  const qr=await QRCode.toDataURL(code,{errorCorrectionLevel:"M",margin:4,width:560});
  return <><SectionTitle title={t("My membership card","माझे सदस्यत्व कार्ड")} description={t("Show this QR at the billing counter so staff can find your membership.","कर्मचाऱ्यांना तुमचे सदस्यत्व शोधता यावे यासाठी बिलिंग काउंटरवर हा QR दाखवा.")}/>
    <div className="member-qr-card">
      <Image src="/brand/nagare-saraf.png" width={197} height={40} alt="नागरे सराफ अँड सन्स"/>
      <h2>Suvarn Labh</h2><div className="member-qr-paper"><Image unoptimized src={qr} width={280} height={280} alt={t("Scannable membership QR","स्कॅन करण्यायोग्य सदस्यत्व QR")}/><p>{t("Membership ID","सदस्यत्व क्रमांक")}</p><strong>{code}</strong></div>
      <CardDownload qr={qr} code={code} lang={lang}/>
    </div></>;
}
