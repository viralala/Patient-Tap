type Ref = { n: number; text: string; url?: string; urlLabel?: string };

/** The 25 references of the paper's bibliography, in the paper's order. */
export const REFERENCES: Ref[] = [
  {
    n: 1,
    text: "Apple Inc., \"Set up and view your Medical ID,\" iPhone User Guide. Accessed: Dec. 9, 2026.",
    url: "https://support.apple.com/guide/iphone/iph08022b192/ios",
  },
  {
    n: 2,
    text: "K. Y. Jung, T. Kim, J. Jung, J. Lee, J. S. Choi, K. Mira, D. K. Chang, and W. C. Cha, \"The effectiveness of near-field communication integrated with a mobile electronic medical record system: Emergency department simulation study,\" JMIR mHealth uHealth, vol. 6, no. 9, p. e11187, Sep. 2018.",
    url: "https://doi.org/10.2196/11187",
    urlLabel: "doi: 10.2196/11187",
  },
  {
    n: 3,
    text: "S. Roushdy, T. Zhu, S. Hendricks, T. Vasdev, and G. Schneider, \"Innovative application of near field communication technology in dental prostheses and dental appliances,\" J. Prosthodont., vol. 35, no. 3, pp. 414-418, Mar. 2026.",
    url: "https://doi.org/10.1111/jopr.70104",
    urlLabel: "doi: 10.1111/jopr.70104",
  },
  {
    n: 4,
    text: "C. Hildebrand, P. Pharow, R. Engelbrecht, B. Blobel, M. Savastano, and A. Hovsto, \"BioHealth: The need for security and identity management standards in eHealth,\" Stud. Health Technol. Inform., vol. 121, pp. 327-336, 2006.",
  },
  {
    n: 5,
    text: "E. Haselsteiner and K. Breitfuss, \"Security in near field communication (NFC): Strengths and weaknesses,\" in Proc. Workshop on RFID Security (RFIDSec), 2006.",
  },
  {
    n: 6,
    text: "McAfee Labs, \"The cloning of the ring: Who can unlock your door?\" 2020. Accessed: Dec. 9, 2026.",
    url: "https://www.trellix.com/blogs/research/the-cloning-of-the-ring-who-can-unlock-your-door/",
  },
  {
    n: 7,
    text: "D. A. McGrew and J. Viega, \"The security and performance of the Galois/Counter Mode (GCM) of operation,\" in Progress in Cryptology - INDOCRYPT 2004, LNCS vol. 3348. Berlin, Germany: Springer, 2004, pp. 343-355.",
    url: "https://doi.org/10.1007/978-3-540-30556-9_27",
    urlLabel: "doi: 10.1007/978-3-540-30556-9_27",
  },
  {
    n: 8,
    text: "M. Dworkin, \"Recommendation for block cipher modes of operation: Galois/Counter Mode (GCM) and GMAC,\" NIST Special Publication 800-38D, National Institute of Standards and Technology, 2007.",
    url: "https://doi.org/10.6028/NIST.SP.800-38D",
    urlLabel: "doi: 10.6028/NIST.SP.800-38D",
  },
  {
    n: 9,
    text: "D. McGrew, \"An interface and algorithms for authenticated encryption,\" RFC 5116, Internet Engineering Task Force, Jan. 2008.",
  },
  {
    n: 10,
    text: "A. Joux, \"Authentication failures in NIST version of GCM,\" public comment on the draft of NIST SP 800-38D, 2006.",
  },
  {
    n: 11,
    text: "H. Bock, A. Zauner, S. Devlin, J. Somorovsky, and P. Jovanovic, \"Nonce-disrespecting adversaries: Practical forgery attacks on GCM in TLS,\" in Proc. 10th USENIX Workshop on Offensive Technologies (WOOT), 2016.",
  },
  {
    n: 12,
    text: "NFC Forum, \"NFC Data Exchange Format (NDEF) Technical Specification,\" NFC Forum, Wakefield, MA, USA.",
  },
  {
    n: 13,
    text: "S. Josefsson, \"The Base16, Base32, and Base64 data encodings,\" RFC 4648, Internet Engineering Task Force, Oct. 2006.",
  },
  {
    n: 14,
    text: "NXP Semiconductors, \"NTAG213/215/216 - NFC Forum Type 2 Tag compliant IC with 144/504/888 bytes user memory,\" Product data sheet.",
  },
  {
    n: 15,
    text: "Android Developers, \"Android Keystore system.\" Accessed: Oct. 20, 2026.",
    url: "https://developer.android.com/privacy-and-security/keystore",
  },
  {
    n: 16,
    text: "A. Biryukov, D. Dinu, and D. Khovratovich, \"Argon2: New generation of memory-hard functions for password hashing and other applications,\" arXiv:1602.03097. Accessed: Dec. 9, 2026.",
    url: "https://arxiv.org/abs/1602.03097",
  },
  {
    n: 17,
    text: "A. Biryukov, D. Dinu, D. Khovratovich, and S. Josefsson, \"Argon2 memory-hard function for password hashing and proof-of-work applications,\" RFC 9106, Internet Engineering Task Force, Sept. 2021.",
  },
  {
    n: 18,
    text: "OWASP Foundation, \"Password Storage Cheat Sheet.\" Accessed: Oct. 20, 2026.",
    url: "https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html",
  },
  {
    n: 19,
    text: "National Institute of Standards and Technology, \"Digital identity guidelines: Authentication and authenticator management,\" NIST Special Publication 800-63B-4, Jul. 2025. Accessed: Dec. 9, 2026.",
    url: "https://pages.nist.gov/800-63-4/sp800-63b/authenticators",
  },
  {
    n: 20,
    text: "Supabase, \"Row Level Security.\" Accessed: Oct. 20, 2026.",
    url: "https://supabase.com/docs/guides/database/postgres/row-level-security",
  },
  {
    n: 21,
    text: "Government of India, \"The Digital Personal Data Protection Act, 2023,\" Act No. 22 of 2023. Accessed: Dec. 9, 2026.",
    url: "https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf",
  },
  {
    n: 22,
    text: "Google, \"Flutter documentation.\" Accessed: Oct. 20, 2026.",
    url: "https://docs.flutter.dev/",
  },
  {
    n: 23,
    text: "Google, \"ML Kit Text Recognition v2.\" Accessed: Oct. 20, 2026.",
    url: "https://developers.google.com/ml-kit/vision/text-recognition/v2",
  },
  {
    n: 24,
    text: "R. Rathod, T. Thorat, S. Utekar, H. Thakur, and V. Dhoka, \"Patient-Tap: Source code and test suite,\" GitHub repository. Accessed: Oct. 20, 2026.",
    url: "https://github.com/viralala/Patient-Tap",
  },
  {
    n: 25,
    text: "T. N. Poly, M. M. Islam, H.-C. Yang, and Y.-C. J. Li, \"Appropriateness of overridden alerts in computerized physician order entry: Systematic review,\" JMIR Med. Inform., vol. 8, no. 7, p. e15653, Jul. 2020.",
    url: "https://doi.org/10.2196/15653",
    urlLabel: "doi: 10.2196/15653",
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
