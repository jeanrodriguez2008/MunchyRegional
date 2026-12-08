export interface SecurityQuestion {
  id: string;
  text: string;
}

export const SECURITY_QUESTIONS: SecurityQuestion[] = [
  { id: 'mascota', text: '¿Nombre de tu primera mascota?' },
  { id: 'ciudad', text: '¿Ciudad donde naciste?' },
  { id: 'escuela', text: '¿Nombre de tu escuela primaria?' },
  { id: 'madre', text: '¿Segundo nombre de tu madre?' },
  { id: 'comida', text: '¿Tu comida favorita de la infancia?' },
  { id: 'calle', text: '¿Nombre de la calle donde creciste?' },
];

export function securityQuestionById(id: string): SecurityQuestion | null {
  return SECURITY_QUESTIONS.find((question) => question.id === id) ?? null;
}

export const WEBMASTER_SECURITY_ANSWERS = {
  question1Id: 'mascota',
  answer1: 'munchy',
  question2Id: 'ciudad',
  answer2: 'REGIONAL',
};
