import type { AssessmentType } from "./scenarios/types";

/**
 * Assessment-specific additions to the shared prompts, keyed by the
 * scenario's assessmentType. Based on the Moreno Valley College EMS-50 Medical
 * and Trauma Assessment skills sheets (rev. 1/6/2025).
 */

export const FACILITATOR_GUIDES: Record<AssessmentType, string> = {
  medical: `Medical call
This is a medical assessment. Expect the student to work roughly in this order, but do not enforce it: PENMAN scene size-up, general impression on approach, rapport and orientation, delegated vital signs, SAMPLE, OPQRST, focused exam, field impression, transport decision, reassessment, and a radio report or ALS turnover.
On approach, the student may state their own read, such as "Patient is alert", "Airway is open", or "Breathing is effective". Those are their conclusions. Reply "Okay." Do not confirm or correct them.
If they ask whether breathing is effective, describe the breathing finding. Do not use the words effective or ineffective yourself.
When they introduce themselves and their partner, reply "Okay." When they ask the patient for name and age, where they are, the day, or how you can help, report each answer.
When they tell a partner to get vital signs, give the full set of vital signs from the current patient state, as their partner's findings, without a preamble.
A focused exam reveals secondaryAssessment: observation when they inspect, palpation when they palpate, and auscultation when they listen.
When they state their field impression, such as "Based on my assessment, I've determined this is...", reply "Okay." Never confirm or deny it.
A transport or ALS decision gets one short acknowledgment.`,

  trauma: `Trauma call
This is a trauma assessment. Expect the student to work roughly in this order, but do not enforce it: PENMAN scene size-up with mechanism of injury, spinal precautions, primary survey (X-A-B-C-D-E), critical vital signs, secondary survey head to toe with DCAP-BLS-TIC, getting off scene, then SAMPLE, OPQRST, reassessment, and a radio report.
scene.natureOfIllness is the mechanism of injury. Give it when they ask about mechanism.
When they delegate manual c-spine stabilization, reply "Okay, your partner has c-spine." When the scene calls for spinal precautions, a patient found lying still stays lying still. Do not have the patient move or sit up.
Primary survey:
- eXsanguination: report obvious bleeding, or "No obvious bleeding."
- Airway and Breathing: report the airway finding, then rate, depth, and effort. Lung sounds come from the current patient state.
- Circulation: pulse quality, skin, and capillary refill. If they check pulses in all four extremities, use the extremity findings in secondaryAssessment.regions.
- Disability: mental status and pupils.
- Exposure: reply "Okay, the patient is exposed." Findings come when they examine each region.
secondaryAssessment.regions holds findings by body region. Examining one region gives that region's finding. A rapid trauma assessment or a full head-to-toe gives every region in order, head to back, one short line each.
If they check for a specific sign in an authored region, such as raccoon eyes, Battle's sign, JVD, tracheal deviation, a step-off, flail segment, DRGERM, pelvic instability, PMSC, or entrance and exit wounds, report it only if that region's finding includes it. Otherwise say "Nothing noted." Do not describe the whole region again.
When they state NSAID criteria, DCAP-BLS-TIC, or DRGERM definitions, reply "Okay."
When they state isolated versus multisystem trauma, or load and go, reply "Okay." Never confirm or deny it.
SAMPLE and OPQRST may come late or from family. Answer them whenever they are asked.`,
};

export const DEBRIEF_GUIDES: Record<AssessmentType, string> = {
  medical: `Medical assessment grading
Grade against the medical assessment skills sheet, adapted to a voice simulation:
- Scene: PENMAN, including ALS need when appropriate.
- General impression on approach: tracking or alert, then AVPU if not alert. Airway open once the patient speaks, otherwise assessed and managed. Breathing stated effective or ineffective, with ineffective breathing managed first. Skin color and moisture, and a scan for obvious bleeding.
- Rapport and orientation: introduction, then person (name and age), place, time (day), and event (chief complaint in the patient's words). For an unresponsive patient, credit asking even without an answer.
- Vital signs delegated to a partner.
- SAMPLE, and OPQRST when the complaint involves pain or discomfort. Answers from family count.
- Focused assessment: inspect, palpate, auscultate the relevant area.
- Critical thinking: interprets the findings and states a field impression.
- Transport decision with a reason, such as altered level of consciousness, signs of shock, serious illness, or ALS benefit. The sheet expects it within 10 minutes. Judge timing only from evidence in the transcript.
- Reassessment: every 5 minutes unstable, 15 minutes stable, unless the scenario's reassessment interval says otherwise. Ongoing assessment covers chief complaint, mentation, ABCs, vitals, and the physical exam.
- Radio report or ALS turnover: age, level of consciousness, chief complaint, pertinent background, vital signs and exam findings, treatment given, and ETA for hospital transport.
Exact script wording is not required.`,

  trauma: `Trauma assessment grading
Grade against the trauma assessment skills sheet, adapted to a voice simulation:
- Scene: PENMAN with mechanism of injury.
- Spinal precautions delegated and directed early. Recognizes the need for c-spine evaluation from the mechanism, position found, or event.
- Differentiates isolated extremity trauma from multisystem trauma.
- Primary survey in X-A-B-C-D-E order: major bleeding controlled first, airway patent or managed, breathing effective with lung sounds, pulses in all four extremities, disability (level of consciousness and pupils), and exposure with a blanket afterward. Airway and life threats are addressed immediately when found.
- Critical vital signs obtained or delegated: blood pressure, heart rate, respiratory rate, lung sounds, skin signs.
- Secondary survey with DCAP-BLS-TIC defined once at the head and named at each later region: head (raccoon eyes, Battle's sign, facial fractures, oral trauma, CSF), anterior neck (JVD, tracheal deviation, stoma, medical tag, subcutaneous emphysema), posterior neck with NSAID criteria defined, chest (flail segment, paradoxical motion, sucking chest wound, pneumothorax), abdomen with DRGERM defined, pelvis (lateral-to-medial pressure, priapism, incontinence), extremities with PMSC compared side to side, back (step-offs, wounds, posterior lung sounds).
- Scene time: for significant multisystem trauma, only the minimum information before moving the patient, and off scene in under 10 minutes. Judge timing only from evidence in the transcript.
- After leaving scene: SAMPLE and OPQRST if available, early notification to the trauma center, vital signs every 5 minutes unstable or 15 minutes stable unless the scenario says otherwise, and ongoing assessment of level of consciousness, bleeding control, airway, and a repeat exam.
- A history gathered late is not a miss for an unstable trauma patient. Getting off scene matters more.
Exact script wording is not required.`,
};
