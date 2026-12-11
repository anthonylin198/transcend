export type AssessmentType = "medical" | "trauma";
export type ProviderLevel = "BLS" | "ALS";
export type Difficulty = "beginner" | "intermediate" | "advanced";
export type ActionPriority = "critical" | "expected";
export type ReviewStatus = "pending" | "reviewed" | "draft";

export type BloodPressure = {
  systolic: number | null;
  diastolic: number | null;
};

export type PatientVitals = {
  bloodPressure: BloodPressure | null;
  pulse: number | null;
  respiratoryRate: number | null;
  spo2: number | null;
  oxygenDelivery: string | null;
  skin: string | null;
  pupils: string | null;
  lungSounds: string | null;
  bloodGlucose?: number | null;
  notes?: string | null;
};

export type ExpectedIntervention = {
  id: string;
  description: string;
  aliases: string[];
  sourceParameters?: Record<string, string | number | boolean>;
  medicationChecks?: string[];
  priority: ActionPriority;
};

export type StateTransition = {
  from: string;
  to: string;
  requiredActions: string[];
  trigger: string;
  authoredAssumption: boolean;
  note?: string;
};

export type ChecklistItem = {
  category: string;
  label: string;
  critical: boolean;
};

export type Scenario = {
  schemaVersion: 1;
  version: number;
  id: string;
  title: string;
  categories: string[];
  assessmentType: AssessmentType;
  providerLevel: ProviderLevel;
  difficulty: Difficulty;
  dispatch: {
    chiefComplaint: string;
    location: string;
    message: string;
  };
  patient: {
    name: string | null;
    age: number;
    sex: string;
    location: string;
  };
  scene: {
    safe: boolean | null;
    environmentalHazards: string[] | null;
    patientCount: number | null;
    natureOfIllness: string | null;
    additionalResourcesExpected: string[];
    extricationRequired: boolean | null;
    spinalPrecautionsIndicated: boolean | null;
  };
  generalImpression: {
    appearance: string | null;
    tracksProvider: boolean | null;
    mentalStatus: string | null;
  };
  orientation: {
    person: string | null;
    place: string | null;
    time: string | null;
    event: string | null;
    orientationScore: number | null;
    gcs: number | null;
  };
  primaryAssessment: {
    chiefComplaint: string | null;
    airway: string | null;
    breathing: {
      rate: number | null;
      effort: string | null;
      quality: string | null;
      depth: string | null;
    };
    circulation: {
      capillaryRefill: string | null;
      obviousBleeding: boolean | null;
      pulseQuality: string | null;
      skin: string | null;
    };
    patientPriority: string | null;
  };
  history: {
    informant?: string | null;
    opqrst: {
      onset: string | null;
      provocation: string | null;
      quality: string | null;
      radiation: string | null;
      severity: number | null;
      time: string | null;
    };
    sample: {
      signsAndSymptoms: string[] | null;
      allergies: string | null;
      medications: string[] | null;
      pastMedicalHistory: string | null;
      lastOralIntake: string | null;
      eventsLeadingUp: string | null;
    };
    additional?: Record<string, string>;
  };
  secondaryAssessment: {
    observation: string | null;
    palpation: string | null;
    auscultation: string | null;
    regions?: Record<string, string>;
  };
  patientStates: Record<string, PatientVitals>;
  initialStateId: string;
  expectedInterventions: ExpectedIntervention[];
  stateTransitions: StateTransition[];
  reassessment: {
    intervalMinutes: number | null;
    patientClassification: string | null;
  };
  radioReport: {
    requiredElements: string[];
  };
  evaluation: {
    rubricVersion: number;
    expectedFieldImpression: string;
    criticalActionIds: string[];
    checklist: ChecklistItem[];
  };
  source: {
    type: string;
    protocolSpecific: boolean;
    clinicalReviewStatus: ReviewStatus;
    notes?: string;
  };
};

export type PublicDispatch = {
  chiefComplaint: string;
  location: string;
  demographic: string;
  message: string;
};

export function publicDispatch(scenario: Scenario): PublicDispatch {
  return {
    chiefComplaint: scenario.dispatch.chiefComplaint,
    location: scenario.dispatch.location,
    demographic: `${scenario.patient.age}-year-old ${scenario.patient.sex}`,
    message: scenario.dispatch.message,
  };
}
