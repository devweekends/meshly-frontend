import { Link, useLocation } from "react-router-dom";
import { Logo } from "../components/logo";
import { Backdrop } from "../components/dither-field";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { EmptyState } from "../components/ui/feedback";
import { useSession } from "../session";
import { Shell } from "../shell";

// NotFound: an address that leads nowhere says so (decision 0030). Sending it
// to the home page instead made a mistyped or old link look as if it worked.
export function NotFound() {
  const { me } = useSession();
  const { pathname } = useLocation();
  const body = (
    <EmptyState
      art={<span className="figure block text-[112px] leading-[88px] text-accent">404</span>}
      title="Page not found"
      description={<>Nothing is at <span className="font-mono text-xs [overflow-wrap:anywhere]">{pathname}</span>. The link may be old or mistyped.</>}
      action={<Button asChild><Link to="/">{me ? "Go to your dashboard" : "Go to the home page"}</Link></Button>}
    />
  );
  if (me) return <Shell><Card>{body}</Card></Shell>;
  return (
    <div className="relative isolate grid min-h-full place-items-center px-4 py-10">
      <Backdrop />
      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <Link to="/" aria-label="Meshly home"><Logo className="size-8" /></Link>
        <Card className="w-full">{body}</Card>
      </div>
    </div>
  );
}
