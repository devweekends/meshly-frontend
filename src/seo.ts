import { guideTexts, postTexts } from "./articles/texts";

// What search engines, AI assistants and link previews get. The app draws
// every page in the browser, so without this they all received the same empty
// page, named "Meshly". The build (vite.config.ts) writes, for each public
// page, an HTML file with its own title, description, address and links, and
// sitemap.xml and llms.txt. The control plane serves those files (its
// internal/cp/web.go); the app then starts in them as in index.html.

const SITE = "https://meshlycloud.com";

interface PublicPage {
  path: string;
  title: string; // as the page itself sets it in the browser's tab
  line: string;
  date?: string; // posts only
}

export const publicPages: PublicPage[] = [
  {
    path: "/",
    title: "Meshly: a cloud made of the computers you already have",
    line: "Deploy a container and get a public URL. Meshly runs it on laptops and servers people share, or on your own team's servers. Open source, with free credits to start.",
  },
  {
    path: "/download",
    title: "Download Meshly",
    line: "Share your computer's spare CPU and memory and earn credits while apps run on it. For Windows, Macs with Apple chips and Linux servers. Pause at any time.",
  },
  { path: "/guides", title: "Guides · Meshly", line: "Set up Meshly one step at a time, with what you should see at each step." },
  ...guideTexts.map((g) => ({ path: `/guides/${g.slug}`, title: `${g.title} · Meshly`, line: g.line })),
  { path: "/blog", title: "Engineering blog · Meshly", line: "How Meshly works inside: the problems we met, what we chose, and what it costs." },
  ...postTexts.map((p) => ({ path: `/blog/${p.slug}`, title: `${p.title} · Meshly`, line: p.line, date: p.date })),
  { path: "/privacy", title: "Privacy policy · Meshly", line: "What Meshly collects, why, how long we keep it and who sees it, in plain words." },
  { path: "/terms", title: "Terms and conditions · Meshly", line: "The rules for using Meshly, sharing a computer and buying credits, in plain words." },
];

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const bare = (title: string) => title.replace(/ · Meshly$/, "");

// "1 January 2027" as 2027-01-01.
function isoDate(date: string) {
  const [day, month, year] = date.split(" ");
  const n = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].indexOf(month) + 1;
  if (!n || !Number(day) || !Number(year)) throw new Error(`not a date like "1 January 2027": ${date}`);
  return `${year}-${String(n).padStart(2, "0")}-${day.padStart(2, "0")}`;
}

// Structured data: only what the page shows.
function structured(p: PublicPage) {
  const org = { "@type": "Organization", name: "Meshly", url: `${SITE}/`, logo: `${SITE}/android-chrome-512x512.png`, sameAs: ["https://github.com/devweekends/meshly-control-plane"] };
  const out: object[] = [];
  if (p.path === "/") out.push(org, { "@type": "WebSite", name: "Meshly", alternateName: "Meshly Cloud", url: `${SITE}/` });
  if (p.date) out.push({ "@type": "BlogPosting", headline: bare(p.title), description: p.line, datePublished: isoDate(p.date), author: { "@type": "Organization", name: "The Meshly team", url: `${SITE}/` }, publisher: org, mainEntityOfPage: SITE + p.path });
  const [, section, slug] = p.path.split("/");
  if (slug) {
    const crumb = (position: number, name: string, path: string) => ({ "@type": "ListItem", position, name, item: SITE + path });
    out.push({ "@type": "BreadcrumbList", itemListElement: [crumb(1, section === "blog" ? "Engineering blog" : "Guides", `/${section}`), crumb(2, bare(p.title), p.path)] });
  }
  return out.length ? JSON.stringify({ "@context": "https://schema.org", "@graph": out }).replace(/</g, "\\u003c") : "";
}

// pageFile is where a page's HTML goes: /guides/deploy-an-app is in
// guides/deploy-an-app.html, and / in home.html, because index.html stays the
// page of every other address.
export const pageFile = (path: string) => (path === "/" ? "home" : path.slice(1)) + ".html";

// swap replaces one piece of index.html, and fails the build if it has gone.
function swap(html: string, from: RegExp, to: string) {
  if (!from.test(html)) throw new Error(`index.html has no ${from}`);
  return html.replace(from, () => to);
}

export function pageHTML(index: string, p: PublicPage) {
  const title = escape(p.title), line = escape(p.line), url = SITE + p.path, data = structured(p);
  let html = swap(index, /<title>[^<]*<\/title>/, `<title>${title}</title>`);
  html = swap(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${line}" />\n    <link rel="canonical" href="${url}" />`);
  html = swap(html, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${title}" />\n    <meta property="og:url" content="${url}" />\n    <meta property="og:type" content="${p.date ? "article" : "website"}" />\n    <meta property="og:site_name" content="Meshly" />`);
  html = swap(html, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${line}" />`);
  if (data) html = swap(html, /<\/head>/, `  <script type="application/ld+json">${data}</script>\n  </head>`);
  // Without JavaScript: what the page is about, and the way to the others.
  const links = publicPages.map((o) => `<li><a href="${o.path}">${escape(bare(o.title))}</a></li>`).join("");
  return swap(html, /<div id="root"><\/div>/, `<div id="root"></div>\n    <noscript><h1>${escape(bare(p.title))}</h1><p>${line}</p><p>This site needs JavaScript.</p><ul>${links}</ul></noscript>`);
}

export const sitemap = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicPages
    .map((p) => `  <url><loc>${SITE}${p.path}</loc>${p.date ? `<lastmod>${isoDate(p.date)}</lastmod>` : ""}</url>`)
    .join("\n")}\n</urlset>\n`;

// llms.txt: the same pages as plain text, for AI assistants (llmstxt.org).
export const llms = () =>
  `# Meshly\n\n> ${publicPages[0].line}\n\n## Pages\n\n${publicPages.slice(1).map((p) => `- [${bare(p.title)}](${SITE}${p.path}): ${p.line}`).join("\n")}\n\n## Source code\n\n- [Control plane](https://github.com/devweekends/meshly-control-plane)\n- [Agent and desktop app](https://github.com/devweekends/meshly-agent)\n- [Dashboard](https://github.com/devweekends/meshly-frontend)\n- [JavaScript SDK](https://github.com/devweekends/meshly-sdk)\n`;
