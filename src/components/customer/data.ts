import "server-only";
import { cache } from "react";
import { requireMember } from "@/lib/session";
import { language } from "./format";
import type { Wallet } from "./contracts";

export const memberContext = cache(async (next = "/app") => {
  const context = await requireMember(next);
  return { ...context, lang: language(context.profile.preferred_language) };
});

export const memberWallet = cache(async () => {
  const { client, membership } = await memberContext();
  const { data, error } = await client.rpc("member_wallet", { p_member: membership.id });
  if (error || !data) throw new Error("Unable to retrieve the stamp card.");
  return data as Wallet;
});
