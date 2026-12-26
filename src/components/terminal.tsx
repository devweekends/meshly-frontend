import "@xterm/xterm/css/xterm.css";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import { Maximize2, Minimize2, RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "../lib/utils";
import { Button } from "./ui/button";

// WebTerminal: a shell in the page, in a VPS (decision 0020) or a sandbox
// (decision 0053). open answers the address of its WebSocket, which carries
// terminal frames: one type byte, then the payload (0 typed or printed bytes,
// 1 a resize as JSON, 3 the shell's end). The control plane passes them to the
// machine over its agent's tunnel.
//
// Loaded on its own (React.lazy), so xterm.js is only downloaded by people who
// open a terminal.

const DATA = 0;
const RESIZE = 1;
const EXIT = 3;

type Phase = "connecting" | "open" | "ended";

const theme = {
  background: "#0d1015",
  foreground: "#e3e6ec",
  cursor: "#e3e6ec",
  cursorAccent: "#0d1015",
  selectionBackground: "#37507a",
  black: "#1b1f27", red: "#f0707a", green: "#7fd28f", yellow: "#e6c36a", blue: "#78a6f5", magenta: "#c79bf2", cyan: "#6fd1d9", white: "#d4d8df",
  brightBlack: "#5c6475", brightRed: "#ff8f97", brightGreen: "#9be3a8", brightYellow: "#f3d68a", brightBlue: "#9cc0ff", brightMagenta: "#dab8ff", brightCyan: "#92e4ea", brightWhite: "#f5f7fa",
};

export default function WebTerminal({ id, label, open, hint = "Select to copy · Ctrl+Shift+V to paste · tmux keeps work across disconnects", className }: {
  id: string; // what it is a shell in: a VPS's name, a sandbox's id
  label: string; // shown in its bar, such as root@web-1
  // open answers the WebSocket's address, for a terminal of that size. Give a
  // module's function, not one made while rendering: a new one connects again.
  open: (id: string, cols: number, rows: number) => Promise<string>;
  hint?: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>("connecting");
  const [why, setWhy] = useState("");
  const [round, setRound] = useState(0); // a new round connects again
  const [big, setBig] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 13,
      lineHeight: 1.2,
      fontFamily: '"Geist Mono Variable", ui-monospace, SFMono-Regular, "Cascadia Code", Consolas, monospace',
      scrollback: 5000,
      theme,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    try {
      fit.fit();
    } catch {
      /* not laid out yet: the observer below fits it */
    }
    setPhase("connecting");
    setWhy("");
    let ws: WebSocket | null = null;
    let gone = false; // the component closed the terminal
    const enc = new TextEncoder();
    const dec = new TextDecoder();
    let opened = false;
    let ended = "";
    const send = (type: number, payload: Uint8Array) => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      const b = new Uint8Array(payload.length + 1);
      b[0] = type;
      b.set(payload, 1);
      ws.send(b);
    };
    const end = (why: string) => {
      setPhase("ended");
      setWhy(why);
      term.options.cursorBlink = false;
    };
    // A single-use pass first, then the WebSocket at the address it comes with.
    open(id, term.cols, term.rows).then(
      (url) => {
        if (gone) return;
        const sock = new WebSocket(url);
        ws = sock;
        sock.binaryType = "arraybuffer";
        sock.onopen = () => {
          opened = true;
          setPhase("open");
          term.focus();
        };
        sock.onmessage = (e) => {
          const b = new Uint8Array(e.data as ArrayBuffer);
          if (b[0] === DATA) term.write(b.subarray(1));
          else if (b[0] === EXIT) {
            try {
              const x = JSON.parse(dec.decode(b.subarray(1))) as { code: number; reason?: string };
              ended = x.reason || (x.code === 0 ? "The shell ended." : `The shell ended with exit code ${x.code}.`);
            } catch {
              ended = "The shell ended.";
            }
          }
        };
        sock.onclose = () =>
          end(ended || (opened ? "The connection closed: its machine may have gone offline, or the platform restarted." : "Could not connect. It may not be running, or its machine may be offline."));
      },
      (e: unknown) => {
        if (!gone) end(e instanceof Error && e.message ? `Could not connect: ${e.message}.` : "Could not connect. It may not be running, or its machine may be offline.");
      },
    );
    const typed = term.onData((s) => send(DATA, enc.encode(s)));
    const binary = term.onBinary((s) => send(DATA, Uint8Array.from(s, (c) => c.charCodeAt(0))));
    const resized = term.onResize(({ cols, rows }) => send(RESIZE, enc.encode(JSON.stringify({ cols, rows }))));
    const ro = new ResizeObserver(() => {
      try {
        fit.fit();
      } catch {
        /* hidden for a moment (another tab) */
      }
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      typed.dispose();
      binary.dispose();
      resized.dispose();
      gone = true;
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
      term.dispose();
    };
  }, [id, open, round]);

  // Escape leaves the full-window view only when the terminal isn't focused:
  // inside it, Escape belongs to the shell (vim and friends).
  useEffect(() => {
    if (!big) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !(e.target as HTMLElement)?.closest?.(".xterm")) setBig(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [big]);

  return (
    <div className={cn("flex flex-col overflow-hidden rounded-lg border border-border bg-[#0d1015]", big && "fixed inset-2 z-50 shadow-2xl sm:inset-4", className)}>
      <div className="flex items-center gap-3 border-b border-white/10 px-3 py-1.5 text-xs text-[#aeb4bf]">
        <span className="flex items-center gap-1.5">
          <span className={cn("size-1.5 rounded-full", phase === "open" ? "bg-[#7fd28f]" : phase === "connecting" ? "animate-pulse bg-[#e6c36a]" : "bg-[#5c6475]")} aria-hidden />
          {phase === "open" ? "Connected" : phase === "connecting" ? "Connecting…" : "Disconnected"}
        </span>
        <span className="hidden truncate font-mono text-[#7d8494] sm:inline">{label}</span>
        <span className="ml-auto hidden text-[#7d8494] md:inline">{hint}</span>
        <Button variant="ghost" size="icon-sm" className="size-7 text-[#aeb4bf] hover:bg-white/10 hover:text-white" onClick={() => setBig(!big)}
          aria-label={big ? "Leave the full-window view" : "Fill the window"}>
          {big ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
        </Button>
      </div>
      <div className="relative min-h-0 flex-1">
        <div ref={box} className={cn("h-[460px] w-full px-2 py-1.5", big && "h-full")} aria-label={`Terminal of ${id}`} />
        {phase === "ended" && (
          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-3 border-t border-white/10 bg-[#0d1015]/95 px-4 py-3 text-sm text-[#e3e6ec]">
            <span className="min-w-0 flex-1">{why}</span>
            <Button size="sm" variant="secondary" onClick={() => setRound(round + 1)}><RotateCw />Connect again</Button>
          </div>
        )}
      </div>
    </div>
  );
}
