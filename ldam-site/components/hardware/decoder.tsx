import { BLOOD_LABELS } from "@/lib/serial";

/** Mirrors the 74138: eight outputs, one lit for the active blood code. */
export function Decoder({ code }: { code: number | null }) {
  const a = code === null ? "-" : String(code & 1);
  const b = code === null ? "-" : String((code >> 1) & 1);
  const c = code === null ? "-" : String((code >> 2) & 1);
  return (
    <div className="rounded-[18px] border border-bone/15 p-5 md:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="label text-bone/60">74138 decoder</h3>
        <p className="label tnum text-bone/60" aria-label="Select inputs C B A">
          C{c} B{b} A{a}
        </p>
      </div>
      <ol className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-8" aria-label="Decoder outputs Y0 to Y7">
        {BLOOD_LABELS.map((label, i) => {
          const on = code === i;
          return (
            <li
              key={label}
              aria-current={on ? "true" : undefined}
              className={`flex flex-col items-center gap-2 rounded-[10px] border px-1 py-3 transition-colors duration-200 ${
                on ? "border-lemon bg-lemon text-canvas" : "border-bone/15 text-bone/60"
              }`}
            >
              <span
                aria-hidden
                className={`h-3 w-3 rounded-full ${on ? "bg-canvas" : "border border-bone/30"}`}
              />
              <span className="label tnum">Y{i}</span>
              <span className="font-condensed text-xl uppercase leading-none">{label}</span>
              <span className="sr-only">{on ? "lit" : "off"}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 font-serif text-sm text-bone/60">
        Code = 4 x (has A antigen) + 2 x (has B antigen) + Rh. So O-, O+, B-, B+, A-, A+, AB-, AB+ light Y0 to Y7.
      </p>
    </div>
  );
}
