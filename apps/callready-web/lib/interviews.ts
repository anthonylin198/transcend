export const INTERVIEW_SERVICES = [
  { id: "fire", label: "Fire" },
  { id: "ambulance", label: "Ambulance" },
] as const;

export const INTERVIEW_FORMATS = [
  {
    id: "oral-board",
    title: "Oral board",
    description: "They work down a list of questions.",
  },
  {
    id: "supervisor",
    title: "Supervisor conversation",
    description:
      "A back-and-forth with a supervisor, with a few EMS quiz questions mixed in.",
  },
] as const;

export type InterviewServiceId = (typeof INTERVIEW_SERVICES)[number]["id"];
export type InterviewFormatId = (typeof INTERVIEW_FORMATS)[number]["id"];
