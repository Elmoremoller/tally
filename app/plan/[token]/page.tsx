import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Backdrop } from "@/components/Backdrop";
import { BeginnerPlanPage } from "@/components/beginner/BeginnerPlanPage";
import { PathPlanPage } from "@/components/beginner/PathPlanPage";
import { PlanPage } from "@/components/plan/PlanPage";
import { PlanWaiting } from "@/components/plan/PlanWaiting";
import { SiteNav } from "@/components/SiteNav";
import { orderEmail, pathEvents, planByToken } from "@/lib/funnel-db";
import { PATH_VERSION, savedFrom, validPath, type PathPlan } from "@/lib/beginner/path";
import { PATH_V4, validPathV4, type PathV4 } from "@/lib/beginner/workflow";
import { offer } from "@/lib/offer";
import { planCopy } from "@/lib/plan-copy";
import { writePlanAfterResponse } from "@/lib/plan-generation";
import type { BeginnerPlan } from "@/lib/beginner/plan-writer";
import type { PlanContent } from "@/lib/plan-writer";

// Her plan's private page. The long random token in the address is the only way in. While the plan is
// being written it shows a calm waiting page that refreshes itself, and picks the writing up again if no
// attempt is running, so a paid plan always gets written. Kept out of search results.
export const maxDuration = 300;
export const metadata: Metadata = {
  title: `Your plan · ${offer.name}`,
  robots: { index: false },
};

export default function Page({ params, searchParams }: PageProps<"/plan/[token]">) {
  return (
    <>
      <SiteNav cta={false} />
      <Suspense
        fallback={
          <main id="main" className="plan" aria-busy="true">
            <Backdrop progress={1} />
          </main>
        }
      >
        <TokenPlan params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function TokenPlan({
  params,
  searchParams,
}: {
  params: PageProps<"/plan/[token]">["params"];
  searchParams: PageProps<"/plan/[token]">["searchParams"];
}) {
  // Always decided per request: the plan is read from the database every time.
  await connection();
  const { token } = await params;
  const { welcome } = await searchParams;
  const plan = await planByToken(token);
  if (!plan) {
    return (
      <main id="main" className="page-narrow">
        <Backdrop progress={0.3} />
        <h1 className="page-title">{planCopy.notFoundTitle}</h1>
        <p className="page-text">{planCopy.notFoundText}</p>
        <Link href="/login" className="btn btn-lg page-cta">
          Send me a link
        </Link>
      </main>
    );
  }

  // Version 2 is the beginner version's plan, and version 3 her paid path (Phase 6). Older plans keep their pages.
  const content = plan.content as PlanContent | BeginnerPlan | PathPlan | PathV4 | null;
  const path =
    plan.status === "ready" &&
    ((content?.version === PATH_VERSION && validPath(content)) || (content?.version === PATH_V4 && validPathV4(content)))
      ? content
      : null;

  // Her email (for the welcome note) and her path answers so far are read at the same time, not one after
  // the other, so the page opens sooner. Her answers let her progress show on any device; without them the
  // path still shows, from the start.
  const [email, events] = await Promise.all([
    welcome === "1" ? orderEmail(plan.order_id).catch(() => null) : null,
    path
      ? pathEvents(plan.session_id).catch((error) => {
          console.error("Loading her path answers failed", error);
          return [];
        })
      : [],
  ]);
  const note = email ? { email, token } : null;
  if (plan.status === "ready" && content?.version === 1) return <PlanPage content={content} welcome={note} />;
  if (plan.status === "ready" && content?.version === 2) return <BeginnerPlanPage content={content} welcome={note} />;
  if (path) return <PathPlanPage content={path} token={token} saved={savedFrom(events, plan.id)} welcome={note} />;

  // The database starts an attempt only when none is running (or one stopped over 3 minutes ago).
  if (plan.status === "pending") await writePlanAfterResponse(plan.id);
  return <PlanWaiting failed={plan.status === "failed"} welcome={note} />;
}
