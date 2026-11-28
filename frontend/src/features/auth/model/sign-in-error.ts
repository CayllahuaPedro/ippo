export function signInErrorMessage(code: string | undefined): string | null {
  if (!code) return null;
  if (code === "access_denied") {
    return "Sign-in was cancelled on Google. Nothing was shared with Ippo.";
  }
  return "Google sign-in didn't finish. Please try again.";
}
