"use client";

import { Camera, ScanLine } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type QrScanner from "qr-scanner";
import { translator, type Language } from "./customer/format";
import "./scanner.css";

export default function Scanner({ onScan, language = "en" }: {
  onScan: (value: string) => void;
  language?: Language;
}) {
  const t = translator(language);
  const [active, setActive] = useState(false);
  const [message, setMessage] = useState("");
  const [value, setValue] = useState("");
  const field = useId();
  const video = useRef<HTMLVideoElement>(null);
  const callback = useRef(onScan);
  useEffect(() => { callback.current = onScan; }, [onScan]);

  useEffect(() => {
    if (!active || !video.current) return;
    let cancelled = false;
    let scanner: QrScanner | undefined;
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera unavailable");
        const { default: Reader } = await import("qr-scanner");
        if (cancelled || !video.current) return;
        scanner = new Reader(video.current, (result) => {
          if (cancelled) return;
          cancelled = true;
          scanner?.stop();
          setActive(false);
          setMessage(translator(language)("Code read.", "कोड वाचला."));
          callback.current(result.data);
        }, { preferredCamera: "environment", maxScansPerSecond: 8, returnDetailedScanResult: true });
        await scanner.start();
      } catch {
        if (cancelled) return;
        setMessage(translator(language)(
          "Camera unavailable. Allow camera access in your browser, or enter the code below.",
          "कॅमेरा उपलब्ध नाही. ब्राउझरमध्ये कॅमेऱ्याची परवानगी द्या किंवा खाली कोड टाका.",
        ));
        setActive(false);
      }
    }
    void start();
    return () => { cancelled = true; scanner?.destroy(); };
  }, [active, language]);

  return <div className="qr-reader">
    <div className="qr-camera" data-active={active}>
      {active ? <video ref={video} playsInline muted aria-label={t("Camera preview", "कॅमेरा दृश्य")} /> : <ScanLine size={56} strokeWidth={1} aria-hidden />}
    </div>
    <button type="button" className="qr-action" onClick={() => { setMessage(""); setActive(!active); }}>
      <Camera size={18} aria-hidden />{active ? t("Stop camera", "कॅमेरा बंद करा") : t("Open camera", "कॅमेरा उघडा")}
    </button>
    <p role="status">{message}</p>
    <form onSubmit={e => {
      e.preventDefault();
      if (!value.trim()) return;
      setActive(false);
      onScan(value.trim());
    }}>
      <label htmlFor={field}>{t("Enter a code or paste a QR link", "कोड टाका किंवा QR लिंक पेस्ट करा")}</label>
      <input id={field} value={value} onChange={e => setValue(e.target.value)} maxLength={1024} required autoComplete="off" autoCapitalize="none" spellCheck={false} />
      <button type="submit" className="qr-action">{t("Use code", "कोड वापरा")}</button>
    </form>
  </div>;
}
