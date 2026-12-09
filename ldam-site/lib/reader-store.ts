"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { LogEntry } from "@/lib/models";

/** One prepared (never sent) message to an emergency contact. */
export interface ContactAlert {
  id: number;
  time: string;
  uid: string;
  patientId: string;
  patientName: string;
  contactName: string;
  relation: string;
  phone: string;
  message: string;
  simulated: boolean;
}

interface ReaderState {
  /** Cards the user linked on this page: UID -> patientId. Saved in this browser only. */
  links: Record<string, string>;
  link: (uid: string, patientId: string) => void;
  unlink: (uid: string) => void;

  /** Treatment-log entries added in this session, by UID. */
  logs: Record<string, LogEntry[]>;
  setLog: (uid: string, entries: LogEntry[]) => void;

  alerts: ContactAlert[];
  addAlerts: (a: ContactAlert[]) => void;
  clearAlerts: () => void;
}

export const useReaderStore = create<ReaderState>()(
  persist(
    (set) => ({
      links: {},
      link: (uid, patientId) => set((s) => ({ links: { ...s.links, [uid]: patientId } })),
      unlink: (uid) =>
        set((s) => {
          const next = { ...s.links };
          delete next[uid];
          return { links: next };
        }),

      logs: {},
      setLog: (uid, entries) => set((s) => ({ logs: { ...s.logs, [uid]: entries } })),

      alerts: [],
      addAlerts: (a) => set((s) => ({ alerts: [...a, ...s.alerts].slice(0, 30) })),
      clearAlerts: () => set({ alerts: [] }),
    }),
    {
      name: "patient-tap-ldam-reader",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ links: s.links }),
      skipHydration: true,
    },
  ),
);
