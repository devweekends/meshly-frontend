import type { ReactNode } from "react";

// NetworkGuide: the three network choices of a VPS (decision 0044), each in
// one small picture with the same parts: two of your VPSs on two machines,
// Meshly's gateway, and the websites they visit. It answers the two questions
// people ask: can my VPSs talk to each other, and which address do websites see?

type Mode = "" | "private" | "egress";

function Picture({ mode }: { mode: Mode }) {
  const tunnels = mode !== "";
  const direct = mode !== "egress";
  const label =
    mode === "" ? "Two VPSs on two machines, each going to the internet from its machine's home connection. They can't reach each other."
    : mode === "private" ? "Two VPSs joined through tunnels to Meshly's gateway, so they reach each other. Each still goes to the internet from its machine's home."
    : "Two VPSs whose traffic all goes through tunnels to Meshly's gateway. Websites see only the gateway's one fixed address.";
  return (
    <svg viewBox="0 0 300 160" role="img" aria-label={label} className="h-auto w-full max-w-[300px] text-fg-2">
      <defs>
        <marker id={`ng-arrow-${mode || "off"}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="currentColor" />
        </marker>
      </defs>
      {/* the two machines, each with a VPS */}
      {[{ y: 12, m: "Machine A", n: "VPS web" }, { y: 104, m: "Machine B", n: "VPS db" }].map((b) => (
        <g key={b.m}>
          <rect x="6" y={b.y} width="96" height="44" rx="6" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <text x="54" y={b.y + 17} textAnchor="middle" fontSize="10" fill="currentColor" opacity="0.7">{b.m}</text>
          <text x="54" y={b.y + 33} textAnchor="middle" fontSize="12" fontWeight="600" fill="currentColor">{b.n}</text>
        </g>
      ))}
      {/* Meshly's gateway */}
      <g opacity={tunnels ? 1 : 0.25}>
        <rect x="128" y="58" width="70" height="44" rx="6" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <text x="163" y="76" textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">Meshly</text>
        <text x="163" y="91" textAnchor="middle" fontSize="11" fill="currentColor">gateway</text>
      </g>
      {/* the websites */}
      <circle cx="268" cy="80" r="26" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <text x="268" y="84" textAnchor="middle" fontSize="11" fill="currentColor">Websites</text>
      {/* tunnels to the gateway */}
      {tunnels && (
        <g className="text-link" stroke="currentColor" strokeWidth="2.2" strokeDasharray={mode === "private" ? "5 3" : undefined} fill="none">
          <path d="M102 40 L128 70" />
          <path d="M102 120 L128 90" />
        </g>
      )}
      {tunnels && <text x="116" y="57" textAnchor="middle" fontSize="9" className="fill-link">tunnel</text>}
      {/* the way out to the websites */}
      {direct && (
        <g stroke="currentColor" strokeWidth="1.2" fill="none" markerEnd={`url(#ng-arrow-${mode || "off"})`}>
          <path d="M102 24 C170 16, 220 30, 246 62" />
          <path d="M102 136 C170 144, 220 130, 246 98" />
        </g>
      )}
      {direct && <text x="180" y="16" textAnchor="middle" fontSize="9" fill="currentColor">home address A</text>}
      {direct && <text x="180" y="152" textAnchor="middle" fontSize="9" fill="currentColor">home address B</text>}
      {mode === "egress" && (
        <>
          <path d="M198 80 L240 80" className="text-link" stroke="currentColor" strokeWidth="2.2" fill="none" markerEnd="url(#ng-arrow-egress)" />
          <text x="220" y="70" textAnchor="middle" fontSize="9" className="fill-link">one address</text>
        </>
      )}
      {/* can the two VPSs reach each other? */}
      {mode === "" && (
        <g stroke="currentColor" strokeWidth="1.6" className="text-bad-fg">
          <path d="M48 70 L60 90 M60 70 L48 90" />
        </g>
      )}
    </svg>
  );
}

const choices: { mode: Mode; title: string; talk: ReactNode; sees: ReactNode; moves: ReactNode; good: ReactNode }[] = [
  {
    mode: "",
    title: "Off: each VPS on its own",
    talk: "No. It has no private address.",
    sees: "The home address of the machine it runs on.",
    moves: "Websites see a new address.",
    good: "One VPS by itself, such as a test or a small website.",
  },
  {
    mode: "private",
    title: "Private network: a secret tunnel between your VPSs",
    talk: <>Yes, at private addresses such as <code className="font-mono text-xs">100.64.4.2</code>, even on machines in different cities. Nothing on the internet can reach them.</>,
    sees: "Still the home address of its machine. Only private traffic uses the tunnel.",
    moves: "Its private address stays. The address websites see changes.",
    good: "A website on one VPS and its database on another.",
  },
  {
    mode: "egress",
    title: "Private network and Meshly's internet: everything leaves through one gate",
    talk: "Yes, as above.",
    sees: "Always Meshly's one fixed address, never the machine owner's home.",
    moves: "Nothing changes: the same address wherever it runs.",
    good: "Services that only let in addresses on a list (a bank, a payment API, a cloud database), and privacy. A little slower, as its traffic goes through the gateway.",
  },
];

export function NetworkGuide() {
  return (
    <div className="flex flex-col gap-5 rounded-lg border border-line p-4">
      <p className="text-sm text-fg-2">
        Each choice answers two questions: <b>can your other VPSs reach this one privately</b>, and <b>which address do websites see</b> when it visits them?
      </p>
      {choices.map((c) => (
        <div key={c.mode || "off"} className="grid items-center gap-3 sm:grid-cols-[minmax(0,300px)_1fr]">
          <Picture mode={c.mode} />
          <div className="flex flex-col gap-1.5 text-sm">
            <div className="font-medium text-fg">{c.title}</div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-fg-2">
              <dt className="text-fg-3">Your VPSs talk</dt><dd>{c.talk}</dd>
              <dt className="text-fg-3">Websites see</dt><dd>{c.sees}</dd>
              <dt className="text-fg-3">When it moves</dt><dd>{c.moves}</dd>
              <dt className="text-fg-3">Good for</dt><dd>{c.good}</dd>
            </dl>
          </div>
        </div>
      ))}
      <p className="text-sm text-fg-3">
        None of them gives it an internet address of its own. To reach a program in it from anywhere, use a link (its Networking tab), the browser terminal, or <code className="font-mono text-xs">meshly ssh</code>.
      </p>
    </div>
  );
}
