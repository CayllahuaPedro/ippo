import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { type Handoff, handOffToIppoExtension } from "../model/extension-handoff";
import type { DeleteAccountClient, DeleteAccountStatus } from "../types";

const goHome = () => window.location.assign("/");

export function useDeleteAccount(
  client: DeleteAccountClient = authClient,
  handoff: Handoff = handOffToIppoExtension,
  leave: () => void = goHome,
) {
  const [status, setStatus] = useState<DeleteAccountStatus>("idle");

  async function deleteAccount() {
    setStatus("deleting");
    try {
      const { error } = await client.deleteUser();
      if (error) {
        setStatus(error.code === "SESSION_EXPIRED" ? "needs-fresh-sign-in" : "failed");
        return;
      }
    } catch {
      setStatus("failed");
      return;
    }
    await handoff({ type: "ippo:signed-out" });
    leave();
  }

  return { status, deleteAccount };
}
