import { useId, useLayoutEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { FileJson, LoaderCircle, X } from "lucide-react";
import { revise, type ReviewState } from "../src/decisions.ts";
import { resumeReview } from "../src/reviewFile.ts";
import { applyEdit, editText, importPair, readJson, textareaValue, type Edit } from "./input.ts";
import type { Rule, Snapshots } from "../src/comparison.ts";

// WebKit taps may leave focus elsewhere. Give showModal the correct return target.
export function dialogTrigger(open: () => void) {
  return (event: MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.focus({ preventScroll: true });
    open();
  };
}

interface DialogProps {
  title: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
}

export function Dialog({ title, close, children, drawer }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-initial]")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog className={drawer ? "drawer" : "modal"} ref={ref} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); close(); }}>
      <header>
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="icon plain" aria-label="Close dialog" onClick={close}><X /></button>
      </header>
      {children}
    </dialog>
  );
}

function message(error: unknown) {
  return error instanceof Error ? error.message : "Unable to update this comparison.";
}

type EditorProps = {
  input: Snapshots;
  mode: Edit["kind"];
  hasDecisions: boolean;
  rule?: Rule;
  close: () => void;
  apply: (updated: Snapshots, id: string) => void;
  onDirty: (dirty: boolean) => void;
};

export function Editor({ input, rule, mode, close, apply, onDirty, hasDecisions }: EditorProps) {
  const adding = mode === "add";
  const removing = mode === "remove";
  const editing = adding || mode === "edit";
  const initialText = adding ? "" : rule?.proposed ?? "";
  const [id, setId] = useState(adding ? "" : rule!.id);
  const [text, setText] = useState(initialText);
  const [error, setError] = useState("");
  const [discard, setDiscard] = useState(false);
  const invalidates = !adding && hasDecisions && (!editing || text !== initialText);
  const title = { add: "Add requirement", edit: "Edit proposal", remove: "Remove requirement?", restore: "Restore original?" }[mode];

  function cancel() {
    if (discard) setDiscard(false);
    else if ((adding && id) || text !== initialText) setDiscard(true);
    else close();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (discard) return;
    try {
      const edit: Edit = mode === "add" || mode === "edit" ? { kind: mode, id, text } : { kind: mode, id };
      apply(applyEdit(input, edit), id);
    } catch (failure) {
      setError(message(failure));
    }
  }

  return (
    <Dialog title={title} close={cancel}>
      <form onSubmit={submit}>
        <div className="fields">
          {adding ? <label>Requirement ID
            <input data-initial value={id} placeholder="e.g. R4" onChange={e => {
              setId(e.target.value); onDirty(Boolean(e.target.value || text)); setError("");
            }} />
          </label> : <code>{id}</code>}
          {editing ? <label>Proposed text
            <textarea data-initial={!adding || undefined} rows={5} value={textareaValue(text)} onChange={e => {
              const { value, selectionStart } = e.currentTarget;
              const updated = value === textareaValue(initialText) ? initialText : editText(text, value, selectionStart);
              setText(updated);
              onDirty((adding && !!id) || updated !== initialText);
              setError("");
            }} />
            <span className="limit">{text.length.toLocaleString("en-US")} / 4,000</span>
          </label> : <>
            <p>{removing ? "This removes the rule from the proposal. The previous trace stays intact."
              : "The proposal will use the original requirement text."}</p>
            <blockquote>{removing ? rule?.proposed : rule?.previous}</blockquote>
          </>}
          {invalidates && <p className="warning" role="alert">
            Applying this change will clear the decisions and notes for <code>{id}</code>. Other requirements keep their reviews.
          </p>}
          {error && <p className="error" role="alert">{error}</p>}
          {discard && <p role="alert">Discard your unapplied edits?</p>}
        </div>
        {discard ? <footer>
          <button type="button" onClick={() => setDiscard(false)}>Keep editing</button>
          <button type="button" className="danger" onClick={close}>Discard edits</button>
        </footer> : <footer>
          <button type="button" onClick={cancel}>Cancel</button>
          <button type="submit" className={removing || invalidates ? "danger" : "primary"}>
            {invalidates ? "Apply and clear review" : "Apply"}
          </button>
        </footer>}
      </form>
    </Dialog>
  );
}

interface ImportProps {
  close: () => void;
  apply: (next: ReviewState, message: string, dirty: boolean) => void;
  current: ReviewState;
  protect: boolean;
}

export function ImportDialog({ close, apply, current, protect }: ImportProps) {
  const [saved, setSaved] = useState(false);
  const [candidate, setCandidate] = useState<ReviewState>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(true);
  useLayoutEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  function accept(next: ReviewState) {
    // Decisions carried over to a new trace have not yet been saved with these inputs.
    apply(next, saved ? "Review resumed" : "Comparison imported", !saved && next.records.size > 0);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    const previous = data.get("previous");
    const next = data.get("next");
    if (!(previous instanceof File)) return;
    setPending(true);
    setError("");
    try {
      let incoming: ReviewState;
      if (saved) {
        incoming = resumeReview(await readJson(previous, "Saved review"));
      } else {
        if (!(next instanceof File)) throw new Error("Choose a proposed requirements file.");
        incoming = revise(current, await importPair(previous, next), previous.name);
      }
      if (!active.current) return;
      if (protect) setCandidate(incoming);
      else accept(incoming);
    } catch (failure) {
      if (active.current) setError(message(failure));
    } finally {
      if (active.current) setPending(false);
    }
  }

  if (candidate) return (
    <Dialog key="confirm" title="Replace current review?" close={close}>
      <div className="fields">
        <p>Open <strong>{candidate.name}</strong> and replace the current inputs and edits?</p>
        <p className="warning">{saved
          ? "Only the decisions and notes in the saved file will be kept. Unsaved work will be lost."
          : `${candidate.records.size} matching review entries will carry over. ${current.records.size - candidate.records.size} decisions or notes will be cleared. Unsaved edits will be lost.`}</p>
      </div>
      <footer><button data-initial onClick={close}>Cancel</button>
        <button className="danger" onClick={() => accept(candidate)}>Replace review</button></footer>
    </Dialog>
  );

  return (
    <Dialog title="Import JSON" close={close}>
      <form onSubmit={submit} aria-busy={pending}>
        <div className="fields">
          <div className="segmented" role="group" aria-label="Import format">
            <button type="button" aria-pressed={!saved} disabled={pending}
              onClick={() => { setSaved(false); setError(""); }}>Trace and proposal</button>
            <button type="button" aria-pressed={saved} disabled={pending}
              onClick={() => { setSaved(true); setError(""); }}>Saved review</button>
          </div>
          <p>{saved ? "Resume a local SpecReplay review. All evidence will be checked again."
            : "Choose both files to compare them locally in this browser."}</p>
          <label key={saved ? "review" : "trace"}><span><FileJson />{saved ? "Review JSON" : "Previous trace"}</span>
            <small>{saved ? "SpecReplay version 1" : "Object with requirements and artifacts"}</small>
            <input data-initial name="previous" type="file" accept=".json,application/json" required
              disabled={pending} onChange={() => setError("")} />
          </label>
          {!saved && <label><span><FileJson /> Proposed requirements</span>
            <small>Array of requirements, including an empty array</small>
            <input name="next" type="file" accept=".json,application/json" required
              disabled={pending} onChange={() => setError("")} />
          </label>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
        <footer>
          <button type="button" onClick={close}>Cancel</button>
          <button type="submit" className="primary" disabled={pending}>
            {pending ? <><LoaderCircle className="spin" /> Reading files…</> : saved ? "Resume review" : "Import JSON"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
