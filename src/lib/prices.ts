// What things cost in the community cloud, in credits: the same numbers as the
// control plane's (internal/cp/leases.go), which does the billing. A unit is
// a quarter core or 256 MB, whichever needs more.
export const UNIT_HOUR = 9; // while it serves: an app's copy, a job's run, a lab, a sandbox
export const STANDBY_HOUR = UNIT_HOUR / 4; // a warm standby
export const VPS_HOUR = 2.1;
export const WELCOME = 1000; // given to every new community account
