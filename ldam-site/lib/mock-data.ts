import type { PatientProfile } from "./models";

/**
 * Fictional sample data. Every name here is made up and every phone number is
 * a 555-style placeholder. Nothing is a real person or a real record.
 */

const hoursAgo = (n: number) => new Date(Date.now() - n * 3_600_000);

/** The record a responder "reads" off a simulated card (critical: DNR and allergies). */
export function scannedPatient(): PatientProfile {
  return {
    patientId: "PT-0007",
    name: "Ishaan Demo",
    bloodType: "O-",
    dnr: true, // critical -> drives the warning-red responder UI
    organDonor: true,
    allergies: ["Penicillin", "Latex"],
    medications: [
      { name: "Metformin", dose: "500mg", frequency: "2x daily" },
      { name: "Warfarin", dose: "5mg", frequency: "Daily" },
    ],
    emergencyContacts: [
      { name: "Neha Demo", phone: "555-0101", relation: "Spouse" },
    ],
    treatmentLog: [],
    updatedAt: hoursAgo(6),
  };
}

/** The demo owner's record (Patient mode starts with this). */
export function demoPatientOwner(): PatientProfile {
  return {
    patientId: "PT-1042",
    name: "Alex Sample",
    bloodType: "A+",
    dnr: false,
    bloodDonor: true,
    organDonor: true,
    allergies: ["Sulfa drugs", "Shellfish"],
    medications: [
      { name: "Lisinopril", dose: "10mg", frequency: "Daily" },
      { name: "Aspirin", dose: "81mg", frequency: "Daily" },
    ],
    emergencyContacts: [
      { name: "Jordan Sample", phone: "555-0103", relation: "Sibling" },
    ],
    treatmentLog: [],
    updatedAt: hoursAgo(27),
  };
}

/** A blank starter record. */
export function newPatientDraft(): PatientProfile {
  return {
    patientId: `PT-${Date.now() % 10000}`,
    name: "",
    bloodType: "Unknown",
    allergies: [],
    medications: [],
    dnr: false,
    emergencyContacts: [],
    treatmentLog: [],
  };
}

/** A third fictional record, so each demo card on the reader has its own patient. */
export function thirdPatient(): PatientProfile {
  return {
    patientId: "PT-2210",
    name: "Priya Demo",
    bloodType: "AB+",
    dnr: false,
    bloodDonor: true,
    allergies: ["Aspirin"],
    medications: [{ name: "Levothyroxine", dose: "75mcg", frequency: "Daily" }],
    emergencyContacts: [
      { name: "Rohan Demo", phone: "555-0104", relation: "Brother" },
      { name: "Meera Demo", phone: "555-0105", relation: "Mother" },
    ],
    treatmentLog: [],
    updatedAt: hoursAgo(50),
  };
}

/** Every fictional patient the reader page can show. */
export function demoPatients(): PatientProfile[] {
  return [scannedPatient(), demoPatientOwner(), thirdPatient()];
}

/**
 * Card UIDs the firmware's demo table knows (see the .ino), each linked to one
 * demo patient. A real card has another UID, so the page lets you link it.
 */
export const DEMO_CARD_LINKS: Record<string, string> = {
  DEADBEEF: "PT-0007",
  "01020304": "PT-1042",
  "0A0B0C0D": "PT-2210",
};
