type Ref = { n: number; text: string; url?: string; urlLabel?: string };

/** The 12 references of the paper's bibliography, in the paper's order. */
export const REFERENCES: Ref[] = [
  {
    n: 1,
    text: 'M. Dworkin, "Recommendation for block cipher modes of operation: Galois/Counter Mode (GCM) and GMAC," NIST Special Publication 800-38D, National Institute of Standards and Technology, 2007.',
    url: "https://doi.org/10.6028/NIST.SP.800-38D",
    urlLabel: "doi: 10.6028/NIST.SP.800-38D",
  },
  {
    n: 2,
    text: 'V. Dhoka, T. Thorat, S. Dhage, V. Yeole, S. Wankhede, and V. Patil, "Patient-Tap: Source code and test suite," GitHub repository. Accessed: Oct. 20, 2026.',
    url: "https://github.com/viralala/Patient-Tap",
  },
  {
    n: 3,
    text: 'Google, "Flutter documentation." Accessed: Oct. 20, 2026.',
    url: "https://docs.flutter.dev/",
  },
  {
    n: 4,
    text: 'Supabase, "Row Level Security." Accessed: Oct. 20, 2026.',
    url: "https://supabase.com/docs/guides/database/postgres/row-level-security",
  },
  {
    n: 5,
    text: 'Google, "ML Kit Text Recognition v2." Accessed: Oct. 20, 2026.',
    url: "https://developers.google.com/ml-kit/vision/text-recognition/v2",
  },
  {
    n: 6,
    text: 'NFC Forum, "NFC Data Exchange Format (NDEF) Technical Specification," NFC Forum, Wakefield, MA, USA.',
  },
  {
    n: 7,
    text: 'NXP Semiconductors, "NTAG213/215/216 - NFC Forum Type 2 Tag compliant IC with 144/504/888 bytes user memory," Product data sheet.',
  },
  {
    n: 8,
    text: 'Android Developers, "Android Keystore system." Accessed: Oct. 20, 2026.',
    url: "https://developer.android.com/privacy-and-security/keystore",
  },
  {
    n: 9,
    text: 'H. Bock, A. Zauner, S. Devlin, J. Somorovsky, and P. Jovanovic, "Nonce-disrespecting adversaries: Practical forgery attacks on GCM in TLS," in Proc. 10th USENIX Workshop on Offensive Technologies (WOOT), 2016.',
  },
  {
    n: 10,
    text: 'A. Biryukov, D. Dinu, D. Khovratovich, and S. Josefsson, "Argon2 memory-hard function for password hashing and proof-of-work applications," RFC 9106, Internet Engineering Task Force, Sept. 2021.',
  },
  {
    n: 11,
    text: 'OWASP Foundation, "Password Storage Cheat Sheet." Accessed: Oct. 20, 2026.',
    url: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html",
  },
  {
    n: 12,
    text: 'D. McGrew, "An interface and algorithms for authenticated encryption," RFC 5116, Internet Engineering Task Force, Jan. 2008.',
  },
];

export function ReferenceList() {
  return (
    <ol className="max-w-3xl space-y-4 font-mono text-[13px] leading-relaxed text-bone/75">
      {REFERENCES.map((r) => (
        <li key={r.n} id={`ref-${r.n}`} className="grid grid-cols-[2.5rem_1fr] gap-2 scroll-mt-28">
          <span className="text-bone/50">[{r.n}]</span>
          <span>
            {r.text}
            {r.url && (
              <>
                {" "}
                <a
                  href={r.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="line-link break-all text-bone"
                >
                  {r.urlLabel ?? r.url}
                </a>
              </>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}
