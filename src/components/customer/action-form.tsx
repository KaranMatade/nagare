"use client";

import { useActionState } from "react";
import type { ReactNode } from "react";
import type { Language } from "./format";

interface Feedback {error?:string;message?:string;}

export function ActionForm({action,button,lang,children,primary=false}:{action:(form:FormData)=>Promise<Feedback>;button:string;lang:Language;children?:ReactNode;primary?:boolean}) {
  const [state,submit,busy]=useActionState(async (_previous:Feedback, form:FormData)=>action(form),{});
  return <form action={submit} className="member-form">{children}
    <button type="submit" className={primary ? "member-button primary" : "member-button"} disabled={busy}>{busy ? (lang==="mr" ? "कृपया थांबा…" : "Please wait…") : button}</button>
    {state.error && <p role="alert">{state.error}</p>}{state.message && <p role="status">{state.message}</p>}
  </form>;
}
