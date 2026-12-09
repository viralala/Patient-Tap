"use client";

import { useEffect, useRef } from "react";

export type LogEntry = {
  id: number;
  time: string;
  dir: "rx" | "tx" | "sys";
  text: string;
  sim: boolean;
};

const DIR_MARK = { rx: "<", tx: ">", sys: "*" } as const;
const DIR_NAME = { rx: "from board", tx: "to board", sys: "page" } as const;

export function LogPanel({ lines, onClear }: { lines: LogEntry[]; onClear: () => void }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lines]);

  return (
    <div className="rounded-[18px] border border-bone/15">
      <div className="flex items-center justify-between gap-3 border-b border-bone/15 px-5 py-3">
        <h3 className="label text-bone/60">Serial log</h3>
        <button
          type="button"
          onClick={onClear}
          className="label line-link min-h-[44px] px-2 text-bone/70 hover:text-bone"
        >
          Clear
        </button>
      </div>
      <div
        ref={box}
        tabIndex={0}
        role="log"
        aria-live="polite"
        aria-label="Serial log, newest line at the bottom"
        className="h-72 overflow-y-auto bg-canvas-raised/60 px-5 py-4 font-mono text-[13px] leading-6"
      >
        {lines.length === 0 ? (
          <p className="text-bone/40">Nothing yet. Connect the board or start the demo.</p>
        ) : (
          lines.map((l) => (
            <p key={l.id} className="break-words">
              <span className="tnum text-bone/40">{l.time}</span>{" "}
              <span
                className={l.dir === "tx" ? "text-lemon" : l.dir === "sys" ? "text-bone/40" : "text-bone/60"}
                aria-label={DIR_NAME[l.dir]}
              >
                {DIR_MARK[l.dir]}
              </span>{" "}
              {l.sim && <span className="text-lemon">[SIM] </span>}
              <span className={l.dir === "sys" ? "text-bone/50" : "text-bone"}>{l.text}</span>
            </p>
          ))
        )}
      </div>
    </div>
  );
}
