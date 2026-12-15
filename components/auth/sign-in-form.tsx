"use client";

import { Loader2, MailCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

type State = "idle" | "sending" | "sent" | "error" | "limit";

/** Supabase's built-in mail service sends only a few sign-in emails an hour. */
const isRateLimit = (e: { status?: number; code?: string }) => e.status === 429 || e.code === "over_email_send_rate_limit";

export function SignInForm({
  next,
  initialError,
  google,
}: {
  next: string;
  initialError: boolean;
  google: boolean;
}) {
  const t = useTranslations("auth");
  const [state, setState] = useState<State>(initialError ? "error" : "idle");
  const callback = () =>
    `${location.origin}/api/auth/callback?next=${encodeURIComponent(next)}`;

  async function sendLink(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!email) return;
    setState("sending");
    const { error } = await createClient().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: callback() },
    });
    setState(!error ? "sent" : isRateLimit(error) ? "limit" : "error");
  }

  async function withGoogle() {
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback() },
    });
    if (error) setState("error");
  }

  if (state === "sent") {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-2xl border bg-card p-6 text-center">
        <MailCheck className="size-6 text-brand" aria-hidden />
        <p>{t("checkEmail")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {google && (
        <>
          <Button type="button" variant="outline" size="lg" className="h-11 w-full" onClick={withGoogle}>
            <GoogleLogo />
            {t("continueWithGoogle")}
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {t("or")}
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}
      <form onSubmit={sendLink} className="space-y-3">
        <Label htmlFor="email">{t("email")}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          dir="ltr"
          required
          autoComplete="email"
          placeholder={t("emailPlaceholder")}
          className="h-11"
        />
        <Button type="submit" size="lg" className="h-11 w-full" disabled={state === "sending"}>
          {state === "sending" && <Loader2 className="animate-spin" aria-hidden />}
          {state === "sending" ? t("sending") : t("sendLink")}
        </Button>
        {(state === "error" || state === "limit") && (
          <p role="alert" className="text-sm text-destructive">
            {t(state === "limit" ? "rateLimited" : "error")}
          </p>
        )}
      </form>
    </div>
  );
}

/** Google's "G", in its own colours (as Google's sign-in branding asks). */
function GoogleLogo() {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="size-5 shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
