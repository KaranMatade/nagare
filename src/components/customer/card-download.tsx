"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { type Language, translator } from "./format";

function loadImage(source:string): Promise<HTMLImageElement> {
  return new Promise((resolve,reject)=>{
    const image=new window.Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error("Image unavailable"));
    image.src=source;
  });
}

export function CardDownload({qr,code,lang}:{qr:string;code:string;lang:Language}) {
  const [state,setState]=useState<"ready"|"busy"|"failed">("ready");
  const t=translator(lang);
  async function download() {
    setState("busy");
    try {
      const [logo,qrImage]=await Promise.all([loadImage("/brand/nagare-saraf.png"),loadImage(qr)]);
      const canvas=document.createElement("canvas");
      canvas.width=840;canvas.height=1020;
      const ctx=canvas.getContext("2d");
      if(!ctx) throw new Error("Canvas unavailable");
      ctx.fillStyle="#100f0c";ctx.fillRect(0,0,840,1020);
      ctx.strokeStyle="#d4af37";ctx.strokeRect(24,24,792,972);
      ctx.drawImage(logo,224,63,392,80);
      ctx.textAlign="center";ctx.fillStyle="#f1d58a";ctx.font="48px Georgia,serif";
      ctx.fillText("Suvarn Labh",420,226);
      ctx.imageSmoothingEnabled=false;ctx.drawImage(qrImage,140,284,560,560);
      ctx.fillStyle="#f8f4eb";ctx.font="22px monospace";ctx.fillText(code,420,924);
      const link=document.createElement("a");
      link.download="Suvarn-Labh-"+code+".png";link.href=canvas.toDataURL("image/png");
      document.body.appendChild(link);link.click();link.remove();setState("ready");
    } catch {setState("failed");}
  }
  return <><button type="button" disabled={state==="busy"} className="member-button primary" onClick={download}><Download size={18} aria-hidden/>{t("Download membership card","सदस्यत्व कार्ड डाउनलोड करा")}</button>
    {state==="failed" && <p role="alert">{t("Download failed. Please try again.","डाउनलोड झाले नाही. पुन्हा प्रयत्न करा.")}</p>}</>;
}
