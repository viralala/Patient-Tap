"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AMBULANCE_CODES, checkAccessCode } from "@/lib/access-codes";

const KEY = "ldam-hardware-access";

export function AccessGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [bad, setBad] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem(KEY);
    setCode(saved && checkAccessCode(saved));
    setReady(true);
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const ok = checkAccessCode(input);
    if (!ok) {
      setBad(true);
      return;
    }
    sessionStorage.setItem(KEY, ok);
    setCode(ok);
    setBad(false);
  };

  if (!ready) return <div className="min-h-[60vh]" />;

  if (!code) {
    return (
      <div className="grid min-h-[60vh] place-items-center">
        <form onSubmit={submit} className="w-full max-w-sm text-center">
          <label htmlFor="access-code" className="display block text-[clamp(1.8rem,5vw,2.6rem)]">
            Enter your access code
          </label>
          <input
            id="access-code"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setBad(false);
            }}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            autoFocus
            maxLength={8}
            aria-invalid={bad}
            aria-describedby={bad ? "access-error" : undefined}
            className="mt-8 w-full rounded-btn border border-bone/30 bg-canvas px-4 py-3 text-center font-mono text-2xl uppercase tracking-[0.3em] text-bone outline-none focus:border-bone"
          />
          {bad && (
            <p id="access-error" role="alert" className="mt-3 font-mono text-sm text-scarlet">
              That code is not valid.
            </p>
          )}
          <button
            type="submit"
            disabled={!input.trim()}
            className="label mt-5 min-h-[44px] w-full rounded-btn border border-bone/30 px-4 text-bone transition-colors hover:border-bone disabled:cursor-not-allowed disabled:opacity-35"
          >
            Enter
          </button>
        </form>
      </div>
    );
  }

  return (
    <>
      <div className="mb-8 flex items-center justify-between gap-4 rounded-[12px] border border-bone/15 px-4 py-3">
        <p className="label text-bone/70">
          {AMBULANCE_CODES[code]} · code {code}
        </p>
        <button
          type="button"
          onClick={() => {
            sessionStorage.removeItem(KEY);
            setCode(null);
            setInput("");
          }}
          className="label text-bone/60 hover:text-bone"
        >
          Lock
        </button>
      </div>
      {children}
    </>
  );
}
