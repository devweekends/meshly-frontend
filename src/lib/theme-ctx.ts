import { createContext } from "react";
import type { ThemePref } from "./theme";

// The theme lives above the router (the toaster needs it too); the account
// menu, the top bar and the command menu change it.
export const ThemeCtx = createContext<{ pref: ThemePref; setPref: (p: ThemePref) => void }>({ pref: "system", setPref: () => {} });
