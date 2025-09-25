import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, Type } from '@google/genai';
import { Message, StepKey, Answers, ApiSpecData } from '../types';
import { SYSTEM_INSTRUCTION } from '../constants';
import ChatMessage from './ChatMessage';

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    recommendation: { type: Type.STRING },
    rationale: { type: Type.STRING },
    keyConsiderations: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    relevantGuidelines: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    documentGenerationPrompt: { type: Type.STRING },
  },
  required: [
    "recommendation",
    "rationale",
    "keyConsiderations",
    "relevantGuidelines",
    "documentGenerationPrompt",
  ],
};

const consultationQuestionnaire: Record<Exclude<StepKey, 'complete' | 'apiName' | 'dosageForm' | 'specificTests' | 'acceptanceCriteria' | 'referenceProduct' | 'referenceDosageForm'>, any> = {
  productType: {
    question: 'Welcome! I am your Specification Expert AI, SpecSam, designed to help you choose the correct API and FPP specifications based on a Pharco R&D decision tree. To start, are you seeking guidance for an Active Pharmaceutical Ingredient (API) or a Finished Pharmaceutical Product (FPP)? Please select one:',
    options: ['API', 'FPP'],
    next: () => 'apiListed',
  },
  apiListed: {
    question: 'Thank you. To proceed, is the API you are working with listed in one or more pharmacopeias (e.g., USP, Ph. Eur.)? Please select one:',
    options: ['Yes', 'No'],
    next: (answer: string | string[], allAnswers?: Answers) => {
      if (answer === 'No') {
        return 'complete';
      }
      if (allAnswers?.productType === 'API') {
        return 'pharmacopeias';
      }
      return 'fppStatus';
    },
  },
  fppStatus: {
    question: 'Understood. Now, what is the status of the corresponding Finished Pharmaceutical Product (FPP)? Please select one:',
    options: [
      'No Pharmacopeia Listing',
      'Listed in One Pharmacopeia',
      'Listed in Multiple Pharmacopeias',
    ],
    next: (answer: string | string[]) => (answer === 'No Pharmacopeia Listing' ? 'complete' : 'pharmacopeias'),
  },
  pharmacopeias: {
    question: 'Please specify the relevant pharmacopeia(s) from the list below. You can select one or more:',
    options: [
      'USP (United States Pharmacopeia)',
      'Ph. Eur. (European Pharmacopoeia)',
      'BP (British Pharmacopoeia)',
      'JP (Japanese Pharmacopoeia)',
      'Other/Not Listed',
    ],
    isMultiSelect: true,
    next: () => 'complete',
  },
};

const specGenQuestionnaire: Record<Extract<StepKey, 'apiName' | 'dosageForm' | 'specificTests' | 'acceptanceCriteria' | 'referenceProduct' | 'referenceDosageForm'>, any> = {
    apiName: {
        question: "Excellent. Let's start creating the specification document.\n\nWhat is the name of the Active Pharmaceutical Ingredient (API)?",
        isTextInput: true,
        // Next step is conditional and handled in the component logic
    },
    referenceProduct: {
        question: "Understood. To recommend tests for a non-compendial API, the specification is based on a reference product.\n\nPlease provide the name of the reference listed drug product (e.g., brand name).",
        isTextInput: true,
        next: () => 'referenceDosageForm',
    },
    referenceDosageForm: {
        question: "What is the dosage form of this reference product?",
        options: ['Oral Solid (Tablets/Capsules)', 'Parenteral (Injectable)', 'Topical (Creams/Ointments)', 'Other'],
        next: () => 'specificTests',
    },
    dosageForm: {
        question: "To tailor the specification, please select the intended dosage form for this API.",
        options: ['Oral Solid (Tablets/Capsules)', 'Parenteral (Injectable)', 'Topical (Creams/Ointments)', 'Other'],
        next: () => 'specificTests',
    },
    specificTests: {
        question: "Please select any additional specific tests required for this API based on its properties and intended use. (Select all that apply)",
        options: [
            'Particle Size Distribution', 
            'Polymorphism', 
            'Residual Solvents (ICH Q3C)', 
            'Microbial Limits / Sterility', 
            'Bacterial Endotoxins', 
            'Water Content (Karl Fischer)',
            'Bulk Density',
            'No additional specific tests'
        ],
        isMultiSelect: true,
        next: (answer: string | string[]) => {
            if (Array.isArray(answer) && answer.length > 0 && !answer.includes('No additional specific tests')) {
                return 'acceptanceCriteria';
            }
            return 'complete';
        },
    },
    acceptanceCriteria: {
        question: "Please provide the acceptance criteria for the selected tests.\n\nFor **Particle Size Distribution**, it's recommended to specify limits for d90, d50, and d10.",
        isTextInput: true,
        isTextArea: true,
        next: () => 'complete',
    }
};

const questionnaire = {
    ...consultationQuestionnaire,
    ...specGenQuestionnaire,
};


const INITIAL_STEP: StepKey = 'productType';

const ChatInterface: React.FC = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentStep, setCurrentStep] = useState<StepKey>(INITIAL_STEP);
  const [answers, setAnswers] = useState<Answers>({});
  const [stepHistory, setStepHistory] = useState<StepKey[]>([]);
  const [selectedMultiOptions, setSelectedMultiOptions] = useState<string[]>([]);
  const [textInputValue, setTextInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finalPromptAnswered, setFinalPromptAnswered] = useState(false);
  const [currentFlow, setCurrentFlow] = useState<'consultation' | 'apiSpecGeneration'>('consultation');
  const [consultationAnswers, setConsultationAnswers] = useState<Answers>({});
  const aiRef = useRef<GoogleGenAI | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const resetState = useCallback(() => {
    setMessages([
      {
        role: 'model',
        content: questionnaire[INITIAL_STEP].question,
        options: questionnaire[INITIAL_STEP].options,
      },
    ]);
    setCurrentStep(INITIAL_STEP);
    setAnswers({});
    setStepHistory([]);
    setSelectedMultiOptions([]);
    setTextInputValue('');
    setError(null);
    setIsLoading(false);
    setFinalPromptAnswered(false);
    setCurrentFlow('consultation');
    setConsultationAnswers({});
  }, []);

  useEffect(() => {
    try {
      if (!process.env.API_KEY) {
        throw new Error("API_KEY environment variable not set.");
      }
      aiRef.current = new GoogleGenAI({ apiKey: process.env.API_KEY });
      resetState();
    } catch (e: any) {
      setError(e.message || 'Failed to initialize AI model.');
    }
  }, [resetState]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);
  
  const generateFinalResponse = useCallback(async (finalAnswers: Answers) => {
    setIsLoading(true);
    setError(null);
    setMessages(prev => [...prev, { role: 'model', content: 'Analyzing your inputs to generate a recommendation...' }]);

    try {
      if (!aiRef.current) {
        throw new Error('AI Client is not initialized.');
      }
      
      const prompt = `Based on the following user selections, generate the final JSON output: ${JSON.stringify(finalAnswers)}`;
      const response = await aiRef.current.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema,
        }
      });

      const finalMessage: Message = {
        role: 'model',
        content: response.text,
        isFinal: true,
      };
      setMessages((prev) => [...prev.slice(0, -1), finalMessage]);
    } catch (e: any) {
      const errorMessage = 'An error occurred while generating the final response. Please try again.';
      setError(errorMessage);
      setMessages((prev) => [...prev.slice(0, -1), { role: 'model', content: errorMessage }]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const generateApiSpecification = useCallback((specGenAnswers: Answers) => {
    setIsLoading(true);
    const specData: ApiSpecData = {
        consultation: consultationAnswers,
        specDetails: specGenAnswers
    };
    const specMessage: Message = {
        role: 'model',
        content: 'API Specification Document',
        isApiSpecDocument: true,
        specData: specData,
    };
    setMessages(prev => [...prev, specMessage]);
    setCurrentStep('complete');
    setIsLoading(false);
}, [consultationAnswers]);

  const advanceConversation = useCallback((nextStep: StepKey, newAnswers: Answers) => {
    setStepHistory(prev => [...prev, currentStep]);
    setCurrentStep(nextStep);

    if (nextStep === 'complete') {
        if (currentFlow === 'consultation') {
            generateFinalResponse(newAnswers);
        } else {
            generateApiSpecification(newAnswers);
        }
    } else {
      const nextQuestion = questionnaire[nextStep];
      const modelMessage: Message = {
        role: 'model',
        content: nextQuestion.question,
        options: nextQuestion.options,
      };
      setMessages(prev => [...prev, modelMessage]);
    }
  }, [currentStep, currentFlow, generateFinalResponse, generateApiSpecification]);


  const handleOptionSelect = useCallback((option: string) => {
    if (isLoading || currentStep === 'complete') return;
    
    const stepConfig = questionnaire[currentStep];

    if (stepConfig.isMultiSelect) {
        if (currentStep === 'specificTests') {
            let currentSelection = [...selectedMultiOptions];
            if (option === 'No additional specific tests') {
                if (currentSelection.length === 1 && currentSelection[0] === 'No additional specific tests') {
                    setSelectedMultiOptions([]);
                } else {
                    setSelectedMultiOptions(['No additional specific tests']);
                }
            } else {
                currentSelection = currentSelection.filter(item => item !== 'No additional specific tests');
                const optionIndex = currentSelection.indexOf(option);
                if (optionIndex > -1) {
                    currentSelection.splice(optionIndex, 1);
                } else {
                    currentSelection.push(option);
                }
                setSelectedMultiOptions(currentSelection);
            }
        } else {
            const newSelection = selectedMultiOptions.includes(option)
              ? selectedMultiOptions.filter(item => item !== option)
              : [...selectedMultiOptions, option];
            setSelectedMultiOptions(newSelection);
        }
    } else {
        const userMessage: Message = { role: 'user', content: option };
        setMessages(prev => [...prev, userMessage]);
    
        const newAnswers = { ...answers, [currentStep]: option };
        setAnswers(newAnswers);
    
        const nextStep = stepConfig.next(option, newAnswers);
        advanceConversation(nextStep, newAnswers);
    }
  }, [isLoading, currentStep, answers, selectedMultiOptions, advanceConversation]);

  const handleMultiSelectSubmit = useCallback(() => {
    const userMessage: Message = { role: 'user', content: `Selected: ${selectedMultiOptions.join(', ')}` };
    setMessages(prev => [...prev, userMessage]);
    
    const newAnswers = { ...answers, [currentStep]: selectedMultiOptions };
    setAnswers(newAnswers);

    if (currentStep === 'complete') return;
    
    const stepConfig = questionnaire[currentStep];
    const nextStep = stepConfig.next(selectedMultiOptions, newAnswers);
    setSelectedMultiOptions([]);
    advanceConversation(nextStep, newAnswers);
    
  }, [answers, currentStep, selectedMultiOptions, advanceConversation]);

  const handleTextSubmit = useCallback(() => {
    if (isLoading || currentStep === 'complete' || !textInputValue.trim()) return;

    const userMessage: Message = { role: 'user', content: textInputValue };
    setMessages(prev => [...prev, userMessage]);

    const newAnswers = { ...answers, [currentStep]: textInputValue };
    setAnswers(newAnswers);

    let nextStep;
    if (currentStep === 'apiName') {
        nextStep = consultationAnswers.apiListed === 'No' ? 'referenceProduct' : 'dosageForm';
    } else {
        const stepConfig = questionnaire[currentStep];
        nextStep = stepConfig.next(textInputValue, newAnswers);
    }
    
    setTextInputValue('');
    advanceConversation(nextStep, newAnswers);

  }, [isLoading, currentStep, textInputValue, answers, advanceConversation, consultationAnswers]);
  
  const handleFinalOptionSelect = useCallback((option: string) => {
    if (finalPromptAnswered) return;
    setFinalPromptAnswered(true);

    const userMessage: Message = { role: 'user', content: option };
    
    if (option === 'Yes' && consultationAnswers.productType === 'API') {
        setCurrentFlow('apiSpecGeneration');
        setAnswers({}); 
        setStepHistory([]);
        setSelectedMultiOptions([]);
        
        const firstSpecStep: StepKey = 'apiName';
        setCurrentStep(firstSpecStep);
        
        const firstSpecQuestion = questionnaire[firstSpecStep];
        const modelMessage: Message = {
            role: 'model',
            content: firstSpecQuestion.question,
            options: firstSpecQuestion.options,
        };
        setMessages(prev => [...prev, userMessage, modelMessage]);
    } else {
        let modelResponseContent = '';
        if (option === 'Yes') {
          modelResponseContent = "Excellent! Specification document generation for FPPs is a feature currently in development and will be available soon.";
        } else {
          modelResponseContent = "Understood. If you change your mind or need further assistance, feel free to start over. Best of luck with your document preparation!";
        }
        const modelMessage: Message = { role: 'model', content: modelResponseContent };
        setMessages(prev => [...prev, userMessage, modelMessage]);
    }
  }, [finalPromptAnswered, consultationAnswers]);

  useEffect(() => {
    if (messages.find(m => m.isFinal)) {
      setConsultationAnswers(answers);
    }
  }, [messages, answers]);

  const handleBack = useCallback(() => {
    if (stepHistory.length === 0 || isLoading) return;

    const newHistory = [...stepHistory];
    const previousStep = newHistory.pop()!;
    
    setStepHistory(newHistory);
    setCurrentStep(previousStep);

    const newAnswers = { ...answers };
    delete newAnswers[previousStep];
    setAnswers(newAnswers);

    const lastUserMessageIndex = messages.map(m => m.role).lastIndexOf('user');
    if (lastUserMessageIndex !== -1) {
        setMessages(messages.slice(0, lastUserMessageIndex));
    }
    
    if (questionnaire[previousStep]?.isMultiSelect) {
        const prevSelections = answers[previousStep] || [];
        setSelectedMultiOptions(Array.isArray(prevSelections) ? prevSelections : []);
    }

  }, [stepHistory, messages, answers, isLoading]);

  const currentStepConfig = currentStep !== 'complete' ? questionnaire[currentStep] : null;
  const isMultiSelectStep = currentStepConfig?.isMultiSelect;
  const isTextInputStep = currentStepConfig?.isTextInput;
  const isTextAreaStep = currentStepConfig?.isTextArea;

  return (
    <div className="flex flex-col h-full bg-slate-50">
      <div className="flex-grow overflow-y-auto p-4 md:p-6 lg:p-8 space-y-6">
        {messages.map((msg, index) => {
          const isLast = index === messages.length - 1;
          return (
            <ChatMessage
              key={index}
              message={msg}
              onOptionSelect={handleOptionSelect}
              isLastMessage={isLast}
              currentStep={currentStep}
              selectedOptions={selectedMultiOptions}
              onFinalOptionSelect={isLast && msg.isFinal && !finalPromptAnswered ? handleFinalOptionSelect : undefined}
              onBackClick={handleBack}
              showBackButton={isLast && stepHistory.length > 0 && currentStep !== 'complete' && !msg.isApiSpecDocument}
            />
          );
        })}
        {isLoading && messages[messages.length-1]?.content.startsWith('Analyzing') && <ChatMessage isLoading={true} />}
        <div ref={messagesEndRef} />
      </div>

      <div className="bg-white border-t border-slate-200 p-4 md:p-6">
        <div className="max-w-4xl mx-auto flex justify-center items-center">
            {error && <p className="text-red-500 text-center mb-2">{error}</p>}
            {isMultiSelectStep && (
                <button
                    onClick={handleMultiSelectSubmit}
                    disabled={isLoading || selectedMultiOptions.length === 0}
                    className="bg-blue-600 text-white rounded-md px-6 py-2 font-semibold hover:bg-blue-700 disabled:bg-slate-400 disabled:cursor-not-allowed transition-colors"
                >
                    Confirm Selection
                </button>
            )}
             {isTextInputStep && (
                <div className="w-full flex items-center gap-3">
                    {isTextAreaStep ? (
                        <textarea
                            value={textInputValue}
                            onChange={(e) => setTextInputValue(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleTextSubmit();
                                }
                            }}
                            placeholder="Type your response here..."
                            rows={3}
                            className="flex-grow p-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                        />
                    ) : (
                        <input
                            type="text"
                            value={textInputValue}
                            onChange={(e) => setTextInputValue(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleTextSubmit()}
                            placeholder="Type your response here..."
                            className="w-full p-2 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                        />
                    )}
                    <button
                        onClick={handleTextSubmit}
                        disabled={isLoading || !textInputValue.trim()}
                        className="bg-blue-600 text-white rounded-md px-6 py-2 font-semibold hover:bg-blue-700 disabled:bg-slate-400 disabled:cursor-not-allowed transition-colors"
                    >
                        Submit
                    </button>
                </div>
            )}
            {currentStep === 'complete' && !isLoading && (
                 <button
                    onClick={resetState}
                    className="bg-slate-600 text-white rounded-md px-6 py-2 font-semibold hover:bg-slate-700 transition-colors"
                >
                    Start Over
                </button>
            )}
        </div>
      </div>
    </div>
  );
};

export default ChatInterface;