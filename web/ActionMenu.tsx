import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

interface MenuProps {
  label: string;
  trigger: ReactNode;
  className: string;
  triggerRef?: RefObject<HTMLButtonElement | null>;
  children: ReactNode;
}

export function ActionMenu({ label, trigger, className, children, triggerRef }: MenuProps) {
  const [open, setOpen] = useState(false);
  const localButton = useRef<HTMLButtonElement>(null);
  const button = triggerRef ?? localButton;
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

  function close() {
    setOpen(false);
    button.current?.focus();
  }

  return (
    <div className="more" ref={menu} onKeyDown={e => { if (e.key === "Escape") close(); }}>
      <button className={className} aria-expanded={open} aria-label={label} ref={button}
        onClick={() => setOpen(!open)}>{trigger}</button>
      {open && <div className="options" onClick={close}>{children}</div>}
    </div>
  );
}
