import { useId, useRef, useState, type RefObject } from "react";
import {
  ChevronDown, CircleAlert, CircleCheck, CircleHelp, ClipboardCheck, Download, FileJson,
  FilePenLine, FileText, MessageSquarePlus, RotateCcw, UserRound,
} from "lucide-react";
import { ActionMenu } from "./ActionMenu.tsx";
import { Dialog, dialogTrigger } from "./Dialogs.tsx";
import { choices, noteLimit, pending, progress, type Decision, type ReviewState } from "../src/decisions.ts";
import { markdownReport } from "../src/report.ts";
import { exportName, saveReview } from "../src/reviewFile.ts";

interface ExportProps {
  review: ReviewState;
  notify: (message: string) => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  requested: (review: ReviewState) => void;
}

export function ExportMenu({ review, notify, requested, triggerRef }: ExportProps) {
  function download(format: "json" | "md") {
    const json = format === "json";
    try {
      const body = json ? saveReview(review) : markdownReport(review);
      const type = json ? "application/json" : "text/markdown;charset=utf-8";
      const link = document.createElement("a");
      link.download = exportName(review.name, format);
      link.href = URL.createObjectURL(new Blob([body], { type }));
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      }
      if (json) requested(review);
      else notify(`Download requested · ${link.download}`);
    } catch {
      notify("Could not start the download. Check browser permissions and retry.");
    }
  }

  return (
    <ActionMenu label="Export" trigger={<><Download />Export<ChevronDown /></>} className="primary" triggerRef={triggerRef}>
      <button onClick={() => download("md")}><FileText />Export Markdown report</button>
      <button onClick={() => download("json")}><FileJson />Save review JSON</button>
    </ActionMenu>
  );
}

export function ReviewProgress({ review }: { review: ReviewState }) {
  const { total, reviewed, pending, updates, clarification, unresolved } = progress(review);
  return (
    <section className="progress" aria-label="Overall review progress" aria-live="polite" aria-atomic="true"
      aria-description="Each pair with a decision counts as reviewed. Pending pairs and open questions are unresolved.">
      <div className="tally"><ClipboardCheck />
        {total ? <><strong>{reviewed} of {total}</strong> reviewed</> : "No affected pairs"}
        {total > 0 && <progress max={total} value={reviewed} aria-label="Reviewed pairs in this review" />}
      </div>
      {total > 0 && <div className="breakdown">
        {unresolved ? <span className="question"><CircleAlert />{unresolved} unresolved</span>
          : <span className="exact"><CircleCheck />Review complete</span>}
        {total === 1 ? <>
          {!!pending && <span className="pending-detail">1 pending decision</span>}
          {!!updates && <span className="follow-up">1 update to make</span>}
          {!!clarification && <span>1 clarification needed</span>}
        </> : <>
          <span>{pending} pending</span>
          <span className={updates ? "follow-up" : ""}>{updates} {updates === 1 ? "update" : "updates"}</span>
          <span>{clarification} {clarification === 1 ? "clarification" : "clarifications"}</span>
        </>}
      </div>}
    </section>
  );
}

const badges = {
  "Pending": { Icon: CircleAlert, style: "waiting" },
  "Still valid": { Icon: CircleCheck, style: "valid" },
  "Update needed": { Icon: FilePenLine, style: "update" },
  "Needs clarification": { Icon: CircleHelp, style: "question" },
};

export function DecisionBadge({ decision }: { decision: Decision["decision"] }) {
  const { Icon, style } = badges[decision];
  return <span className={`needs-review ${style}`}><Icon />{decision === "Pending" ? "Needs review" : decision}</span>;
}

export interface ReviewActions {
  review: ReviewState;
  decide: (key: string, value: Decision) => void;
}

export function DecisionControls({ actions, pair, reasonId }: { actions: ReviewActions; pair: string; reasonId: string }) {
  const value = actions.review.records.get(pair) ?? pending;
  const { decision, note } = value;
  const [showNote, setShowNote] = useState(!!note);
  const [confirm, setConfirm] = useState(false);
  const select = useRef<HTMLSelectElement>(null);
  const feedbackId = useId();
  const feedback = decision === "Needs clarification" ? "This decision counts as reviewed. The question remains unresolved."
    : decision === "Update needed" ? "Reviewed. The Markdown report lists this update as follow-up work." : "";
  const showClear = decision !== "Pending" || !!note;

  function clear() {
    actions.decide(pair, pending);
    setShowNote(false);
    setConfirm(false);
    requestAnimationFrame(() => select.current?.focus({ preventScroll: true }));
  }

  return (
    <section className="decision" aria-label={`Human review for ${pair}`}>
      {actions.review.stale.has(pair) && <div className="stale" role="status"><CircleAlert />
        Review inputs changed. The previous decision and note were cleared. Review this pair again.
      </div>}
      <div className="decision-row">
        <label><UserRound />Reviewer decision
          <span className="choice">
            <select ref={select} aria-label={`Reviewer decision for ${pair}`} value={decision}
              aria-describedby={feedback ? `${reasonId} ${feedbackId}` : reasonId}
              onChange={e => actions.decide(pair, { note, decision: choices[e.target.selectedIndex]! })}>
              {choices.map(choice => <option key={choice}>{choice}</option>)}
            </select>
            <ChevronDown />
          </span>
        </label>
        <div className="note-actions">
          {!showNote && <button className="link" onClick={() => setShowNote(true)}><MessageSquarePlus />Add note</button>}
          {showNote && !note && <button className="plain" onClick={() => setShowNote(false)}>Hide note</button>}
          {showClear && <button className="plain" aria-label={`Clear decision and note for ${pair}`}
            onClick={dialogTrigger(() => setConfirm(true))}><RotateCcw />Clear</button>}
        </div>
      </div>
      {feedback && <p className="decision-feedback" id={feedbackId}>{feedback}</p>}
      {showNote && <label className="review-note">
        <span>Reviewer note<small>{note.length} / {noteLimit}</small></span>
        <textarea rows={2} value={note} maxLength={noteLimit} aria-label={`Reviewer note for ${pair}`}
          autoFocus={!note} placeholder="Add context or a question…"
          onChange={e => actions.decide(pair, { decision, note: e.target.value })} />
      </label>}
      {confirm && <Dialog title="Clear review?" close={() => setConfirm(false)}>
        <div className="fields"><p>Return <code>{pair}</code> to Pending and delete its reviewer note?</p></div>
        <footer><button data-initial onClick={() => setConfirm(false)}>Cancel</button>
          <button className="danger" onClick={clear}>Clear review</button></footer>
      </Dialog>}
    </section>
  );
}
