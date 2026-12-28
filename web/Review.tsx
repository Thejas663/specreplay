import { Fragment, useId, useMemo, useRef, useState } from "react";
import {
  ArrowRight, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, Ellipsis, FilePenLine, FileText,
  FlaskConical, History, Info, Link2, ListFilter, Pencil, Quote, RotateCcw, Trash2,
} from "lucide-react";
import type { Comparison, LinkedArtifact, Rule } from "../src/comparison.ts";
import { pairKey } from "../src/decisions.ts";
import { ActionMenu } from "./ActionMenu.tsx";
import { dialogTrigger } from "./Dialogs.tsx";
import { DecisionBadge, DecisionControls, type ReviewActions } from "./ReviewControls.tsx";
import { wordDiff, visibleSpaces } from "./diff.ts";
import type { Edit } from "./input.ts";
import { Status } from "./Requirements.tsx";
import { issuePages, quoteLabel, reviewReason } from "./workspace.ts";

type Action = (kind: Edit["kind"]) => void;

function RuleActions({ rule, edit }: { rule: Rule; edit: Action }) {
  if (rule.change === "removed") {
    return <button onClick={dialogTrigger(() => edit("restore"))}><RotateCcw />Restore</button>;
  }
  return (
    <div className="rule-actions">
      <button className="edit-rule" aria-label="Edit" title="Edit" onClick={dialogTrigger(() => edit("edit"))}>
        <Pencil /><span>Edit</span>
      </button>
      <ActionMenu className="icon" label="More requirement actions" trigger={<Ellipsis />}>
        {rule.change === "changed" && <button onClick={() => edit("restore")}><RotateCcw />Restore original</button>}
        <button className="remove" onClick={() => edit("remove")}><Trash2 />Remove from proposal</button>
      </ActionMenu>
    </div>
  );
}

function Diff({ rule }: { rule: Rule }) {
  const pieces = useMemo(() => wordDiff(rule.previous, rule.proposed), [rule.previous, rule.proposed]);
  const fallback = pieces[0]?.fallback;
  const comparison = (
    <section className="diff panel" aria-label="Requirement comparison">
      {(["previous", "proposed"] as const).map(side => {
        const before = side === "previous";
        const Icon = before ? History : FilePenLine;
        return <section key={side} className={side}>
          <h2><Icon />{before ? "Previous" : "Proposed"}</h2>
          {rule[side] === undefined
            ? <p className="absent">{before ? "New requirement" : "Removed from proposal"}</p>
            : <p>{pieces.map((piece, index) => {
              if (before ? piece.added : piece.removed) return null;
              if (fallback || (!piece.added && !piece.removed)) return piece.value;
              const Tag = before ? "del" : "ins";
              return <Fragment key={index}>{piece.prefix}<Tag>
                {piece.whitespace ? visibleSpaces(piece.value) : piece.highlight}
              </Tag>{piece.suffix}</Fragment>;
            })}</p>}
        </section>;
      })}
      <span className="direction"><ArrowRight /></span>
    </section>
  );
  if (!fallback) return comparison;
  return <>
    <p className="hint" role="note"><Info />
      Too many edits for word highlighting. Both versions are shown in full.
    </p>
    {comparison}
  </>;
}

type ArtifactProps = { item: LinkedArtifact } & (
  { historical: true; actions?: never; ruleId?: never; showExample?: never } |
  { historical?: false; actions: ReviewActions; ruleId: string; showExample: boolean }
);

function ArtifactRow({ item, historical, actions, ruleId, showExample }: ArtifactProps) {
  const { artifact, citations, needsReview } = item;
  const pair = !historical && needsReview ? pairKey(ruleId, artifact.id) : null;
  const test = artifact.kind === "test";
  const Icon = test ? FlaskConical : FileText;
  const [expanded, setExpanded] = useState(true);
  const reasonId = useId();
  return (
    <article className="artifact panel" aria-label={artifact.id}>
      <button className={`artifact-heading${artifact.id.length > 12 ? " long-id" : ""}`}
        aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <span className="artifact-type"><Icon /></span>
        <code>{artifact.id}</code><span className="kind">{test ? "Test case" : "Specification"}</span>
        {pair && actions && <DecisionBadge decision={actions.review.records.get(pair)?.decision ?? "Pending"} />}
        <ChevronDown className="chevron" />
      </button>
      {expanded && <div className="artifact-body">
        <p>{artifact.text}</p>
        {citations.map(citation => {
          const good = !historical && citation.nextStatus === "exact_quote";
          const Indicator = good ? CircleCheck : CircleAlert;
          return <div key={citation.index} className="evidence">
            <div className="evidence-top">
              <span><Quote />Original quote{citations.length > 1 && ` · ${citation.index + 1}`}</span>
              <span className={good ? "exact" : "mismatch"}><Indicator />{quoteLabel(citation, historical)}</span>
            </div>
            <blockquote>{citation.quote}</blockquote>
          </div>;
        })}
        {pair && actions && <>
          <div className="review-context" id={reasonId}>
            <Info aria-hidden="true" />
            <div>
              <p><strong>Why review?</strong> {reviewReason(ruleId, item)}</p>
              {showExample && pair === "R2/T2" && <p className="example-question">
                <strong>Example question</strong> Does R2 support T2’s refund expectation for tournament bookings?
              </p>}
            </div>
          </div>
          <DecisionControls actions={actions} pair={pair} reasonId={reasonId} />
        </>}
      </div>}
    </article>
  );
}

interface ReviewProps {
  rule: Rule;
  edit: Action;
  actions: ReviewActions;
  showExample: boolean;
}

export function Review({ rule, edit, actions, showExample }: ReviewProps) {
  const [kind, setKind] = useState("all");
  const filter = useRef<HTMLSelectElement>(null);
  const items = rule.links.filter(link => kind === "all" || link.artifact.kind === kind);
  return (
    <>
      <div className="rule-header row">
        <div className="title"><h1>Requirement <code>{rule.id}</code></h1><Status change={rule.change} /></div>
        <RuleActions rule={rule} edit={edit} />
      </div>
      <Diff rule={rule} />
      <section aria-label="Linked artifacts" className="linked">
        <div className="row section-title">
          <h2>Linked artifacts <span className="count">{items.length}</span></h2>
          {!!rule.links.length && <label className="type-filter">
            <ListFilter /><select ref={filter} value={kind} aria-label="Filter artifact type" onChange={e => setKind(e.target.value)}>
              <option value="all">All types</option><option value="test">Tests</option><option value="spec">Specs</option>
            </select><ChevronDown />
          </label>}
        </div>
        {items.map(item => <ArtifactRow item={item} actions={actions} ruleId={rule.id}
          showExample={showExample} key={item.artifact.id} />)}
        {!items.length && <div className="empty-links"><Link2 />
          {rule.links.length ? <>
            <p>No linked artifacts of this type.</p>
            <button className="link" onClick={() => { setKind("all"); filter.current?.focus(); }}>Show all types</button>
          </> : <>
            <p>No tests or specifications cite this requirement.</p>
            {rule.change !== "unchanged" && <p>Check for missing links before assuming the change has no impact.</p>}
          </>}
        </div>}
      </section>
    </>
  );
}

export function Issues({ comparison, select }: { comparison: Comparison; select: (id: string) => void }) {
  const pages = useMemo(() => issuePages(comparison), [comparison]);
  const [index, setIndex] = useState(0);
  const page = pages[index];
  const list = useRef<HTMLElement>(null);
  function goTo(next: number) {
    if (!pages[next]) return;
    setIndex(next);
    list.current?.scrollIntoView({ block: "start" });
  }
  return (
    <section className="issues" ref={list}>
      <h1>Existing issues</h1>
      <p>These citation problems were present in the previous trace. Edits to the proposal keep this record intact.</p>
      {!comparison.issueCount && <div className="empty-links"><CircleCheck />No previous citation issues.</div>}
      {page && pages.length > 1 && <nav className="issue-pages row" aria-label="Issue pages">
        <span role="status">{page.first}–{page.last} of {comparison.issueCount} issues</span>
        <div className="pager">
          <button className="icon" aria-label="Previous issue page" aria-disabled={index === 0}
            onClick={() => goTo(index - 1)}><ChevronLeft /></button>
          <select aria-label="Issue page" value={index} onChange={e => goTo(Number(e.target.value))}>
            {pages.map((_, i) => <option key={i} value={i}>{i + 1} of {pages.length}</option>)}
          </select>
          <button className="icon" aria-label="Next issue page" aria-disabled={index === pages.length - 1}
            onClick={() => goTo(index + 1)}><ChevronRight /></button>
        </div>
      </nav>}
      {page?.groups.map(({ id, rule, items }) => (
        <section key={id}>
          <div className="row section-title">
            <h2>Requirement <code>{id}</code></h2>
            {rule && <button className="link" onClick={() => select(id)}>View rule <ArrowRight /></button>}
          </div>
          {rule?.previous && <p className="original">{rule.previous}</p>}
          {items.map(item => <ArtifactRow key={item.artifact.id} item={item} historical />)}
        </section>
      ))}
    </section>
  );
}
