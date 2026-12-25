import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight, ChevronDown, CircleAlert, CircleCheck, Ellipsis, FilePenLine, FileText,
  FlaskConical, History, Info, Link2, ListFilter, Pencil, Quote, RotateCcw, Trash2,
} from "lucide-react";
import { wordDiff, visibleSpaces } from "./diff.ts";
import type { Edit } from "./input.ts";
import { Status } from "./Requirements.tsx";
import { quoteLabel, type Comparison, type LinkedArtifact, type Rule } from "./workspace.ts";

type Action = (kind: Edit["kind"]) => void;

function RuleActions({ rule, edit }: { rule: Rule; edit: Action }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    // Touch activation in WebKit need not move focus, so blur alone misses outside taps.
    function dismiss(event: Event) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);
  function choose(kind: Edit["kind"]) {
    setOpen(false);
    button.current?.focus();
    edit(kind);
  }
  if (rule.change === "removed") {
    return <button onClick={() => edit("restore")}><RotateCcw />Restore</button>;
  }
  return (
    <div className="rule-actions">
      <button onClick={() => edit("edit")}><Pencil />Edit</button>
      <div className="more" ref={menu}
        onKeyDown={e => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } }}>
        <button className="icon" aria-expanded={open} aria-label="More requirement actions" ref={button}
          onClick={() => setOpen(!open)}><Ellipsis /></button>
        {open && <div className="options">
          {rule.change === "changed" && <button onClick={() => choose("restore")}><RotateCcw />Restore original</button>}
          <button className="remove" onClick={() => choose("remove")}><Trash2 />Remove from proposal</button>
        </div>}
      </div>
    </div>
  );
}

function Diff({ rule }: { rule: Rule }) {
  const pieces = useMemo(() => wordDiff(rule.previous, rule.proposed), [rule.previous, rule.proposed]);
  return (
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
              if (!piece.added && !piece.removed) return piece.value;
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
}

function ArtifactRow({ item, historical = false }: { item: LinkedArtifact; historical?: boolean }) {
  const { artifact, citations, needsReview } = item;
  const test = artifact.kind === "test";
  const Icon = test ? FlaskConical : FileText;
  const [expanded, setExpanded] = useState(true);
  return (
    <article className="artifact panel" aria-label={artifact.id}>
      <button className={`artifact-heading${artifact.id.length > 12 ? " long-id" : ""}`}
        aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <span className="artifact-type"><Icon /></span>
        <code>{artifact.id}</code><span className="kind">{test ? "Test case" : "Specification"}</span>
        {!historical && needsReview && <span className="needs-review"><CircleAlert />Needs review</span>}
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
      </div>}
    </article>
  );
}

export function Review({ rule, edit }: { rule: Rule; edit: Action }) {
  const [kind, setKind] = useState("all");
  const items = rule.links.filter(link => kind === "all" || link.artifact.kind === kind);
  const affected = rule.links.filter(link => link.needsReview);
  const survives = affected.some(link => link.citations.some(c =>
    c.previousStatus === "exact_quote" && c.nextStatus === "exact_quote"));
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
            <ListFilter /><select value={kind} aria-label="Filter artifact type" onChange={e => setKind(e.target.value)}>
              <option value="all">All types</option><option value="test">Tests</option><option value="spec">Specs</option>
            </select><ChevronDown />
          </label>}
        </div>
        {items.map(item => <ArtifactRow item={item} key={item.artifact.id} />)}
        {!items.length && <div className="empty-links"><Link2 />
          {rule.links.length ? "No linked artifacts of this type." : "No tests or specifications cite this requirement."}
        </div>}
        {!!items.length && !!affected.length && <p className="hint"><Info />{survives
          ? "A matching quote only confirms the text. Check whether the change affects the expected behavior."
          : "Review linked artifacts against the proposal before deciding whether to update them."}</p>}
      </section>
    </>
  );
}

export function Issues({ comparison, select }: { comparison: Comparison; select: (id: string) => void }) {
  return (
    <section className="issues">
      <h1>Existing issues</h1>
      <p>These citation problems were present in the previous trace. Edits to the proposal keep this record intact.</p>
      {!comparison.issueCount && <div className="empty-links"><CircleCheck />No previous citation issues.</div>}
      {[...comparison.issues].map(([id, items]) => {
        const rule = comparison.rules.find(r => r.id === id);
        return <section key={id}>
          <div className="row section-title">
            <h2>Requirement <code>{id}</code></h2>
            {rule && <button className="link" onClick={() => select(id)}>View rule <ArrowRight /></button>}
          </div>
          {rule?.previous && <p className="original">{rule.previous}</p>}
          {[...items.values()].map(item => <ArtifactRow key={item.artifact.id} item={item} historical />)}
        </section>;
      })}
    </section>
  );
}
