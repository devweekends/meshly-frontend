import { Check, Copy, Plus } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link, useLocation, useNavigationType } from "react-router-dom";
import { Backdrop } from "../components/dither-field";
import { Figure } from "../components/dots";
import { Button } from "../components/ui/button";
import { useCopy } from "../components/ui/copy";
import { cn } from "../lib/utils";
import { Container, Footer, Nav } from "../pages/landing";
import "./reading.css";

// The parts every guide and every post is made of.

// Page: the site's header, dots and footer around it, and its name in the tab.
export function Page({ title, line, view, children }: { title: string; line: string; view?: string; children: ReactNode }) {
  const { pathname, hash } = useLocation(), back = useNavigationType() === "POP";
  useEffect(() => {
    const about = document.querySelector<HTMLMetaElement>('meta[name="description"]'), was = about?.content;
    document.title = `${title} · Meshly`;
    if (about) about.content = line;
    return () => { document.title = "Meshly"; if (about && was) about.content = was; };
  }, [title, line]);
  useEffect(() => {
    // The browser looked for the section before the page was drawn. Going back, it
    // finds the old place by itself.
    const go = () => { const el = hash && document.getElementById(hash.slice(1)); if (el) el.scrollIntoView(); else if (!back) scrollTo(0, 0); };
    go();
    if (hash) void document.fonts?.ready.then(go);
    // back is left out: it says how this page was reached, and can't change without it.
  }, [pathname, hash]);
  return (
    <div className="relative isolate min-h-full bg-bg">
      <Backdrop view={view} />
      <Nav />
      <main>{children}</main>
      <Footer />
    </div>
  );
}

// Head: the title of a page, and the line under it.
export function Head({ back, title, line, children }: { back?: [label: string, to: string]; title: string; line: string; children?: ReactNode }) {
  return (
    <Container className="max-w-[1080px] pb-10 pt-10 sm:pb-12 sm:pt-16">
      <div data-quiet className="w-fit max-w-full">
        {back && <Link to={back[1]} className="link inline-flex min-h-11 items-center text-md font-medium">{back[0]}</Link>}
        <h1 className={cn("max-w-[19ch] text-balance font-display text-[38px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[56px]", back && "mt-2")}>{title}</h1>
        <p className="mt-5 max-w-[58ch] text-pretty text-lg leading-7 text-fg-2 sm:text-xl sm:leading-7">{line}</p>
        {children}
      </div>
    </Container>
  );
}

// By: who wrote it, when, and how long it takes to read.
export const By = ({ date, minutes, className }: { date: string; minutes: number; className?: string }) => (
  <p className={cn("flex flex-wrap gap-x-5 gap-y-1 text-md text-fg-3", className)}>
    <span className="font-medium text-fg">The Meshly team</span><span>{date}</span><span>{minutes} min to read</span>
  </p>
);

export type Part = [id: string, title: string, body: ReactNode];

// Article: the text, with what is on the page beside it where there is room.
export function Article({ parts, lead }: { parts: Part[]; lead?: ReactNode }) {
  return (
    <Container className="grid max-w-[1080px] items-start gap-x-12 pb-24 sm:pb-32 lg:grid-cols-[minmax(0,1fr)_232px]">
      <article data-quiet className="reading min-w-0">
        {lead}
        {parts.map(([id, title, body]) => (
          <section key={id} id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
            <h2 id={`${id}-title`}>{title}</h2>
            {body}
          </section>
        ))}
      </article>
      {/* It stays while the page scrolls, so a card keeps the dots away from it. */}
      <nav aria-label="On this page" className="sticky top-24 hidden flex-col rounded-xl border border-border bg-surface px-5 py-4 text-sm shadow-xs lg:flex">
        <span className="pb-1.5 font-medium text-fg">On this page</span>
        {parts.map(([id, title]) => <a key={id} href={`#${id}`} className="rounded py-1.5 text-fg-2 transition-colors duration-100 hover:text-fg">{title}</a>)}
      </nav>
    </Container>
  );
}

export const Bullets = ({ items }: { items: ReactNode[] }) => <ul className="bullets">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;

// Command: something to paste in a terminal. The button is always in sight and
// says when it worked.
export function Command({ text, label }: { text: string; label: string }) {
  const { copied, copy } = useCopy();
  return (
    <div className="command flex max-w-[68ch] items-start gap-2 rounded-lg border border-border bg-surface py-2 pl-4 pr-2 shadow-xs">
      <code className="min-w-0 flex-1 whitespace-pre-wrap py-1.5 font-mono text-sm leading-5 text-fg [overflow-wrap:anywhere]">{text}</code>
      <Button variant="secondary" size="sm" onClick={() => copy(text)} aria-label={copied ? "Copied" : label}>{copied ? <Check className="text-accent" /> : <Copy />}{copied ? "Copied" : "Copy"}</Button>
    </div>
  );
}

// Commands: what you can type later, and what each does.
export const Commands = ({ items }: { items: [text: string, what: ReactNode][] }) => (
  <dl className="mt-5 max-w-[68ch] overflow-hidden rounded-lg border border-border bg-surface shadow-xs">
    {items.map(([text, what]) => (
      <div key={text} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-border py-3 pl-4 pr-2 [&:not(:first-child)]:border-t">
        <dt className="font-mono text-sm leading-5 text-fg [overflow-wrap:anywhere]">{text}</dt>
        <dd className="col-start-1 mt-1 text-md leading-6">{what}</dd>
        <CopyIcon text={text} />
      </div>
    ))}
  </dl>
);
function CopyIcon({ text }: { text: string }) {
  const { copied, copy } = useCopy();
  return <Button variant="ghost" size="icon" className="col-start-2 row-span-2 row-start-1 size-11" onClick={() => copy(text)} aria-label={copied ? "Copied" : `Copy ${text}`}>{copied ? <Check className="text-accent" /> : <Copy />}</Button>;
}

// Steps: what to do, in order. Each says what you should then see, and what to
// do when you see something else.
export interface Step { title: string; body: ReactNode; see: ReactNode; else?: [what: string, todo: ReactNode][] }
export function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="flex flex-col">
      {steps.map((s, i) => (
        <li key={s.title} className="relative grid max-w-none grid-cols-[28px_minmax(0,1fr)] gap-x-4 pb-10 last:pb-0 sm:grid-cols-[44px_minmax(0,1fr)] sm:gap-x-5">
          {i < steps.length - 1 && <span aria-hidden className="dots-y absolute bottom-1 left-3 top-12 sm:left-5" />}
          <Figure className="text-center text-[34px] leading-8 text-accent sm:text-[44px] sm:leading-9">{i + 1}</Figure>
          <div className="min-w-0">
            <h3 className="sm:pt-1">{s.title}</h3>
            {s.body}
            <p className="flex gap-2.5"><Check aria-hidden className="mt-1.5 size-4 shrink-0 text-accent" strokeWidth={2.5} /><span><b>You should see</b> {s.see}</span></p>
            {s.else && (
              <div className="mt-4 max-w-[68ch] overflow-hidden rounded-lg border border-border bg-surface shadow-xs">
                {s.else.map(([what, todo]) => <Help key={what} what={what}>{todo}</Help>)}
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

// Help: what you may see instead, closed until you need it.
export function Help({ what, children }: { what: string; children: ReactNode }) {
  return (
    <details className="help border-border [&:not(:first-child)]:border-t">
      <summary className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2.5 text-md font-medium text-fg outline-offset-[-2px] hover:bg-surface-2">
        <span className="flex-1">{what}</span><Plus aria-hidden className="size-4 shrink-0 text-fg-3" />
      </summary>
      <div className="px-4 pb-4 text-md leading-6 [&>*:first-child]:mt-1 [&>*]:mt-3">{children}</div>
    </details>
  );
}

// Key: what the dots of a picture mean.
export function Key({ items }: { items: [kind: "lit" | "ring" | "half" | "grey" | "dim", label: string][] }) {
  return (
    <ul className="m-0! flex flex-wrap gap-x-5 gap-y-1 text-sm leading-5 text-white/70" aria-label="What the dots mean">
      {items.map(([kind, label]) => <li key={label} className="flex items-center gap-2"><i aria-hidden className="key-dot" data-kind={kind} />{label}</li>)}
    </ul>
  );
}

// Caption: one sentence under a picture.
export const Caption = ({ children }: { children: ReactNode }) => <figcaption className="mt-3 max-w-[68ch] text-md leading-6 text-fg-3">{children}</figcaption>;
