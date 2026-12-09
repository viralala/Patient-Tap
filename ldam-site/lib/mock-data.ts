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
