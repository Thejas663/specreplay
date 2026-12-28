import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight, ChevronLeft, ChevronRight, CircleAlert, Folder, GitCompareArrows, PanelLeft, RotateCcw, Upload, X,
} from "lucide-react";
import previous from "../examples/cricket.json";
import nextRequirements from "../examples/tournament-requirements.json";
import type { Snapshots } from "../src/comparison.ts";
import { decide, revise, startReview, type Decision, type ReviewState } from "../src/decisions.ts";
import { reviewInput } from "../src/review.ts";
import { Dialog, dialogTrigger, Editor, ImportDialog } from "./Dialogs.tsx";
import { ExportMenu, ReviewProgress } from "./ReviewControls.tsx";
import type { Edit } from "./input.ts";
import { Requirements } from "./Requirements.tsx";
import { Issues, Review } from "./Review.tsx";
import { filterRules, selectRule } from "./workspace.ts";
import mark from "./mark.svg";

const example = reviewInput.parse({ previous, nextRequirements });
const exampleName = "Cricket net bookings";
type Overlay = Edit["kind"] | "import" | "reset" | "drawer" | null;
type FileState = { review: ReviewState; status: "clean" | "requested" };

export function App() {
  const [review, setReview] = useState(() => startReview(example, exampleName));
  const { input, comparison, name: dataset } = review;
  // Only initial load and Reset use this object. Imports and edits always have their own inputs.
  const builtIn = input === example;
  // Edits create a new immutable review. An older export can only confirm its own snapshot.
  const [file, setFile] = useState<FileState | undefined>({ review, status: "clean" });
  const fileStatus = file?.review === review ? file.status : "unsaved";
  const edited = fileStatus !== "clean";
  const [revision, setRevision] = useState(0);
  const protect = edited || review.records.size > 0;
  const [selected, setSelected] = useState<string>();
  const [query, setQuery] = useState("");
  const [changed, setChanged] = useState(false);
  const [issues, setIssues] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [draft, setDraft] = useState(false);
  const [notice, setNotice] = useState("");
  const pane = useRef<HTMLElement>(null);
  const drawerButton = useRef<HTMLButtonElement>(null);
  const exportButton = useRef<HTMLButtonElement>(null);
  const visible = filterRules(comparison.rules, query, changed);
  const rule = selectRule(visible, selected);
  const position = rule ? visible.indexOf(rule) : -1;

  useEffect(() => {
    if (!edited && !draft) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [edited, draft]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      if (event.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (event.target instanceof HTMLElement && (event.target.matches("input, textarea, select") || event.target.isContentEditable)) return;
      event.preventDefault();
      if (drawerButton.current?.offsetWidth) {
        drawerButton.current.focus();
        setOverlay("drawer");
      } else document.querySelector<HTMLInputElement>("aside input")?.focus();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  useEffect(() => {
    pane.current?.scrollTo(0, 0);
  }, [rule?.id, issues, input, revision]);

  function close() { setOverlay(null); setDraft(false); }
  function select(id?: string) {
    setSelected(id);
    setIssues(false);
    close();
  }
  function unfilter() { setQuery(""); setChanged(false); }
  function load(next: ReviewState, message: string, dirty = false) {
    setReview(next);
    setFile(dirty ? undefined : { review: next, status: "clean" });
    setRevision(n => n + 1);
    unfilter();
    select();
    setNotice(next.stale.size ? `${message} · ${next.stale.size} stale, returned to Pending` : message);
  }
  function reset() { load(startReview(example, exampleName), "Example restored"); }
  function update(snapshots: Snapshots, id: string) {
    const next = revise(review, snapshots);
    const invalidated = review.records.size > next.records.size;
    setReview(next);
    setFile(undefined);
    unfilter();
    select(id);
    if (!invalidated) {
      setNotice("Proposal updated");
      return;
    }
    // Reveal the inline warnings even if a filter or collapsed card hid the affected pair.
    setRevision(n => n + 1);
    const stillAffected = [...next.pairs.values()].some(pair => pair.requirementId === id);
    setNotice(stillAffected ? "" : "No longer affected · Decisions and notes cleared");
  }
  function record(key: string, value: Decision) {
    setReview(current => decide(current, key, value));
    setFile(undefined);
    setNotice("");
  }
  function requestSave(snapshot: ReviewState) {
    if (!edited) {
      setNotice("JSON download requested");
      return;
    }
    setFile({ review: snapshot, status: "requested" });
    setNotice("");
  }
  function finishSave(confirmed: boolean) {
    if (file?.status !== "requested" || file.review !== review) return;
    setFile(confirmed ? { review: file.review, status: "clean" } : undefined);
    setNotice(confirmed ? "Save confirmed" : "Review still has unsaved changes");
    exportButton.current?.focus();
  }
  const list = <Requirements query={query} search={setQuery} changed={changed} filter={setChanged}
    rules={visible} current={issues ? undefined : rule?.id} count={comparison.rules.length}
    changes={comparison.changeCount} select={select} add={() => setOverlay("add")} />;

  return (
    <>
      <button className="skip-link" onClick={() => pane.current?.focus()}>Skip to review</button>
      <header className="topbar">
        <div className="brand"><img src={mark} alt="" />SpecReplay</div>
        <button className="mobile-list" ref={drawerButton} onClick={dialogTrigger(() => setOverlay("drawer"))}>
          <PanelLeft />Requirements
        </button>
        <div className="dataset">
          <Folder /><span title={dataset}>{dataset}</span>
          {builtIn && <div className="example-label">
            Built-in example
            <a href="https://github.com/Thejas663/specreplay/pull/1" target="_blank" rel="noopener noreferrer"
              aria-label="View demo PR #1 on GitHub (opens in a new tab)">PR #1 <ArrowUpRight /></a>
          </div>}
        </div>
        <div className="toolbar">
          <button className="plain reset" aria-label="Reset example" title="Reset example"
            onClick={protect || !builtIn ? dialogTrigger(() => setOverlay("reset")) : reset}>
            <RotateCcw /><span>Reset example</span>
          </button>
          <button className="import" aria-label="Import JSON" title="Import JSON" onClick={dialogTrigger(() => setOverlay("import"))}>
            <Upload /><span>Import JSON</span>
          </button>
          <ExportMenu review={review} notify={setNotice} requested={requestSave} triggerRef={exportButton} />
        </div>
      </header>
      {fileStatus === "requested" && <div className="save-confirmation">
        <span id="save-message" role="status">JSON download requested. Check your downloads.</span>
        <button aria-describedby="save-message" onClick={() => finishSave(true)}>I saved the file</button>
        <button className="plain icon" aria-label="Dismiss save confirmation" onClick={() => finishSave(false)}><X /></button>
      </div>}
      <div className="workspace">
        <aside>{list}</aside>
        <main ref={pane} tabIndex={-1}>
          <div className="tabs">
            <div className="content row">
              <nav aria-label="Review views">
                <button aria-pressed={!issues} aria-description="Count of distinct affected artifacts" onClick={() => setIssues(false)}>
                  <GitCompareArrows /> Change review <span className="count" title="Distinct affected artifacts">{comparison.affectedCount}</span>
                </button>
                <button aria-pressed={issues} onClick={() => setIssues(true)}>
                  <CircleAlert /> Existing issues <span className="count">{comparison.issueCount}</span>
                </button>
              </nav>
              {!issues && rule && <div className="pager">
                <span>{position + 1} of {visible.length}</span>
                <button className="icon" aria-label="Previous requirement" disabled={position === 0}
                  onClick={() => select(visible[position - 1]?.id)}><ChevronLeft /></button>
                <button className="icon" aria-label="Next requirement" disabled={position + 1 === visible.length}
                  onClick={() => select(visible[position + 1]?.id)}><ChevronRight /></button>
              </div>}
            </div>
          </div>
          <div className="content detail">
            <ReviewProgress review={review} />
            {issues ? <Issues comparison={comparison} select={id => { unfilter(); select(id); }} />
              : rule ? <Review key={revision + ":" + rule.id} rule={rule} edit={setOverlay}
                showExample={builtIn && !review.records.size} actions={{ review, decide: record }} />
              : <div className="empty-review"><GitCompareArrows /><h1>{query ? "No matches" : "No requirement changes"}</h1>
                <p>{query ? "Try a different ID or phrase." : "The proposal matches the previous requirements."}</p>
                <button onClick={unfilter}>Show all requirements</button></div>}
          </div>
        </main>
      </div>
      {overlay === "drawer" && <Dialog title="Requirements" drawer close={close}>{list}</Dialog>}
      {overlay === "import" && <ImportDialog current={review} protect={protect} close={close} apply={load} />}
      {overlay === "reset" && <Dialog title="Reset example?" close={close}>
        <div className="fields"><p>Replace this review with the original cricket example? This clears all edits, decisions and notes.</p></div>
        <footer><button data-initial onClick={close}>Cancel</button>
          <button className="primary" onClick={reset}>Reset example</button></footer>
      </Dialog>}
      {overlay && overlay !== "drawer" && overlay !== "import" && overlay !== "reset" &&
        <Editor mode={overlay} rule={rule} input={input} close={close} apply={update} onDirty={setDraft}
          hasDecisions={[...review.records.values()].some(entry => entry.requirementId === rule?.id)} />}
      <div className="announcer" role="status">{notice}</div>
    </>
  );
}
