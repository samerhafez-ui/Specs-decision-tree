export interface ApiSpecData {
  consultation: Answers;
  specDetails: Answers;
}

export interface Message {
  role: 'user' | 'model';
  content: string;
  options?: string[]; // Clickable options for the user
  isFinal?: boolean; // To identify the final JSON response message for special rendering
  isApiSpecDocument?: boolean;
  specData?: ApiSpecData;
}

export interface FinalResponse {
  recommendation: string;
  rationale: string;
  keyConsiderations: string[];
  relevantGuidelines: string[];
  documentGenerationPrompt: string;
}

export type Answers = {
  [key: string]: string | string[];
};

export type StepKey =
  | 'productType'
  | 'apiListed'
  | 'fppStatus'
  | 'pharmacopeias'
  | 'complete'
  // New steps for spec generation
  | 'apiName'
  | 'dosageForm'
  | 'referenceProduct'
  | 'referenceDosageForm'
  | 'specificTests'
  | 'acceptanceCriteria';