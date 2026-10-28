import * as AD from "@radix-ui/react-alert-dialog";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { Button } from "./button";
import { Input } from "./input";

// useConfirm asks before anything that cannot be undone. With `typeToConfirm`
// the person types a name first (deleting an app, removing a member).
export interface ConfirmOptions {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  typeToConfirm?: string;
}

type Ask = (o: ConfirmOptions) => Promise<boolean>;
const Ctx = createContext<Ask>(async () => false);
export const useConfirm = () => useContext(Ctx);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const done = useRef<(ok: boolean) => void>(() => {});
  const ask = useCallback<Ask>(
    (o) =>
      new Promise<boolean>((res) => {
        done.current = res;
        setTyped("");
        setOpts(o);
        setOpen(true);
      }),
    [],
  );
  const close = (ok: boolean) => {
    setOpen(false);
    done.current(ok);
    done.current = () => {};
  };
  const blocked = !!opts?.typeToConfirm && typed.trim() !== opts.typeToConfirm;
  return (
    <Ctx.Provider value={ask}>
      {children}
      <AD.Root open={open} onOpenChange={(o) => !o && close(false)}>
        <AD.Portal>
          <AD.Overlay className="ui-overlay fixed inset-0 z-50 bg-[var(--overlay)]" />
          <AD.Content className="ui-dialog fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface shadow-lg outline-none">
            {opts && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!blocked) close(true);
                }}
              >
                <div className="flex flex-col gap-2 p-6">
                  <AD.Title className="text-lg font-semibold tracking-[-0.01em]">{opts.title}</AD.Title>
                  <AD.Description className="text-base text-fg-2">{opts.description}</AD.Description>
                  {opts.typeToConfirm && (
                    <div className="mt-3 flex flex-col gap-1.5">
                      <label htmlFor="confirm-type" className="text-sm text-fg-2">
                        Type <span className="rounded-xs bg-surface-2 px-1 py-0.5 font-mono text-[12.5px] text-fg">{opts.typeToConfirm}</span> to confirm
                      </label>
                      <Input id="confirm-type" autoFocus autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />
                    </div>
                  )}
                </div>
                <div className="flex flex-col-reverse gap-2 rounded-b-xl border-t border-border bg-surface-2/60 px-6 py-4 sm:flex-row sm:justify-end">
                  <AD.Cancel asChild>
                    <Button variant="secondary">Cancel</Button>
                  </AD.Cancel>
                  <Button type="submit" variant={opts.destructive ? "danger" : "primary"} disabled={blocked} autoFocus={!opts.typeToConfirm}>
                    {opts.confirmLabel}
                  </Button>
                </div>
              </form>
            )}
          </AD.Content>
        </AD.Portal>
      </AD.Root>
    </Ctx.Provider>
  );
}
