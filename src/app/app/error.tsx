"use client";
export default function MemberError({reset}:{reset:()=>void}) {
  return <section className="member-panel" role="alert"><h2>Unable to load membership / सदस्यत्व लोड झाले नाही</h2><p>Check your connection and try again. / इंटरनेट कनेक्शन तपासा.</p><button type="button" onClick={reset} className="member-button">Try again / पुन्हा प्रयत्न करा</button></section>;
}
