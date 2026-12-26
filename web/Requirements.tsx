import { Circle, CircleMinus, CirclePlus, Diamond, LockKeyhole, Plus, Search, X } from "lucide-react";
import { dialogTrigger } from "./Dialogs.tsx";
import type { Change, Rule } from "../src/comparison.ts";

const changeIcons = { changed: Diamond, added: CirclePlus, removed: CircleMinus, unchanged: Circle };

export function Status({ change }: { change: Change }) {
  const Icon = changeIcons[change];
  return <span className={`status ${change}`}><Icon />{change[0]!.toUpperCase() + change.slice(1)}</span>;
}

type RequirementsProps = {
  query: string;
  search: (q: string) => void;
  changed: boolean;
  filter: (changed: boolean) => void;
  rules: Rule[];
  current?: string;
  count: number;
  changes: number;
  select: (id: string) => void;
  add: () => void;
};

export function Requirements({ query, search, changed, filter, rules, current, count, changes, select, add }: RequirementsProps) {
  return (
    <div className="requirements">
      <div className="list-controls">
        <div className="row">
          <h2>Requirements</h2>
          <button className="icon" onClick={dialogTrigger(add)} title="Add requirement" aria-label="Add requirement"><Plus /></button>
        </div>
        <div className="search">
          <Search />
          <input data-initial aria-label="Search requirements" aria-keyshortcuts="/" placeholder="Search requirements"
            value={query} onChange={event => search(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Escape" && query) { event.preventDefault(); search(""); }
              if (event.key === "ArrowDown" || event.key === "Enter") {
                event.preventDefault();
                const first = event.currentTarget.closest(".requirements")?.querySelector<HTMLButtonElement>(".rule");
                if (event.key === "Enter") first?.click();
                else first?.focus();
              }
            }} />
          {query ? <button className="plain icon" aria-label="Clear search" onClick={() => search("")}><X /></button>
            : <kbd>/</kbd>}
        </div>
        <div className="segmented" role="group" aria-label="Filter requirements">
          <button aria-pressed={!changed} onClick={() => filter(false)}>All <span>{count}</span></button>
          <button aria-pressed={changed} onClick={() => filter(true)}>Changed <span>{changes}</span></button>
        </div>
      </div>
      <nav className="rule-list" aria-label="Requirements">
        {rules.map(rule => <button key={rule.id} className="rule" aria-current={rule.id === current ? "true" : undefined}
          onClick={() => select(rule.id)}
          onKeyDown={event => {
            if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
            event.preventDefault();
            const target = event.key === "ArrowDown" ? event.currentTarget.nextElementSibling : event.currentTarget.previousElementSibling;
            if (target instanceof HTMLButtonElement) target.focus();
          }}>
          <span className="row"><code>{rule.id}</code><Status change={rule.change} /></span>
          <span className="preview">{rule.previous ?? rule.proposed}</span>
        </button>)}
        {!rules.length && <div className="no-results">{query ? "No matching requirements" : "No changes to review"}
          <button className="link" onClick={() => { search(""); filter(false); }}>Show all requirements</button>
        </div>}
      </nav>
      <div className="local"><LockKeyhole />Data stays in your browser</div>
    </div>
  );
}
