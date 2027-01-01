// The dashboard's API client and the shapes it returns (see
// contracts/openapi.yaml). The platform admin's calls carry the cloud picked
// in the top bar as ?org=; everyone else always sees their own cloud.

export type Role = "provider" | "consumer";

export interface Account {
  id: string;
  email: string;
  name: string;
  role: Role;
  org_id?: string;
  org_name?: string;
  org_role?: OrgRole; // in an organization
  is_admin: boolean; // the platform admin
  credits_held?: boolean; // the free credits wait until the email is confirmed (decision 0078)
  suspended_at?: number; // a platform admin suspended the account (decision 0079)
  suspended_why?: string;
}

// In an organization: its admin runs it, a maintainer brings their own servers,
// a member only deploys. Everyone deploys. Pages call maintainers "members" and
// members "consumers" (orgRoleName).
export type OrgRole = "admin" | "maintainer" | "member";

// What an organization's admin hands out: the invite links for server
// maintainers and for members.
export interface OrgDetail {
  id: string;
  name: string;
  maintainer_url: string;
  invite_url: string;
  members: number;
  servers: number;
}

// The own server key of an organization's admin or server maintainer, with
// the commands that use it.
export interface ServerKey {
  org_name: string;
  server_key: string;
  download: string;
  join_command: string;
}

export interface Member extends Account {
  created: number;
  apps: number;
  servers: number;
  server_key?: string; // the admin's and maintainers' own key
  join_command?: string;
}

export interface Usage {
  app: string;
  removed?: boolean;
  owner: string;
  org?: string;
  cpu_milli: number;
  mem_mb: number;
  copies: number;
  running: number;
  minutes: number;
  core_hours: number;
  gb_hours: number;
}

export interface Credits {
  balance: number;
  earned: number;
  spent: number;
  // What running apps cost, and shared machines earn, an hour right now (an older server leaves them out).
  spend_per_hour?: number;
  earn_per_hour?: number;
}

// Buying credits (decision 0052): packs, and how each was paid.
export interface Pack {
  id: string;
  credits: number;
  amount_minor: number;
  currency: string;
  label: string; // "PKR 1,000"
}

// UseCaseRequest: what someone asked for with the front page's form (platform
// admins). member: they were signed in with that address.
export interface UseCaseRequest {
  id: string;
  email: string;
  need: string;
  state: "new" | "done";
  member: boolean;
  created: number;
  done?: number;
}

export type PaymentState = "waiting" | "paid" | "cancelled" | "expired" | "refunded";

export interface Payment {
  id: string;
  method: string; // bank, or a provider's name
  state: PaymentState;
  credits: number;
  amount: string; // "PKR 1,000"
  amount_minor: number;
  currency: string;
  reference: string; // what a bank transfer says
  their_ref?: string;
  receipt?: string; // R-000012, once paid
  note?: string;
  created: number;
  claimed?: number; // when they said they sent it
  paid?: number;
  ended?: number;
  email?: string; // the admin's list
  name?: string;
}

export interface Payments {
  packs: Pack[];
  methods: string[]; // bank first
  bank: string[]; // the account to pay into, line by line
  seller: string;
  payments: Payment[];
}

// Billing: the stop at zero (decision 0052). Empty while the balance is above zero.
export interface Billing {
  out_since?: number; // when the balance reached zero
  hold_at?: number; // when apps pause and VPSs power off, unless credits come first
  held_at?: number; // when they did
}

export interface SizeSpec {
  units: number;
  cpu_milli: number;
  mem_mb: number;
}

export interface Me {
  user: Account;
  credits: Credits;
  billing?: Billing; // an older server leaves it out
  // What keeping things costs in the community cloud, credits an hour (decision 0052):
  // a VPS disk per GB, on or off; a snapshot per GB it holds; a public address.
  storage?: { disk_gb_hour: number; snapshot_gb_hour: number; public_ip_hour: number };
  app_url: string;
  public_url: string;
  downloads: Record<string, boolean>;
  sizes: Record<string, SizeSpec>;
  custom_size: { min_cpu_milli: number; max_cpu_milli: number; min_mem_mb: number; max_mem_mb: number };
  modes: string[];
  builds: boolean; // this control plane builds apps from GitHub repositories
  github: boolean; // people can connect GitHub here
  // Custom domains (domains.go): on when apps can have them, https when this
  // control plane serves them (and gets their certificates), target where they point.
  domains?: { on: boolean; https: boolean; target: string };
}

// Signing in with Google or GitHub (signin.go). The buttons are plain links
// to /api/v1/auth/{provider}/start, which leave for the provider.
export type Provider = "google" | "github";
// Which sign-in buttons this server offers, and whether it can email a reset
// for a forgotten password (decision 0043).
export type Providers = Record<Provider, boolean> & { reset?: boolean };

// PendingSignin: whom a provider vouched for, while sign-up (or the password
// step for an account that exists) finishes. It lasts ten minutes.
export interface PendingSignin {
  provider: Provider;
  email: string;
  name: string;
  label: string; // their GitHub login, or their Google address
}

// SigninMethods: Account > Sign-in methods.
export interface SigninMethods {
  password: boolean;
  providers: { provider: Provider; enabled: boolean; linked: boolean; label?: string }[];
  new_email?: string; // what the email changes to, once the new address is confirmed
}

// DeviceSession: Account > Devices, one place this account is signed in.
export interface DeviceSession {
  id: string;
  client: "web" | "desktop" | "cli";
  browser?: string; // "Chrome on Windows"
  ip?: string;
  created?: number;
  seen?: number;
  current: boolean;
}

export interface Org {
  id: string;
  name: string;
  members: number;
  machines: number;
}

export type CapacityStatus = "promised" | "provisioned" | "usable" | "used" | "offline";

export interface Capacity {
  id: string;
  name: string;
  status: CapacityStatus;
  detail?: string;
  provider: string; // email; in an organization, whose key the server joined with
  provider_name: string;
  org_id?: string;
  org_name?: string;
  promised_cpu_milli: number;
  promised_mem_mb: number;
  created: number;
  machine_id?: string;
  machine_name?: string;
  role?: "builder" | "labs"; // builder: builds apps' images, runs no apps; labs: its owner shares it with Edorax's labs, and it runs no apps
  labs?: number; // lab sessions running here now (role labs)
  os?: string;
  offer_cpu_milli: number;
  offer_mem_mb: number;
  hw_cpu_milli?: number;
  hw_mem_mb?: number;
  alloc_mem_mb: number; // shared: the machine's offer, or the promise before it joins
  free_cpu_milli: number;
  free_mem_mb: number; // of alloc_mem_mb, what apps can still get (0 unless taking work)
  apps: number;
  last_seen?: number;
  pool_ms: number;
  busy_pct: number;
  runtime_error?: string;
  earned: number;
  sandboxes?: boolean; // its guest agent can run agent sandboxes
  sandbox_trusted?: boolean; // the platform's admin trusts it with them (Sandboxes > Machines)
  sandbox_count?: number;
  agent_version?: string; // the release its agent runs; absent: older than v0.1.0 (decision 0057)
  update_to?: string; // the release on the server's downloads, when this machine's agent is older
}

export interface JoinInfo {
  key: string;
  expires_at: number;
  server: string;
  tunnel_url: string;
  cli: string;
}

// Builder: a machine the platform admin added to build apps from source (Admin > Builders).
export interface Builder extends Capacity {
  building?: { id: string; app: string; repo: string; started: number }; // the build it runs now
  built: number;
  failed: number;
  last_build?: number; // when its latest build ended
}

export interface Pool {
  machines: number;
  mem_total_mb: number;
  mem_free_mb: number;
  fits: Record<string, number>;
  sizes: Record<string, SizeSpec>;
  free?: { cpu_milli: number; mem_mb: number }[]; // each machine's free capacity, nameless
}

export interface Copy {
  id: string;
  role: "primary" | "standby";
  machine: string;
  state: string;
  tunnel: boolean;
  attempt: number;
  error?: string;
  started?: number;
  updated: number;
  digest?: string; // the build it runs
  current?: boolean; // it runs the app's target build and variables
  health?: "starting" | "healthy" | "unhealthy"; // its health checks; absent from older agents
  health_error?: string; // the last failed check, e.g. "GET /healthz: 500"
  restarts?: number; // restarts for failing its checks
  // The ports its app listens on inside the container, as its machine last saw
  // them (decision 0032); absent while not known. loopback: on 127.0.0.1 only.
  listening?: { port: number; loopback?: boolean }[];
}

// How the agent checks that a copy works, not only runs. Restarted after
// `failures` failed checks in a row; moved after 3 restarts.
export interface HealthCheck {
  type: "http" | "tcp";
  path?: string; // http only
  interval_s: number;
  timeout_s: number;
  failures: number;
  grace_s: number; // after a start or restart, failures don't count for this long
}

export interface Failover {
  app: string;
  from_machine: string;
  to_machine?: string;
  how?: string;
  reason: string;
  down_at: number;
  detected_at: number;
  serving_at?: number;
  seconds?: number;
  app_state?: string; // the app now: active, building, failed, removed or expired
}

export type DeployStatus = "building" | "serving" | "starting" | "waiting" | "retrying" | "failed" | "expired" | "paused" | "done";

// Where an app built from source comes from: a public GitHub repository.
export interface BuildSource {
  repo: string;
  branch?: string;
  folder?: string;
  build_cmd?: string;
  start_cmd?: string;
  private?: boolean; // read through the GitHub App
}

// Someone's GitHub, for the import page.
export interface GitHubAccount {
  id: number;
  login: string;
  settings_url?: string;
}

export interface GitHubRepo {
  full_name: string;
  private: boolean;
  default_branch: string;
  pushed?: number;
  url: string;
  account: number;
}

export interface GitHubView {
  enabled: boolean;
  connected: boolean;
  login?: string;
  install_url?: string;
  accounts: GitHubAccount[];
  repositories: GitHubRepo[];
  truncated?: boolean; // some repositories weren't listed
}

// What the control plane found in a repository before anything was built.
export interface Finding {
  code: string;
  message: string;
  file?: string;
}

export interface DetectedVar {
  name: string;
  secret?: boolean;
  build_time?: boolean; // baked in when it is built
  optional?: boolean;
  from: string;
  wire?: { to: "backend" | "frontend"; path?: string; sure: boolean; why: string }; // it holds another app's address
}

export interface DetectedApp {
  folder: string; // "" for the repository's root
  name: string;
  framework: string;
  framework_name: string;
  kind: "frontend" | "backend" | "fullstack";
  runtime?: string;
  builder: "railpack" | "dockerfile";
  package_manager?: string;
  build?: string;
  start?: string;
  output?: string;
  static?: boolean;
  port: number;
  route: string;
  size: string;
  env?: DetectedVar[];
  needs?: { kind: string; name: string; reason: string; variable?: string; optional?: boolean }[];
  reasons: { about: string; why: string }[];
  warnings?: Finding[];
  scanned: number;
  source_files: number;
}

export interface Inspected {
  private?: boolean;
  repo: string;
  owner: string;
  name: string;
  branch: string;
  commit: string;
  project: string;
  apps: DetectedApp[];
  warnings?: Finding[];
  files: number;
  read: number;
  partial?: boolean;
}

export interface Build {
  id: string;
  commit: string;
  branch?: string;
  status: "queued" | "building" | "done" | "failed";
  error?: string;
  digest?: string;
  size_mb?: number;
  current?: boolean; // the build the app runs
  config_change?: boolean; // queued for a change of variables, made when it succeeds
  created: number;
  started?: number;
  finished?: number;
  logs?: string; // one build only: its latest lines
}

export interface Deployment {
  name: string;
  kind: string;
  image: string;
  port?: number;
  size?: string;
  units: number;
  cpu_milli: number;
  mem_mb: number;
  mode: "spot" | "standby" | "active";
  replicas: number;
  env?: Record<string, string>;
  secrets?: SecretInfo[];
  url?: string;
  status: DeployStatus;
  detail?: string;
  owner?: string;
  org_id?: string;
  org_name?: string;
  created: number;
  lease_until?: number;
  credits: number;
  copies: Copy[];
  logs?: string;
  failovers?: Failover[];
  digest?: string; // the build every copy should run; absent: never pinned
  digest_at?: number;
  rollout?: { done: number; of: number; since: number }; // a redeploy under way
  update_error?: string; // why the last redeploy was rolled back
  source?: BuildSource; // built from source: where from
  project?: string; // imported together with others: their shared label
  build?: Build; // built from source: its newest build
  health?: HealthCheck; // services: how its copies are checked
  warnings?: string[]; // only in the answer to deploying it: what to check, such as its port
}

// What an image says about itself, read from its registry before deploying
// (GET /api/v1/images/inspect, internal/cp/imageinspect.go).
export interface ImageInspect {
  image: string;
  checked: boolean; // its details were read; if not, note says why (the deploy still goes ahead)
  note?: string;
  digest?: string;
  platforms?: string[]; // e.g. linux/amd64, linux/arm64/v8
  runs_here: boolean; // false only when we know it can't (no linux/amd64 build)
  problem?: string; // why it can't, in plain words
  ports: { port: number; protocol: "tcp" | "udp" }[]; // what it declares with EXPOSE
  port?: number; // its only TCP port: what the form starts from
}

// A job: a container run to completion, by hand or on a cron schedule
// (internal/cp/jobs.go). Each run is billed per minute it started.
export type Overlap = "skip" | "allow" | "replace";

export type RunState = "queued" | "retrying" | "running" | "done" | "failed" | "timed_out" | "skipped" | "cancelled";

export interface JobSettings {
  image: string;
  cmd?: string[];
  size: string;
  cpu_milli: number;
  mem_mb: number;
  env?: Record<string, string>;
  schedule: string; // a cron expression; "" runs only by hand
  timezone: string;
  enabled: boolean;
  retries: number;
  max_minutes: number;
  overlap: Overlap;
}

export interface Job extends JobSettings {
  name: string;
  units: number;
  next_run?: number;
  last_run?: number;
  owner?: string;
  org_id?: string;
  org_name?: string;
  created: number;
  credits: number;
  runs: number;
  last?: Run;
  history?: Run[]; // one job: its newest runs
}

export interface Run {
  name: string;
  trigger: "schedule" | "manual";
  state: RunState;
  note?: string;
  due?: number;
  created: number;
  started?: number;
  ended?: number;
  attempts: number;
  exit_code?: number;
  machine?: string;
  credits: number;
  tries?: Attempt[]; // one run: each attempt with its output
}

export interface Attempt {
  attempt: number;
  machine: string;
  state: string;
  exit_code?: number;
  error?: string;
  output?: string;
  started?: number;
  ended?: number;
}

// Agent sandboxes (internal/cp/sandboxes.go, contracts/sandbox-api.yaml):
// throw-away microVMs people's code starts with a sandbox key.
export interface SandboxTemplate {
  name: string;
  description: string;
  image: string;
  packages?: string[];
  memory_mb: number; // what a sandbox of it gets unless it asks for other
  min_memory_mb?: number;
  cpus: number;
}

export interface SandboxInfo {
  api_url: string;
  templates: SandboxTemplate[];
  memory_mb: number[];
  cpus: number[];
  default_timeout_seconds: number;
  max_timeout_seconds: number;
  max_live: number;
  machines: number; // trusted machines that can run them now, for this person
  internet_machines: number; // of those, the ones that give sandboxes the internet, through the gateway (decisions 0049, 0081)
  max_internet_allow: number;
  pause_machines: number; // of those, the ones that can pause sandboxes (decision 0061)
  paused_keep_days: number; // a paused sandbox ends after this many days
  max_paused: number; // paused sandboxes one person may keep
  previews: boolean; // this platform gives sandboxes' ports links (decision 0062)
  preview_machines: number; // of the machines, the ones that can carry them
  max_previews: number; // shared ports per sandbox
  secrets: boolean; // this platform keeps secrets for sandboxes (SECRETS_KEY; decision 0063)
  secret_machines: number; // of the machines, the ones that can add them to sandboxes' calls
  max_secrets: number; // secrets one person keeps
  max_sandbox_secrets: number; // secrets one sandbox has
  fixed_address: boolean; // a gateway can give this person's sandboxes a fixed outgoing address (decision 0064)
  outgoing_address?: string; // that address: its gateway's
  egress_machines: number; // of the machines, the ones that can send sandboxes' internet through a gateway
  egress_always: boolean; // every sandbox with the internet goes out through the gateway (always true since decision 0081)
  internet_default?: boolean; // a sandbox made without saying has every website (decision 0081)
  dockerfile_machines: number; // of the machines, the ones that build templates from a Dockerfile (decision 0065)
  max_templates: number; // templates one person keeps
  volume_machines: number; // of the machines, the ones that keep volumes (decision 0066)
  max_volumes: number; // volumes one person keeps
  max_volume_gb: number; // the most one volume holds
  max_volumes_gb: number; // the most one person's volumes hold together
  max_sandbox_volumes: number; // volumes one sandbox has
  volume_copies: boolean; // volumes are copied off their machines, so they outlive one (decision 0067)
  copy_machines: number; // of the machines, the ones that copy volumes and start sandboxes again
  max_restarts: number; // times a sandbox made with on_machine_loss "restart" starts again
}

// One build of a template of the person's (decision 0065).
export interface SandboxTemplateVersion {
  version: number;
  state: "building" | "ready" | "failed";
  error?: string;
  progress?: { step: string; percent?: number; detail?: string };
  created_at: string;
  built_at?: string;
}

// A template of the person's, made from a Dockerfile (decision 0065): each
// change is a new version, built once on a machine; sandboxes start from its
// newest one that built (version).
export interface YourSandboxTemplate {
  name: string;
  kind: "yours";
  description: string;
  image: string; // its Dockerfile's last FROM
  memory_mb: number;
  cpus: number;
  state: "building" | "ready" | "failed";
  version: number; // 0: none has built yet
  latest: SandboxTemplateVersion;
  dockerfile?: string; // these only from GET /api/v1/sandbox-templates/{name}
  files?: Record<string, string>;
  start?: string;
  ready?: string;
  log?: string;
  versions?: SandboxTemplateVersion[];
  created_at: string;
  updated_at: string;
}

// A secret a person keeps for their sandboxes (decision 0063): a key to
// another service and the websites it is for. Its value is never shown again.
export interface SandboxSecret {
  name: string;
  hosts: string[];
  created_at: string;
  updated_at: string;
}

// A volume of the person's (decision 0066): a disk that outlives sandboxes.
// A sandbox made with volumes: [{ name, path }] has it at path, and what it
// writes there is kept for the next sandbox made with it. It stays on the
// machine that made it, so its sandboxes run there; with copies (decision
// 0067) a copy of it goes off that machine each minute, and if the machine
// dies it moves to another one as that copy left it.
export interface SandboxVolume {
  name: string;
  size_gb: number;
  state: "new" | "ready" | "in_use"; // new: no sandbox has had it yet
  sandbox?: string; // in_use: the sandbox that has it
  unavailable?: string; // why no sandbox can have it now (its machine is offline, say)
  created_at: string;
  last_used_at?: string;
  copied_at?: string; // when its newest copy off its machine was made (decision 0067)
}

// A shared port of a sandbox and its link (decision 0062): anyone with the
// link opens what listens on that port inside it, while it runs.
export interface SandboxPreview {
  port: number;
  url: string;
  dev?: boolean; // a dev server: it sees localhost:PORT as its host
  allow?: string[];
}

export interface SandboxKey {
  prefix: string;
  name: string;
  created: number;
  last_used?: number;
  key?: string; // only in the answer that makes it
}

// pausing: its machine saves its memory and its disk; paused: saved, switched
// off, until it is resumed or ends after paused_keep_days (decision 0061).
export type SandboxState = "starting" | "running" | "pausing" | "paused" | "ended" | "failed";

export interface Sandbox {
  id: string;
  template: string;
  image: string;
  state: SandboxState;
  progress?: { step: string; percent?: number; detail?: string };
  end_reason?: "deleted" | "timeout" | "no_credits" | "paused_too_long";
  memory_mb: number;
  cpus: number;
  timeout_seconds: number;
  on_timeout?: "end" | "pause"; // what its time running out does
  on_machine_loss?: "fail" | "restart"; // what its machine dying does (decision 0067)
  restarts?: number; // the times it started again, on another machine or its own
  paused_at?: string;
  paused_mb?: number; // the memory it saved, billed as a snapshot
  created_at: string;
  expires_at?: string;
  ended_at?: string;
  error?: string;
  metadata?: Record<string, string>;
  internet?: SandboxInternet; // none: no network at all
  previews?: SandboxPreview[]; // its shared ports' links (decision 0062)
  secrets?: string[]; // the secrets it was made with (decision 0063)
  outgoing_address?: string; // with a fixed outgoing address: where websites see it come from (decision 0064)
  volumes?: { name: string; path: string }[]; // the person's volumes it has, and where (decision 0066)
  key?: string; // the prefix of the key that made it
  credits?: number;
}

// sandboxTerminalURL asks for a single-use address to a root shell in one of
// the person's running sandboxes (decision 0053). Like a VPS's terminal, it is
// on the control plane's own host.
export async function sandboxTerminalURL(id: string, cols: number, rows: number): Promise<string> {
  const { url } = await api<{ url: string }>(`/api/v1/sandboxes/${encodeURIComponent(id)}/terminals`, { method: "POST", body: { cols, rows } });
  return url;
}

// A file or folder in a running sandbox, as its Files tab lists them.
export interface SandboxFile {
  name: string;
  path: string;
  type: string; // file, dir or link
  size: number;
  mode: string;
  modified_at: string;
}

// sandboxFileURL is where the dashboard downloads one of a sandbox's files
// (signed in: the browser sends the session's cookie).
export function sandboxFileURL(id: string, path: string) {
  return withOrg(`/api/v1/sandboxes/${encodeURIComponent(id)}/files?path=${encodeURIComponent(path)}`);
}

// A sandbox's internet (decision 0049): the websites it may reach (example.com,
// *.example.com, or * for all), and the last names its machine's filter turned
// away, newest last.
export interface SandboxInternet {
  allow: string[];
  blocked?: string[];
}

// One lab machine on the admin's list (Sandboxes > Machines).
export interface SandboxMachine {
  id: string;
  name: string;
  status: string;
  arch: string;
  org_name?: string;
  owner?: string;
  mem_mb: number;
  can_run: boolean; // its guest agent has the sandbox calls
  trusted: boolean;
  internet: boolean; // it gives sandboxes the internet, through Meshly's gateway; off when its owner said meshly labs internet off, or its agent is old
  live: number;
  labs_error?: string;
}

// The admin's Labs page (GET /api/v1/admin/labs, labsadmin.go): counts,
// health checks, lab machines, sessions, and the labs log.
export interface LabsPage {
  now: number;
  checks: LabCheck[];
  counts: LabCounts;
  machines: LabMachine[];
  keys: LabKey[];
  sessions: LabSession[];
  events: LabEvent[];
}

// One part a lab needs, judged: idle when there is nothing to judge.
export interface LabCheck {
  id: "machines" | "connections" | "api" | "sessions" | "terminals";
  title: string;
  status: "ok" | "warn" | "bad" | "idle";
  detail: string;
}

export interface LabCounts {
  starting: number;
  ready: number;
  stopped: number;
  sandboxes: number; // of the live sessions
  terminals_open: number;
  learners_now: number;
  learners_day: number;
  learners_week: number;
  learners_all: number;
  started_day: number;
  failed_day: number;
  machines: number; // shared with labs
  machines_online: number;
  machines_connected: number; // online, with the agent's tunnel up
  sharers: number;
  mem_free_mb: number;
  machines_downloading?: number; // online, but still downloading the labs: no session comes to them yet
}

export interface LabMachine {
  id: string;
  name: string;
  owner: string;
  owner_email?: string;
  os: string;
  arch: string;
  status: string;
  connected: boolean;
  last_seen: number;
  online_since: number;
  sharing: boolean; // its owner shares it with labs
  able: boolean; // its agent can run lab sessions
  error?: string;
  mem_mb: number;
  used_mb: number;
  sessions: number;
  sandboxes: boolean;
  vm?: string; // "pvm": its /dev/kvm is PVM's, in software (no hardware virtualization); absent: the CPU's own
  downloads?: LabDownloads; // absent when its agent doesn't download the labs ahead
}

// How far a lab machine is with the labs' downloads. It takes sessions once
// ready: it has tried each download once.
export interface LabDownloads {
  ready: boolean;
  have: number;
  total: number;
  doing?: string;
  failed?: { key: string; image: string; error: string }[];
}

// A learning platform's service key, never the key itself.
export interface LabKey {
  prefix: string;
  name: string;
  org: string; // "" is the community cloud
  created_at: number;
  last_used_at: number;
}

export interface LabSession {
  id: string;
  kind: "lab" | "sandbox";
  lab: string;
  learner: string;
  owner?: string; // a sandbox's person
  state: "starting" | "ready" | "stopped" | "failed" | "expired" | "ended";
  step?: string;
  percent?: number;
  detail?: string; // the step in words, from the agent
  error?: string;
  machine_id: string;
  machine: string;
  mem_mb: number;
  created_at: number;
  last_active_at: number;
  expires_at: number;
  ended_at: number;
}

export interface LabEvent {
  id: number;
  at: number;
  topic: "session" | "machine" | "terminal" | "api";
  level: "info" | "warn" | "error";
  what: string;
  session_id?: string;
  kind?: string;
  lab?: string;
  learner?: string;
  machine_id?: string;
  machine?: string;
}

export interface RedeployResult {
  updated: boolean;
  rolling: boolean;
  digest: string;
  build?: string; // an app built from source: the build started (or already waiting)
  warnings?: string[]; // the new build declares another port than the app's
}

// A secret as the control plane shows it: never its value. Where it is:
// control-plane (a community API key: the app has a stand-in key and calls go
// through /egress), container (an organization's own servers), or visible (a
// community app uses it itself: the machine's owner can read it).
export interface SecretInfo {
  name: string;
  host?: string;
  url_env?: string;
  url_path?: string;
  where: "control-plane" | "container" | "visible";
  uses: number;
  last_used?: number;
}

// A custom domain of an app (internal/cp/domains.go). pending: waiting for its
// TXT record; verified: proven, so it serves the app; taken: another account
// verified the same name first. Times are ms since the epoch; 0 means never.
export interface Domain {
  host: string;
  status: "pending" | "verified" | "taken";
  error: string; // why the last check failed, or why it went back to pending
  txt_name: string; // the TXT record that proves the domain is yours
  txt_value: string;
  cname: string; // where the domain points: this server's name for custom domains
  addresses: string[] | null; // that name's addresses, only for a root domain (no CNAME there); empty if the lookup failed
  pointing: boolean; // the domain already points at this server
  checked_at: number;
  verified_at: number;
  cert_until: number; // when its certificate expires; 0: none yet
  cert_error: string; // why the last certificate request failed
  url: string;
}

// TrafficPoint: one step of an app's request graphs (decision 0031). The
// counts are a minute; ms_p95 only where VictoriaMetrics keeps the numbers.
export interface TrafficPoint {
  t: number;
  requests: number;
  errors: number; // 5xx answers, and requests the app didn't accept
  client_errors: number; // 4xx answers
  ms_avg?: number;
  ms_p95?: number;
}

export interface Point {
  t: number;
  cpu_pct: number;
  cpu_milli: number;
  mem_mb: number;
  mem_total_mb?: number;
}

export interface Lease {
  id: string;
  app: string;
  role: string;
  machine: string;
  consumer: string;
  provider: string;
  org?: string;
  units: number;
  cpu_milli: number;
  mem_mb: number;
  start: number;
  end?: number;
  credits: number;
}

export interface LedgerEntry {
  at: number;
  since?: number; // a whole day's line: from then until at
  delta: number;
  reason: string;
  // What moved it (decision 0052); an older server leaves it out.
  kind?: "usage" | "earning" | "storage" | "welcome" | "purchase" | "refund" | "grant" | "other";
}

export interface CloudSummary {
  cloud: string;
  org_id?: string;
  capacity: Record<CapacityStatus, number>;
  mem_mb: Record<CapacityStatus, number>; // memory shared, by status
  mem_free_mb: number;
  machines: number;
  deployments: Record<string, number>;
  members: number;
}

export interface UserRow extends Account {
  created: number;
  credits: Credits;
  // From the security log (decision 0055), which keeps a year.
  signup_ip?: string;
  last_ip?: string;
  last_signin?: number;
}

// SecurityRow: one row of the security log (platform admins).
export interface SecurityRow {
  at: number;
  user_id?: string;
  email?: string;
  kind: string;
  method?: string;
  client?: string;
  ip?: string;
  user_agent?: string;
  browser?: string;
  detail?: string;
}

export interface TrendPoint {
  t: number;
  v: number;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// The cloud picked in the top bar: "all" (admins), "community", or an org id.
let cloud = "";
try {
  cloud = localStorage.getItem("cloud") ?? "";
} catch {
  /* storage blocked: start with the default cloud */
}
export function setCloud(c: string) {
  cloud = c;
  try {
    localStorage.setItem("cloud", c);
  } catch {
    /* private mode: the choice lasts this visit */
  }
}
export function currentCloud() {
  return cloud;
}

function withOrg(path: string) {
  if (!cloud || path.startsWith("/api/v1/auth") || path.startsWith("/api/v1/invites/") || path === "/api/v1/orgs") return path;
  return path + (path.includes("?") ? "&" : "?") + "org=" + encodeURIComponent(cloud);
}

export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(withOrg(path), {
    method: init?.method ?? "GET",
    headers: init?.body !== undefined || (init?.method && init.method !== "GET") ? { "Content-Type": "application/json" } : {},
    body: init?.body !== undefined ? JSON.stringify(init.body) : init?.method && init.method !== "GET" ? "{}" : undefined,
    credentials: "same-origin",
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new ApiError(res.status, (data && data.error) || res.statusText);
  return data as T;
}

// An app's custom domains (services only). Every call answers 400 "custom
// domains are off on this server" when the server has no domain target.
const domainsPath = (app: string, host?: string) =>
  `/api/v1/deployments/${encodeURIComponent(app)}/domains` + (host ? `/${encodeURIComponent(host)}` : "");

// listDomains: newest first. An empty list may come as null, so it is
// turned into [] here.
export async function listDomains(app: string) {
  return (await api<Domain[] | null>(domainsPath(app))) ?? [];
}

// addDomain checks the new claim at once, so a TXT record made beforehand
// verifies it straight away.
export function addDomain(app: string, host: string) {
  return api<Domain>(domainsPath(app), { method: "POST", body: { host } });
}

// checkDomain looks up the records now. A domain can be checked once every 10
// seconds; sooner answers 429.
export function checkDomain(app: string, host: string) {
  return api<Domain>(domainsPath(app, host) + "/verify", { method: "POST" });
}

export function removeDomain(app: string, host: string) {
  return api<null>(domainsPath(app, host), { method: "DELETE" });
}

// DomainCalls are the calls a list of custom domains makes: an app's, or a
// shared VPS port's (decision 0036). key names what the list belongs to.
export interface DomainCalls {
  key: string;
  list: () => Promise<Domain[]>;
  add: (host: string) => Promise<Domain>;
  check: (host: string) => Promise<Domain>;
  remove: (host: string) => Promise<null>;
}

export const appDomainCalls = (app: string): DomainCalls => ({
  key: `app:${app}`,
  list: () => listDomains(app),
  add: (host) => addDomain(app, host),
  check: (host) => checkDomain(app, host),
  remove: (host) => removeDomain(app, host),
});

// A shared VPS port's custom domains (internal/cp/vpsdomains.go): the same
// claims as an app's. They go when the port is no longer shared.
const vpsDomainsPath = (vps: string, port: number, host?: string) =>
  `/api/v1/vps/${encodeURIComponent(vps)}/ports/${port}/domains` + (host ? `/${encodeURIComponent(host)}` : "");

export const vpsDomainCalls = (vps: string, port: number): DomainCalls => ({
  key: `vps:${vps}:${port}`,
  list: async () => (await api<Domain[] | null>(vpsDomainsPath(vps, port))) ?? [],
  add: (host) => api<Domain>(vpsDomainsPath(vps, port), { method: "POST", body: { host } }),
  check: (host) => api<Domain>(vpsDomainsPath(vps, port, host) + "/verify", { method: "POST" }),
  remove: (host) => api<null>(vpsDomainsPath(vps, port, host), { method: "DELETE" }),
});

// VPSs (internal/cp/vps.go): a Linux box with root, placed once on one
// machine, where it stays. People reach it through the dashboard's terminal or
// `meshly ssh`, both carried over its machine's own tunnel.
export type VPSStatus = "waiting" | "creating" | "running" | "stopped" | "failed" | "deleting" | "lost" | "host_offline";

export interface VPS {
  id: string;
  name: string;
  image: string;
  image_label: string;
  tier: string;
  size: string;
  cpu_milli: number;
  mem_mb: number;
  units: number;
  power: "on" | "off"; // what its owner wants
  state: string; // what it is, as its machine last said
  status: VPSStatus; // what the page shows: the state, or host_offline
  error?: string;
  machine?: string;
  machine_status?: string;
  owner?: string;
  org_name?: string;
  community: boolean;
  created: number;
  started?: number;
  updated: number;
  seen?: number; // its machine's last word about it
  credits: number;
  reachable: boolean; // a terminal or SSH session can open now
  host_key?: string;
  disk_mb: number;
  private_ip?: string; // on its private network, while that is on (decision 0044)
  public_ip?: string; // its own public address
  delete_protection: boolean; // it can't be deleted until this is off
  firewall_on: boolean; // its public address lets in only what its rules allow (decision 0045)
  copies: VPSCopies;
  boot: VPSBoot;
  ports?: VPSPorts; // its page only
  snapshots?: VPSSnapshots; // its page only (decision 0039)
  network?: VPSNetwork; // its page only (decision 0044)
  firewall?: VPSFirewall; // its page only (decision 0045)
  ssh?: { command: string; config: string; known_host: string; keys: number; authorized_keys?: string };
  events?: { at: number; what: string }[];
}

// A VPS on Meshly's private network (decision 0044): through a tunnel to one
// of Meshly's gateways it has a private address its owner's other VPSs reach,
// wherever each runs. With egress, all its internet traffic goes through the
// gateway too, and leaves from the gateway's address, or from a public address
// of its own, which also reaches it from the internet.
export interface VPSNetwork {
  mode: "" | "private" | "egress"; // what it has
  chosen: string; // what its owner chose (forced egress can give more)
  forced?: boolean; // this platform sends all VPS traffic through a gateway
  available: boolean; // Meshly has a gateway running
  address?: string; // its private address, kept for life
  network?: string;
  gateway?: string; // its gateway's name (and where it is)
  gateway_online?: boolean;
  egress_ip?: string; // where its internet traffic comes from (egress)
  public_ip?: string; // its own public address
  connected: boolean; // its gateway heard from it in the last few minutes
  handshake?: number;
  error?: string; // why its machine couldn't make its tunnel
  machine_can: boolean; // its machine's agent can make its tunnel
  free_ips: number; // public addresses it could take now (0 when Meshly gives out none)
  ips_offered?: boolean; // Meshly still gives out public addresses of their own (decision 0071)
  door?: string; // its gateway's shared address, where its forwarded ports are
  forwards?: VPSForward[]; // its ports on that address
  ssh_door?: string; // the SSH door, for ssh -J (decision 0071)
  forwards_on?: boolean; // its operator turned on ports from the internet (VPS_FORWARDS)
  peers?: { name: string; private_ip: string }[]; // its owner's other VPSs on its network
}

// One of a VPS's ports on its gateway's shared address (internal/cp/vpsforwards.go,
// decision 0071): what comes to address (door:port) goes to the VPS's to_port.
export interface VPSForward {
  proto: "tcp" | "udp";
  port: number; // on the gateway's address, picked by Meshly
  to_port: number; // the VPS's own
  address: string; // what people connect to
  note?: string;
  opened_at: number;
}

// A VPS's firewall (internal/cp/vpsfirewall.go, decision 0045): a cloud's
// security group for its public address. Off, everything sent there reaches
// it; on, only what its rules let in, checked on its gateway. Answers to its
// own connections, and its owner's other VPSs, always get in.
export interface FirewallRule {
  proto: "tcp" | "udp" | "icmp"; // icmp: ping
  ports?: string; // tcp and udp: "22" or "8000-8100"
  from?: string; // an IPv4 address or CIDR range; empty: anywhere
  note?: string;
}

export interface VPSFirewall {
  on: boolean;
  rules: FirewallRule[];
  max: number;
  applies: boolean; // it has a public address for the rules to guard
}

// Meshly's gateways (internal/cp/gateways.go, decision 0044), for the
// platform admin: servers Meshly rents near its providers.
export interface Gateway {
  id: string;
  name: string;
  region?: string;
  endpoint: string; // where VPSs' tunnels reach it, host:port
  egress_ip?: string; // the address VPSs' internet traffic leaves from
  public_key?: string; // set once it first checks in
  online: boolean;
  last_seen?: number;
  up_to_date: boolean; // it applied what it should do now
  error?: string;
  addresses?: string[]; // on its internet-facing interface
  networks: number;
  vps: number; // VPSs it carries
  connected: number; // of those, heard from lately
  ips: GatewayIP[];
  created: number;
}

export interface GatewayIP {
  ip: string; // a public address bought for VPSs
  local_ip?: string; // its form on the gateway, when the provider translates it (AWS)
  vps?: string; // the VPS it is given to
  owner?: string;
  on_interface: boolean; // the gateway has it in place
}

export interface Gateways {
  gateways: Gateway[];
  egress: string; // VPS_EGRESS: optin, community or all
}

export interface GatewayToken {
  id: string;
  token: string;
  install: string; // the command that installs it, with its token
}

// Who had an address, and when (an abuse report's question).
export interface AddressRecord {
  ip: string;
  kind: "private" | "public";
  vps: string;
  owner: string;
  start: number;
  end?: number; // still theirs when absent
}

// A VPS's ports (decision 0036): each shared one has a link that reaches it
// through its machine's tunnel, wherever the VPS runs.
export interface VPSPorts {
  on: boolean; // this platform gives VPS ports links
  can_limit?: boolean; // it knows visitors' addresses for sure, so a link can be limited to some (decision 0042)
  links?: { port: number; url: string; dev?: boolean; allow?: string[] }[];
  listening?: { port: number; loopback?: boolean }[]; // what its programs listen on now
}

// How a VPS boots (decision 0035): with systemd, services enabled in it start by
// themselves at every boot; basic, Meshly's own init runs rc.local, cron and the
// startup command. Its machine keeps the startup command running either way.
// Snapshots (internal/cp/vpssnapshots.go, decision 0039): its disk as it was
// at one moment, to roll it back to.
export interface VPSSnapshot {
  id: string;
  name?: string;
  daily?: boolean;
  state: "pending" | "ready" | "failed"; // pending: its machine is sending the copy it holds
  error?: string;
  created: number;
  taken_at?: number; // the moment it holds
}

export interface VPSSnapshots {
  on: boolean; // this platform keeps copies, so it can keep snapshots
  daily: boolean; // one a day, the last `keep` kept
  max: number; // snapshots of one's own
  keep: number; // daily ones kept
  bytes: number; // its copies and snapshots, sealed, in storage
  list: VPSSnapshot[];
}

export interface VPSBoot {
  mode?: "systemd" | "basic" | "rescue" | ""; // as its machine last said ("" before it first ran)
  startup?: string; // the command its owner wants kept running (its page only)
  failed_units?: string[]; // systemd services that failed since it last started
  note?: string; // why it boots basic when it could have systemd
  machine_systemd: boolean; // its machine can start a VPS with systemd
  installing?: boolean; // its machine is installing systemd into its disk
  // Decision 0037: rescue mode asked for; the setup script (its page only)
  // and how it went; what its machine's agent can do ("rescue", "setup", "metadata").
  rescue?: boolean;
  setup?: string;
  setup_state?: "waiting" | "running" | "done" | "failed";
  setup_exit?: number;
  machine_can?: string[];
}

// A VPS's copies (internal/cp/vpscopies.go): its disk, sent by its machine
// every every_s seconds as what changed, sealed with its own key.
export interface VPSCopies {
  on: boolean; // this platform keeps copies
  every_s?: number;
  seq?: number; // how many it has made
  copied_at?: number; // when the newest was last known to match its disk
  bytes?: number; // kept, sealed
  move_after_min: number; // its machine offline this long: it restarts elsewhere (0 = it waits)
  move_at?: number; // its machine is offline: when it moves
  // The write log (decision 0022): "log" = every write goes to the hub within
  // seconds; "photos" = only copies do (no NBD on its machine, or catching up).
  mode?: "log" | "photos" | "";
  live?: boolean;
  logged_at?: number; // when the hub last got a batch of writes
  lag_ms?: number; // how long the oldest saved write the hub lacks has waited
  backlog_bytes?: number;
  upload_bps?: number;
  throttled?: boolean; // its writes are slowed to keep within lag_budget
  lag_budget: number; // seconds it may fall behind before its disk is slowed (0 = never)
  // Decision 0023: what to tell its owner while it waits or moves.
  saved_at?: number; // when the platform last had everything it saved
  held?: boolean; // its machine is offline, and no other machine has room: it waits there
  move_to?: string; // the machine it would restart on now (its page only)
  newest_on?: string; // waiting: the machine that keeps its newest disk
  newest_on_status?: string;
  continues?: boolean; // being placed on a machine that keeps its newest disk: it continues from it
  // A planned move (decision 0024): its owner moves it, losing nothing.
  moving_to?: string; // the machine it is moving to
  moving_since?: number;
  move_starts_at?: number; // a move that waits until then (its machine's owner is switching it off, decision 0041)
  move_options?: { name: string; online_pct: number }[]; // where it could move now, best first (its page only)
  machine_online_pct?: number; // how much of its life its machine has been online
  // A planned move that copies first (decision 0054): its new machine fetches
  // its disk ahead while it runs on.
  move_copying?: boolean;
  move_copied?: number; // the copy the new machine holds in full
  move_progress?: string; // how far it is with the next, e.g. "420 of 940 MB (45%)"
  restoring?: string; // while it is made: how far its machine is with restoring its copy
}

export interface VPSOptions {
  images: { id: string; label: string; image: string }[];
  sizes: Record<string, SizeSpec>;
  min_mem_mb: number;
  disk_gb: number[];
  copies: boolean;
  copy_every_s: number;
}

export interface SSHKey {
  id: string;
  name: string;
  type: string;
  fingerprint: string;
  created: number;
}

export const vpsPath = (name: string, rest = "") => `/api/v1/vps/${encodeURIComponent(name)}${rest}`;

// vpsTerminalURL asks for a single-use pass to a VPS's terminal and gives the
// WebSocket address to open with it. The address is the control plane's own
// host, which may not be this page's: on Vercel the dashboard's API calls pass
// through to the control plane, but WebSockets can't, and the session cookie
// stays on this page's host.
export async function vpsTerminalURL(name: string, cols: number, rows: number): Promise<string> {
  const { url } = await api<{ url: string }>(vpsPath(name, "/terminal/ticket"), { method: "POST" });
  return `${url}&cols=${cols}&rows=${rows}`;
}
