import Link from "next/link";
import type { ReactNode } from "react";
import { Lockup } from "@/components/brand/Logo";
import { offer } from "@/lib/offer";

/**
 * The quiz's header: a back control on the left, the logo in the middle, and the progress line under it.
 * The line is a progress bar for screen readers too, so they hear how far through the quiz she is.
 */
export function QuizHeader({ progress, back, home = "/" }: { progress: number; back?: ReactNode; home?: string }) {
  return (
    <header className="quiz-head">
      <div className="quiz-head-row">
        {back ?? <span />}
        <Link href={home} className="quiz-brand" aria-label={`${offer.name}, home`}>
          <Lockup />
        </Link>
        <span />
      </div>
      <div
        className="quiz-progress"
        role="progressbar"
        aria-label="Quiz progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(Math.min(Math.max(progress, 0), 1) * 100)}
      >
        <span aria-hidden="true" style={{ transform: `scaleX(${Math.max(progress, 0.04)})` }} />
      </div>
    </header>
  );
}
