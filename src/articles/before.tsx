import { Link } from "react-router-dom";
import { Bullets, type Part } from "./parts";

// What everyone who shares a computer should know first. The same facts as in
// the terms (pages/legal.tsx, "Sharing a machine"): change them together.
export const before: Part = ["before", "Before you share", (
  <>
    <Bullets
      items={[
        <><b>Other people's apps run on your computer.</b> They run in containers, with a limit on the cores and the memory each may use.</>,
        <><b>They use your internet connection.</b> Websites they visit can see your IP address. Check that your internet provider allows this.</>,
        <><b>Share only a computer that you own, or that you may share.</b> For one from work or school, ask first.</>,
        <><b>Share with a community you trust.</b> What runs here comes from its members.</>,
        <><b>You can stop at any time.</b> What runs here then moves to other computers where it can.</>,
      ]}
    />
    <p>The rest is in the <Link className="link" to="/terms#sharing">terms</Link>, under Sharing a machine.</p>
  </>
)];
