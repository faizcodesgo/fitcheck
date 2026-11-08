"use client";

import { useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "@/client/api";
import { Button } from "@/components/ui/button";

interface Props {
  scope: "data" | "account";
  trigger: string;
  title: string;
  body: string;
  onDone: () => void;
}

/** Destructive action behind a dialog that needs the word "delete" typed out. */
export function DeleteDialog({ scope, trigger, title, body, onDone }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ok = text.trim().toLowerCase() === "delete";
  const id = `del-${scope}`;

  const open = () => {
    setText("");
    setErr(null);
    ref.current?.showModal();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ok || pending) return;
    setPending(true);
    try {
      await api("/api/me/data", { method: "DELETE", json: { scope, confirm: "delete" } });
      ref.current?.close();
      onDone();
    } catch (error) {
      setErr(errorMessage(error));
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <Button variant="pen" onClick={open}>
        {trigger}
      </Button>
      <dialog ref={ref} className="dialog card" aria-labelledby={`${id}-h`}>
        <form onSubmit={submit} noValidate>
          <h2 className="h3" id={`${id}-h`}>
            {title}
          </h2>
          <p className="muted">{body}</p>
          <div className="field">
            <label htmlFor={`${id}-confirm`}>
              Type <code>delete</code> to confirm
            </label>
            <input id={`${id}-confirm`} value={text} autoComplete="off" spellCheck={false} onChange={(e) => setText(e.target.value)} aria-describedby={`${id}-err`} />
          </div>
          <p className="err" id={`${id}-err`} role="alert">
            {err}
          </p>
          <div className="row-gap end">
            <Button variant="ghost" disabled={pending} onClick={() => ref.current?.close()}>
              Cancel
            </Button>
            <Button type="submit" variant="pen" pending={pending} disabled={!ok}>
              {trigger}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
