import { ArrowRight } from "lucide-react";
import { Suspense } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { guides, posts, type Entry } from "../articles/list";
import { By, Head, Page } from "../articles/parts";
import { Container } from "./landing";
import { NotFound } from "./notfound";

// The guides and the engineering blog: two lists, and the page of each text.

const Body = ({ of }: { of: Entry }) => <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}><of.Body /></Suspense>;

const more = "inline-flex items-center gap-1.5 text-md font-medium text-link [&_svg]:size-4 [&_svg]:transition-transform [&_svg]:duration-150 group-hover:[&_svg]:translate-x-0.5";
const card = "card-link group relative block overflow-hidden rounded-2xl border border-border bg-surface shadow-xs";

export function GuidesPage() {
  const line = "Set up Meshly one step at a time, with what you should see at each step.";
  return (
    <Page title="Guides" line={line}>
      <Head title="Guides" line={line} />
      <Container className="grid max-w-[1080px] gap-5 pb-24 sm:grid-cols-2 sm:pb-32 lg:grid-cols-1">
        {guides.map(({ slug, title, line, Cover }) => (
          <Link key={slug} to={`/guides/${slug}`} className={`${card} sm:max-lg:only:col-span-2 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`}>
            <Cover className="border-0! lg:h-full [&>canvas]:lg:h-full [&>canvas]:lg:object-cover" />
            <span className="flex flex-col items-start justify-center gap-3 p-6 lg:p-10">
              <h2 className="text-2xl font-semibold tracking-[-0.02em] lg:text-3xl">{title}</h2>
              <span className="max-w-[46ch] text-pretty text-lg text-fg-2">{line}</span>
              <span className={more}>Open the guide<ArrowRight aria-hidden /></span>
            </span>
          </Link>
        ))}
      </Container>
    </Page>
  );
}

export function GuidePage() {
  const { slug } = useParams(), [params] = useSearchParams(), guide = guides.find((g) => g.slug === slug);
  if (!guide) return <NotFound />;
  return (
    <Page title={guide.title} line={guide.line} view={params.toString()}>
      <Head back={["Guides", "/guides"]} title={guide.title} line={guide.line} />
      <Body of={guide} />
    </Page>
  );
}

export function BlogPage() {
  const line = "How Meshly works inside: the problems we met, what we chose, and what it costs.";
  return (
    <Page title="Engineering blog" line={line}>
      <Head title="Engineering blog" line={line} />
      {/* The newest is the large one. */}
      <Container className="grid max-w-[1080px] gap-5 pb-24 sm:grid-cols-2 sm:pb-32 lg:grid-cols-3">
        {posts.map(({ slug, title, line, date, minutes, Cover }, i) => (
          <Link key={slug} to={`/blog/${slug}`} className={`${card} ${i ? "flex flex-col sm:max-lg:last:even:col-span-2" : "sm:col-span-full xl:grid xl:grid-cols-[minmax(0,7fr)_minmax(0,6fr)]"}`}>
            <Cover className={`border-0! ${i ? "" : "xl:h-full [&>canvas]:xl:h-full [&>canvas]:xl:object-cover"}`} />
            <span className={`flex flex-1 flex-col items-start gap-3 p-6 ${i ? "" : "justify-center sm:p-10"}`}>
              <h2 className={`max-w-[24ch] text-balance font-semibold tracking-[-0.02em] ${i ? "text-2xl" : "text-2xl sm:text-3xl"}`}>{title}</h2>
              <span className="max-w-[62ch] text-pretty text-lg text-fg-2">{line}</span>
              <By date={date} minutes={minutes} className={i ? "mt-auto pt-2" : "pt-2"} />
            </span>
          </Link>
        ))}
      </Container>
    </Page>
  );
}

export function PostPage() {
  const { slug } = useParams(), post = posts.find((p) => p.slug === slug);
  if (!post) return <NotFound />;
  return (
    <Page title={post.title} line={post.line}>
      <Head back={["Engineering blog", "/blog"]} title={post.title} line={post.line}>
        <By date={post.date} minutes={post.minutes} className="mt-6" />
      </Head>
      <Container className="max-w-[1080px] pb-14 sm:pb-20"><post.Cover className="rounded-2xl sm:rounded-[28px]" /></Container>
      <Body of={post} />
    </Page>
  );
}
