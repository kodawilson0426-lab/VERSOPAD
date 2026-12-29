/* ToolsHub binder tab: words (family: word). Its sections live in
 * 4 lazily loaded groups (words-a, words-b, words-c1, words-c2) so no
 * chunk exceeds the 250KB gz budget; groups paint progressively
 * behind skeleton lines instead of one long parse. Sections moved
 * verbatim; honesty contract in ../shared.tsx. */
import { Suspense, lazy, memo } from "react";
import type { JSX } from "react";

const WordsA = lazy(() => import("./words-a"));
const WordsB = lazy(() => import("./words-b"));
const WordsC1 = lazy(() => import("./words-c1"));
const WordsC2 = lazy(() => import("./words-c2"));
const EchoSection = lazy(() => import("../EchoSection"));
const ReadabilitySection = lazy(() => import("../ReadabilitySection").then((m) => ({ default: m.ReadabilitySection })));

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

/** Binder panel: the words tab, mounted only when visited. */
const WordsPanel = memo(function WordsPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack vp-tools-family vp-tools-family--word">
      <Suspense fallback={<GroupSkeleton label="Words readings" />}>
        <WordsA documentText={props.documentText} docType={props.docType} />
      </Suspense>
      <Suspense fallback={<GroupSkeleton label="Words readings" />}>
        <WordsB documentText={props.documentText} docType={props.docType} />
      </Suspense>
      <Suspense fallback={<GroupSkeleton label="Words readings" />}>
        <WordsC1 documentText={props.documentText} docType={props.docType} />
      </Suspense>
      <Suspense fallback={<GroupSkeleton label="Words readings" />}>
        <WordsC2 documentText={props.documentText} docType={props.docType} />
      </Suspense>
      <Suspense fallback={<GroupSkeleton label="Echo and shape" />}>
        <EchoSection text={props.documentText} />
        <ReadabilitySection
          text={props.documentText}
          mode={props.docType === "song" || props.docType === "poem" ? "lines" : "prose"}
        />
      </Suspense>
    </div>
  );
});
export default WordsPanel;
