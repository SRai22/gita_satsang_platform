export const guidedStudy = {
  title: 'Action, steadiness, and practice',
  steps: [
    {
      passageId: 'gita:traditional:2.47',
      question: 'What distinction do you notice between doing an action and expecting a particular result?',
    },
    {
      passageId: 'gita:traditional:2.48',
      question: 'How does this verse describe meeting success and failure? What connections do you see with BG 2.47?',
    },
    {
      passageId: 'gita:traditional:6.35',
      question: 'What roles do practice and dispassion play here? How might they connect with the earlier verses?',
    },
  ],
} as const;

type StudyStep = (typeof guidedStudy.steps)[number];
export type StudyJourneyPosition = StudyStep['passageId'] | 'completed';
export type StudyJourneyStep<T> = StudyStep & { passage: T };

const positionKey = 'guided-study:action-and-practice';

export function resolveStudyJourney<T>(catalog: ReadonlyMap<string, T>): StudyJourneyStep<T>[] | undefined {
  const steps: StudyJourneyStep<T>[] = [];
  for (const step of guidedStudy.steps) {
    const passage = catalog.get(step.passageId);
    if (passage === undefined) return undefined;
    steps.push({ ...step, passage });
  }
  return steps;
}

export function readStudyJourneyPosition(storage: { getItemSync(key: string): string | null }): StudyJourneyPosition | null {
  const value = storage.getItemSync(positionKey);
  if (value === 'completed') return value;
  return guidedStudy.steps.find((step) => step.passageId === value)?.passageId ?? null;
}

export function saveStudyJourneyPosition(
  storage: { setItemSync(key: string, value: string): void },
  position: StudyJourneyPosition,
): void {
  storage.setItemSync(positionKey, position);
}
