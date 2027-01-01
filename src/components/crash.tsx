import { Component, type ErrorInfo, type ReactNode } from "react";
import { supportEmail } from "../lib/support";
import { Button, buttonVariants } from "./ui/button";
import { Card } from "./ui/card";
import { EmptyState } from "./ui/feedback";

// Crash: a page that breaks says so, with a way on, instead of leaving the
// window blank. Around a page it keeps the menu (main.tsx); around the whole
// dashboard it is the last resort, so it uses nothing that could have broken
// with it: no router, no session. Another `on` (the address) tries again.
export class Crash extends Component<{ on?: string; full?: boolean; children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("This page crashed:", error, info.componentStack);
  }

  componentDidUpdate(before: { on?: string }) {
    if (this.state.error && before.on !== this.props.on) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const card = (
      <Card className="w-full" role="alert">
        <EmptyState
          title="This page stopped working"
          description={<>Something went wrong while showing it. What you run is not affected. Reload the page, and if it happens again, <a className="link" href={`mailto:${supportEmail}?subject=${encodeURIComponent(`A page stopped working: ${location.pathname}`)}`}>tell us</a>.</>}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => location.reload()}>Reload</Button>
              <a href="/" className={buttonVariants({ variant: "secondary" })}>Go to the home page</a>
            </div>
          }
        />
      </Card>
    );
    return this.props.full ? <div className="grid min-h-full place-items-center px-4 py-10"><div className="w-full max-w-md">{card}</div></div> : card;
  }
}
