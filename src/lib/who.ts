import { useSearchParams } from "react-router-dom";

// Who the landing page is talking to: someone who shares a computer and uses
// the community's, or a business with a cloud of its own. It is in the address
// (?for=businesses), so a link opens on the right side and every part of the
// page follows the same choice.
export type Who = "individuals" | "businesses";

export function useWho(): [Who, (w: Who) => void] {
  const [params, setParams] = useSearchParams();
  const pick = (w: Who) => setParams((p) => { if (w === "businesses") p.set("for", w); else p.delete("for"); return p; }, { replace: true, preventScrollReset: true });
  return [params.get("for") === "businesses" ? "businesses" : "individuals", pick];
}
