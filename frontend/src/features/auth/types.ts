export type SessionUser = { name: string; email: string; image?: string | null };

export type Account = { name: string; email: string; image: string | null };

export type AccountStatus = "loading" | "signed-out" | "signed-in";

export type SignInStatus = "idle" | "redirecting" | "failed";

export type AccountClient = {
  useSession: () => {
    data: { user: SessionUser; session: { token: string } } | null;
    isPending: boolean;
  };
  signOut: () => Promise<unknown>;
};

export type DeleteAccountStatus = "idle" | "deleting" | "needs-fresh-sign-in" | "failed";

export type DeleteAccountClient = {
  deleteUser: () => Promise<{ error: { code?: string } | null }>;
};

export type SignInClient = {
  signIn: {
    social: (options: {
      provider: "google";
      callbackURL: string;
      errorCallbackURL: string;
    }) => Promise<{ error: unknown }>;
  };
};
