import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft, ChevronRight, CircleAlert, Folder, GitCompareArrows, PanelLeft, RotateCcw, Upload,
} from "lucide-react";
import previous from "../examples/cricket.json";
import nextRequirements from "../examples/tournament-requirements.json";
import { reviewInput } from "../src/review.ts";
import { Dialog, Editor, ImportDialog } from "./Dialogs.tsx";
import type { Edit } from "./input.ts";
import { Requirements } from "./Requirements.tsx";
import { Issues, Review } from "./Review.tsx";
import { compare, filterRules, selectRule, type Snapshots } from "./workspace.ts";
import mark from "./mark.svg";

const example = reviewInput.parse({ previous, nextRequirements });
const exampleName = "Cricket net bookings";
type Overlay = Edit["kind"] | "import" | "reset" | "drawer" | null;

export function App() {
  const [session, setSession] = useState({ input: example, dataset: exampleName, edited: false, revision: 0 });
  const { input, dataset, edited, revision } = session;
  const [selected, setSelected] = useState<string>();
  const [query, setQuery] = useState("");
  const [changed, setChanged] = useState(false);
  const [issues, setIssues] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [draft, setDraft] = useState(false);
  const [notice, setNotice] = useState("");
  const pane = useRef<HTMLElement>(null);
  const drawerButton = useRef<HTMLButtonElement>(null);
  const comparison = useMemo(() => compare(input), [input]);
  const visible = filterRules(comparison.rules, query, changed);
  const rule = selectRule(visible, selected);
  const position = rule ? visible.indexOf(rule) : -1;

  useEffect(() => {
    if (!edited && !draft) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [edited, draft]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (overlay) return;
    function shortcut(event: KeyboardEvent) {
      if (event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      if (drawerButton.current?.offsetWidth) {
        drawerButton.current.focus();
        setOverlay("drawer");
      } else document.querySelector<HTMLInputElement>("aside input")?.focus();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [overlay]);

  useEffect(() => {
    pane.current?.scrollTo(0, 0);
  }, [rule?.id, issues, session]);

  function close() { setOverlay(null); setDraft(false); }
  function select(id?: string) {
    setSelected(id);
    setIssues(false);
    close();
  }
  function unfilter() { setQuery(""); setChanged(false); }
  function load(snapshots: Snapshots, name: string) {
    // A fresh dataset must not inherit collapsed evidence or an artifact filter.
    setSession({ input: snapshots, dataset: name, edited: false, revision: revision + 1 });
    unfilter();
    select();
    setNotice(snapshots === example ? "Example restored" : "Comparison imported");
  }
  function update(snapshots: Snapshots, id: string) {
    setSession({ ...session, input: snapshots, edited: true });
    unfilter();
    select(id);
    setNotice("Proposal updated");
  }
  const list = <Requirements query={query} search={setQuery} changed={changed} filter={setChanged}
    rules={visible} current={issues ? undefined : rule?.id} count={comparison.rules.length}
    changes={comparison.changeCount} select={select} add={() => setOverlay("add")} />;

  return (
    <>
      <header className="topbar">
        <div className="brand"><img src={mark} alt="" />SpecReplay</div>
        <button className="mobile-list" ref={drawerButton} onClick={() => setOverlay("drawer")}>
          <PanelLeft />Requirements
        </button>
        <div className="dataset"><Folder /><span title={dataset}>{dataset}</span></div>
        <div className="toolbar">
          <button className="plain reset" aria-label="Reset example" title="Reset example"
            onClick={() => edited || input !== example ? setOverlay("reset") : load(example, exampleName)}>
            <RotateCcw /><span>Reset example</span>
          </button>
          <button className="primary" onClick={() => setOverlay("import")}><Upload />Import JSON</button>
        </div>
      </header>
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
            {issues ? <Issues comparison={comparison} select={id => { unfilter(); select(id); }} />
              : rule ? <Review key={revision + ":" + rule.id} rule={rule} edit={setOverlay} />
              : <div className="empty-review"><GitCompareArrows /><h1>{query ? "No matches" : "No requirement changes"}</h1>
                <p>{query ? "Try a different ID or phrase." : "The proposal matches the previous requirements."}</p>
                <button onClick={unfilter}>Show all requirements</button></div>}
          </div>
        </main>
      </div>
      {overlay === "drawer" && <Dialog title="Requirements" drawer close={close}>{list}</Dialog>}
      {overlay === "import" && <ImportDialog dirty={edited} close={close} apply={load} />}
      {overlay === "reset" && <Dialog title="Reset example?" close={close}>
        <div className="fields"><p>Replace the current comparison and all edits with the original cricket example?</p></div>
        <footer><button data-initial onClick={close}>Cancel</button>
          <button className="primary" onClick={() => load(example, exampleName)}>Reset example</button></footer>
      </Dialog>}
      {overlay && overlay !== "drawer" && overlay !== "import" && overlay !== "reset" &&
        <Editor mode={overlay} rule={rule} input={input} close={close} apply={update} onDirty={setDraft} />}
      <div className="announcer" role="status">{notice}</div>
    </>
  );
}
