import { useEffect, useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { type Handoff, handOffToIppoExtension } from "../model/extension-handoff";
import type { Account, AccountClient, AccountStatus } from "../types";

export function useAccount(client: AccountClient = authClient, handoff: Handoff = handOffToIppoExtension) {
  const { data, isPending } = client.useSession();
  const [signingOut, setSigningOut] = useState(false);
  const handedOff = useRef<string | null>(null);

  const status: AccountStatus = isPending ? "loading" : data ? "signed-in" : "signed-out";
  const account: Account | null = data
    ? { name: data.user.name, email: data.user.email, image: data.user.image ?? null }
    : null;
  const token = data?.session.token ?? null;

  useEffect(() => {
    if (!token || token === handedOff.current) return;
    handedOff.current = token;
    void handoff({ type: "ippo:session", token });
  }, [token, handoff]);

  async function signOut() {
    setSigningOut(true);
    try {
      await client.signOut();
      handedOff.current = null;
      await handoff({ type: "ippo:signed-out" });
    } finally {
      setSigningOut(false);
    }
  }

  return { status, account, signOut, signingOut };
}
