/* ToolsHub binder tab: rhetoric (family: story). Its sections live in
 * 3 lazily loaded groups (rhetoric-a, rhetoric-b, rhetoric-c) so no
 * chunk exceeds the 250KB gz budget; groups paint progressively
 * behind skeleton lines instead of one long parse. Sections moved
 * verbatim; honesty contract in ../shared.tsx. */
import { Suspense, lazy, memo } from "react";
import type { JSX } from "react";

const RhetoricA = lazy(() => import("./rhetoric-a"));
const RhetoricB = lazy(() => import("./rhetoric-b"));
const RhetoricC = lazy(() => import("./rhetoric-c"));

function GroupSkeleton(props: { label: string }): JSX.Element {
  return (
    <div className="vp-tools-skeleton" role="status" aria-label={`Opening ${props.label}`}>
      <p className="vp-tools-skeleton__label">Opening {props.label}…</p>
      <div className="vp-tools-skeleton__lines" aria-hidden={true}>
        <span /><span /><span />
      </div>
    </div>
  );
}

/** Binder panel: the rhetoric tab, mounted only when visited. */
const RhetoricPanel = memo(function RhetoricPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--story">
      <Suspense fallback={<GroupSkeleton label="Rhetoric readings" />}>
        <RhetoricA documentText={props.documentText} docType={props.docType} />
      </Suspense>
      <Suspense fallback={<GroupSkeleton label="Rhetoric readings" />}>
        <RhetoricB documentText={props.documentText} docType={props.docType} />
      </Suspense>
      <Suspense fallback={<GroupSkeleton label="Rhetoric readings" />}>
        <RhetoricC documentText={props.documentText} docType={props.docType} />
      </Suspense>
    </div>
  );
});
export default RhetoricPanel;
