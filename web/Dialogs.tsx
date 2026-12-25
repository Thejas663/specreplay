import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { FileJson, LoaderCircle, X } from "lucide-react";
import { applyEdit, importPair, type Edit } from "./input.ts";
import type { Rule, Snapshots } from "./workspace.ts";

interface DialogProps {
  title: string;
  close: () => void;
  children: ReactNode;
  drawer?: boolean;
}

export function Dialog({ title, close, children, drawer }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-initial]")?.focus();
    return () => dialog.close();
  }, []);
  return (
    <dialog className={drawer ? "drawer" : "modal"} ref={ref} aria-labelledby="dialog-title"
      onCancel={event => { event.preventDefault(); close(); }}>
      <header>
        <h2 id="dialog-title">{title}</h2>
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
  rule?: Rule;
  close: () => void;
  apply: (updated: Snapshots, id: string) => void;
  onDirty: (dirty: boolean) => void;
};

export function Editor({ input, rule, mode, close, apply, onDirty }: EditorProps) {
  const adding = mode === "add";
  const removing = mode === "remove";
  const editing = adding || mode === "edit";
  const initialText = adding ? "" : rule?.proposed ?? "";
  const [id, setId] = useState(adding ? "" : rule!.id);
  const [text, setText] = useState(initialText);
  const [error, setError] = useState("");
  const [discard, setDiscard] = useState(false);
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
            <textarea data-initial={!adding || undefined} rows={5} value={text} onChange={e => {
              setText(e.target.value); onDirty((adding && !!id) || e.target.value !== initialText); setError("");
            }} />
            <span className="limit">{text.length.toLocaleString("en-US")} / 4,000</span>
          </label> : <>
            <p>{removing ? "This removes the rule from the proposal. The previous trace stays intact."
              : "The proposal will use the original requirement text."}</p>
            <blockquote>{removing ? rule?.proposed : rule?.previous}</blockquote>
          </>}
          {error && <p className="error" role="alert">{error}</p>}
          {discard && <p role="alert">Discard your unapplied edits?</p>}
        </div>
        {discard ? <footer>
          <button type="button" onClick={() => setDiscard(false)}>Keep editing</button>
          <button type="button" className="danger" onClick={close}>Discard edits</button>
        </footer> : <footer>
          <button type="button" onClick={cancel}>Cancel</button>
          <button type="submit" className={removing ? "danger" : "primary"}>Apply</button>
        </footer>}
      </form>
    </Dialog>
  );
}

interface ImportProps {
  close: () => void;
  apply: (updated: Snapshots, name: string) => void;
  dirty: boolean;
}

export function ImportDialog({ close, apply, dirty }: ImportProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(true);
  useLayoutEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const previous = data.get("previous");
    const next = data.get("next");
    if (!(previous instanceof File && next instanceof File)) return;
    setPending(true);
    setError("");
    try {
      const snapshots = await importPair(previous, next);
      if (active.current) apply(snapshots, previous.name);
    } catch (failure) {
      if (active.current) { setError(message(failure)); setPending(false); }
    }
  }

  return (
    <Dialog title="Import JSON" close={close}>
      <form onSubmit={submit} aria-busy={pending}>
        <div className="fields">
          <p>Choose both files to compare them locally in this browser.</p>
          <label><span><FileJson /> Previous trace</span>
            <small>Object with requirements and artifacts</small>
            <input data-initial name="previous" type="file" accept=".json,application/json" required
              disabled={pending} onChange={() => setError("")} />
          </label>
          <label><span><FileJson /> Proposed requirements</span>
            <small>Array of requirements, including an empty array</small>
            <input name="next" type="file" accept=".json,application/json" required
              disabled={pending} onChange={() => setError("")} />
          </label>
          {dirty && <p className="warning">Importing a valid pair will replace your current edits.</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>
        <footer>
          <button type="button" onClick={close}>Cancel</button>
          <button type="submit" className="primary" disabled={pending}>
            {pending ? <><LoaderCircle className="spin" /> Reading files…</> : "Import JSON"}
          </button>
        </footer>
      </form>
    </Dialog>
  );
}
