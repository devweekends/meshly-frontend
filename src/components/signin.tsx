import { useEffect, useState } from "react";
import { api, Provider, Providers } from "../api";
import { supportEmail } from "../lib/support";
import { cn } from "../lib/utils";
import { buttonVariants } from "./ui/button";

// Signing in with Google or GitHub: the logos, the buttons, and what each
// ?signin= note the server sends back means.

export const providerName: Record<Provider, string> = { google: "Google", github: "GitHub" };

// Google's "G" in its own colours, as its branding asks.
function GoogleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <path fill="#FF3D00" d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </svg>
  );
}

// GitHub's mark, in the text colour so it works in light and dark.
function GitHubLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function ProviderLogo({ provider, className }: { provider: Provider; className?: string }) {
  return provider === "google" ? <GoogleLogo className={className} /> : <GitHubLogo className={className} />;
}

// useProviders: which sign-in buttons this server offers; null while asking.
export function useProviders() {
  const [p, setP] = useState<Providers | null>(null);
  useEffect(() => {
    api<Providers>("/api/v1/auth/providers")
      .then(setP)
      .catch(() => setP({ google: false, github: false }));
  }, []);
  return p;
}

export const startURL = (p: Provider, query?: string) => `/api/v1/auth/${p}/start${query ? `?${query}` : ""}`;

// ProviderButtons: one "Continue with …" per provider this server offers, and
// a divider before the email form. Nothing when there are none.
export function ProviderButtons({ providers, query }: { providers: Providers | null; query?: string }) {
  const list = (["google", "github"] as Provider[]).filter((p) => providers?.[p]);
  if (!list.length) return null;
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2.5">
        {list.map((p) => (
          <a key={p} href={startURL(p, query)} className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full")}>
            <ProviderLogo provider={p} className="size-[18px]" />
            Continue with {providerName[p]}
          </a>
        ))}
      </div>
      <div className="flex items-center gap-3 text-xs text-fg-4" role="separator" aria-label="or">
        <span className="h-px flex-1 bg-border" aria-hidden />
        <span aria-hidden>or with email</span>
        <span className="h-px flex-1 bg-border" aria-hidden />
      </div>
    </div>
  );
}

// signinNotes explain the ?signin= note a sign-in comes back with.
export const signinNotes: Record<string, { tone: "info" | "bad"; text: string }> = {
  denied: { tone: "info", text: "Sign-in was cancelled. Nothing changed." },
  expired: { tone: "bad", text: "That sign-in took too long, or finished in a different browser from the one it started in. Please try again." },
  failed: { tone: "bad", text: "We could not finish signing you in. Please try again in a moment." },
  email: { tone: "bad", text: "We did not get a verified email address. On GitHub, check that your email address is verified, then try again." },
  unverified: { tone: "bad", text: "Google has not verified this email address yet, so we can't use it to sign you in." },
  off: { tone: "bad", text: "That way of signing in is not turned on here. Use your email and password." },
  another: { tone: "bad", text: "This Meshly account already signs in with a different account of that kind. Disconnect it first." },
  taken: { tone: "bad", text: "That account already signs in to a different Meshly account." },
  suspended: { tone: "bad", text: `This account is suspended. Write to ${supportEmail} if you think that's wrong.` },
  deleted: { tone: "info", text: "Your account was deleted, with everything it ran." },
  linked: { tone: "info", text: "Connected. You can now sign in with it." },
};
