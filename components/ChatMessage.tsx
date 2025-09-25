import React from 'react';
import { Message, FinalResponse, StepKey, ApiSpecData } from '../types';

const isValidFinalResponse = (data: any): data is FinalResponse => {
  return (
    data &&
    typeof data.recommendation === 'string' &&
    typeof data.rationale === 'string' &&
    Array.isArray(data.keyConsiderations) &&
    Array.isArray(data.relevantGuidelines) &&
    typeof data.documentGenerationPrompt === 'string'
  );
};

const ApiSpecDocumentViewer: React.FC<{ data: ApiSpecData }> = ({ data }) => {
    const { consultation, specDetails } = data;
    const isCompendial = consultation.apiListed === 'Yes';
    const pharmacopeiasArray = Array.isArray(consultation.pharmacopeias) ? consultation.pharmacopeias : [];
    const isMultiPharmacopeia = pharmacopeiasArray.length > 1;
    const pharmacopeias = pharmacopeiasArray.join(', ');
    
    const apiName = specDetails.apiName as string || 'Unnamed API';
    const rawSpecificTests = Array.isArray(specDetails.specificTests) ? specDetails.specificTests : [];
    const specificTestsList = rawSpecificTests.filter(test => test !== 'No additional specific tests');
    const acceptanceCriteria = specDetails.acceptanceCriteria as string || 'To be established based on experimental data and stability studies.';
    const referenceProduct = specDetails.referenceProduct as string;
    const displayDosageForm = specDetails.dosageForm || specDetails.referenceDosageForm;

    const universalTests = [
      { test: "Description", method: "Visual", criteria: "As per certificate of analysis" },
      { test: "Identification", method: "IR, HPLC", criteria: "Complies with Standard" },
      { test: "Assay", method: "HPLC", criteria: "98.0% - 102.0% (as-is basis)" },
      { test: "Impurities", method: "HPLC (ICH Q3A)", criteria: "Complies with ICH Q3A" },
    ];

    const comparisonTests = [
        { test: "Assay", example: "Compare basis (e.g., as-is vs. anhydrous) and limits (e.g., 99.0-101.0% vs. 98.5-101.5%)." },
        { test: "Impurity Profile", example: "Check for differences in specified impurities, reporting thresholds, and limits for unspecified impurities." },
        { test: "Chirality (if applicable)", example: "Verify if a stereospecific test is required and compare methods (e.g., optical rotation vs. chiral HPLC)." },
        { test: "Dissolution (for FPP)", example: "Compare apparatus, media, RPM, and acceptance criteria (Q value)." },
        { test: "Water Content", example: "Note differences between specific (Karl Fischer) vs. non-specific (LOD) methods." },
    ];
  
    return (
      <div className="space-y-6 text-slate-800 text-left w-full">
        <div className="text-center">
          <h3 className="text-xl font-bold text-slate-800">API Specification Document for {apiName}</h3>
          <p className="text-sm text-slate-500">This document is a draft generated based on your inputs.</p>
        </div>
  
        <div className="border rounded-lg p-4 bg-slate-50">
          <h4 className="font-bold mb-2">General Information</h4>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <span className="font-semibold">API Name:</span>
            <span>{apiName}</span>
            <span className="font-semibold">Pharmacopeial Status:</span>
            <span>{isCompendial ? `Compendial (${pharmacopeias})` : 'Non-Compendial'}</span>
            {!isCompendial && referenceProduct && (
                <>
                    <span className="font-semibold">Reference Product:</span>
                    <span>{referenceProduct}</span>
                </>
            )}
            <span className="font-semibold">Intended Dosage Form:</span>
            <span>{displayDosageForm}</span>
          </div>
        </div>

        {isMultiPharmacopeia && (
            <div className="border rounded-lg p-4 bg-blue-50">
                <h4 className="font-bold mb-2 text-blue-800">Pharmacopeial Comparison & Recommendation</h4>
                <p className="text-sm text-slate-700 mb-3">
                    When an API is listed in multiple pharmacopeias, it is best practice to establish a single, harmonized in-house specification that complies with all of them. The recommended approach is to <strong>adopt the strictest limits and most comprehensive test requirements</strong> from all selected monographs. This ensures consistent quality and broad market compliance.
                </p>
                <p className="text-sm font-semibold text-slate-700 mb-2">Illustrative Comparison of Key Tests:</p>
                <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                    <thead className="bg-slate-100">
                        <tr>
                            <th className="border p-2 text-left font-semibold">Test Parameter</th>
                            <th className="border p-2 text-left font-semibold">Points of Comparison to Investigate</th>
                        </tr>
                    </thead>
                    <tbody>
                        {comparisonTests.map((item, index) => (
                        <tr key={index} className="border-t bg-white">
                            <td className="border p-2 font-medium">{item.test}</td>
                            <td className="border p-2">{item.example}</td>
                        </tr>
                        ))}
                    </tbody>
                    </table>
                </div>
            </div>
        )}
  
        <div>
          <h4 className="font-bold mb-2">
            {isCompendial 
                ? (isMultiPharmacopeia ? 'Baseline Compendial Tests & Acceptance Criteria' : 'Compendial Tests & Acceptance Criteria') 
                : 'Universal Tests & Acceptance Criteria'
            }
          </h4>
          <div className="overflow-x-auto">
             {isMultiPharmacopeia && (
                <div className="text-xs text-slate-600 italic mb-2 p-2 bg-slate-50 border rounded-md">
                    <strong>Note:</strong> The following tests represent a common baseline. A full side-by-side comparison of each monograph is required. See the 'Pharmacopeial Comparison' section above for guidance.
                </div>
            )}
            <table className="w-full text-sm border-collapse">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border p-2 text-left font-semibold">Test</th>
                  <th className="border p-2 text-left font-semibold">Method Reference</th>
                  <th className="border p-2 text-left font-semibold">Acceptance Criteria</th>
                </tr>
              </thead>
              <tbody>
                {universalTests.map((item, index) => (
                  <tr key={index} className="border-t">
                    <td className="border p-2">{item.test}</td>
                    <td className="border p-2">{isCompendial ? `As per ${pharmacopeias} Monograph` : item.method}</td>
                    <td className="border p-2">{isCompendial ? `As per ${pharmacopeias} Monograph` : item.criteria}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!isCompendial && (
                <div className="text-xs text-slate-600 italic mt-2 p-2 bg-slate-50 border rounded-md">
                    <strong>Basis of Specification:</strong> The recommended tests are based on an analysis of publicly available regulatory information for the reference product ({referenceProduct}), such as from the FDA and EMA, supplemented by patents and scientific literature.
                </div>
            )}
          </div>
        </div>
  
        {specificTestsList.length > 0 && (
          <div>
            <h4 className="font-bold mb-2">Specific Tests & Acceptance Criteria</h4>
            <div className="border rounded-lg p-4 bg-slate-50 text-sm">
              <p className="font-semibold">Tests Required:</p>
              <ul className="list-disc list-inside space-y-1 text-slate-600 mt-1 mb-3">
                  {specificTestsList.map((test, index) => (
                      <li key={index}>{test}</li>
                  ))}
              </ul>
              <p className="font-semibold">Acceptance Criteria:</p>
              <p className="whitespace-pre-wrap text-slate-600 mt-1">{acceptanceCriteria}</p>
            </div>
          </div>
        )}
  
        <div className="border-t pt-4 text-xs text-slate-500 italic">
          <strong>Disclaimer:</strong> This is an AI-generated document. It must be reviewed, verified, and approved by qualified personnel before use. All specifications must be justified and validated according to relevant regulatory guidelines (e.g., ICH Q6A).
        </div>
      </div>
    );
  };

const FinalResponseViewer: React.FC<{ data: FinalResponse; onFinalOptionSelect?: (option: string) => void; }> = ({ data, onFinalOptionSelect }) => {
  return (
    <div className="space-y-4 text-left">
      <div>
        <h4 className="font-bold text-slate-800">Recommendation</h4>
        <p className="whitespace-pre-wrap text-slate-600 mt-1">{data.recommendation}</p>
      </div>
      <div>
        <h4 className="font-bold text-slate-800">Rationale</h4>
        <p className="whitespace-pre-wrap text-slate-600 mt-1">{data.rationale}</p>
      </div>
      <div>
        <h4 className="font-bold text-slate-800">Key Considerations</h4>
        <ul className="list-disc list-inside space-y-1 text-slate-600 mt-1">
          {data.keyConsiderations.map((item, index) => <li key={index}>{item}</li>)}
        </ul>
      </div>
       {data.relevantGuidelines?.length > 0 && (
        <div>
            <h4 className="font-bold text-slate-800">Relevant Guidelines</h4>
            <ul className="list-disc list-inside space-y-1 text-slate-600 mt-1">
            {data.relevantGuidelines.map((item, index) => <li key={index}>{item}</li>)}
            </ul>
        </div>
      )}
      <div className="border-t border-slate-300 pt-3 mt-3">
         <p className="text-slate-600 italic">{data.documentGenerationPrompt}</p>
         {onFinalOptionSelect && (
            <div className="mt-4 flex flex-wrap gap-2">
                <button
                onClick={() => onFinalOptionSelect('Yes')}
                className="bg-blue-600 text-white rounded-md px-4 py-1.5 text-sm font-semibold hover:bg-blue-700 transition-colors"
                >
                Yes
                </button>
                <button
                onClick={() => onFinalOptionSelect('No, I will prepare it on my own')}
                className="bg-white text-slate-700 border border-slate-300 rounded-md px-4 py-1.5 text-sm font-semibold hover:bg-slate-50 transition-colors"
                >
                No, I will prepare it on my own
                </button>
            </div>
         )}
      </div>
    </div>
  );
};


interface ChatMessageProps {
  message?: Message;
  isLoading?: boolean;
  onOptionSelect?: (option: string) => void;
  isLastMessage?: boolean;
  currentStep?: StepKey;
  selectedOptions?: string[];
  onFinalOptionSelect?: (option: string) => void;
  onBackClick?: () => void;
  showBackButton?: boolean;
}

const ChatMessage: React.FC<ChatMessageProps> = ({ message, isLoading, onOptionSelect, isLastMessage, currentStep, selectedOptions = [], onFinalOptionSelect, onBackClick, showBackButton }) => {
  if (isLoading) {
    return (
      <div className="flex justify-start max-w-4xl mx-auto">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center flex-shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path></svg>
          </div>
          <div className="bg-white rounded-lg p-4 animate-pulse">
            <div className="h-4 bg-slate-200 rounded w-48"></div>
          </div>
        </div>
      </div>
    );
  }
  
  if (!message) return null;

  const isUser = message.role === 'user';
  let finalResponse: FinalResponse | null = null;
  
  if(message.isFinal) {
    try {
        const parsed = JSON.parse(message.content);
        if(isValidFinalResponse(parsed)){
            finalResponse = parsed;
        }
    } catch(e) {
        // Not a valid JSON, will render as plain text
    }
  }

  const containerClasses = isUser ? 'flex justify-end' : 'flex justify-start';
  const bubbleClasses = isUser
    ? 'bg-blue-600 text-white rounded-br-none'
    : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none';

  const isMultiSelect = currentStep === 'pharmacopeias' || currentStep === 'specificTests';
  
  const contentToRender = () => {
    if (message.isApiSpecDocument && message.specData) {
        return <ApiSpecDocumentViewer data={message.specData} />;
    }
    if (finalResponse) {
        return <FinalResponseViewer data={finalResponse} onFinalOptionSelect={onFinalOptionSelect} />;
    }
    return <p className="whitespace-pre-wrap">{message.content}</p>;
  };

  return (
    <div className={`${containerClasses} max-w-4xl mx-auto`}>
      <div className={`flex items-start space-x-3 max-w-3xl ${isUser ? 'flex-row-reverse space-x-reverse' : ''}`}>
        {!isUser && (
          <div className="w-10 h-10 bg-slate-200 rounded-full flex items-center justify-center flex-shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path></svg>
          </div>
        )}
        <div className={`rounded-lg p-4 ${bubbleClasses} shadow-sm`}>
          {contentToRender()}
          {isLastMessage && message.options && onOptionSelect && (
            <div className="mt-4 flex flex-wrap gap-2 items-center justify-between">
              <div className="flex flex-wrap gap-2">
                {message.options.map((option, index) => {
                  const isSelected = isMultiSelect && selectedOptions.includes(option);
                  return (
                      <button
                          key={index}
                          onClick={() => onOptionSelect(option)}
                          className={`
                              border rounded-lg px-4 py-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500
                              ${isMultiSelect ? 
                                  (isSelected ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-blue-700 border-blue-300 hover:bg-blue-50')
                                  : 'bg-blue-600 text-white hover:bg-blue-700'
                              }
                          `}
                      >
                          {option}
                      </button>
                  )
                })}
              </div>
              {showBackButton && onBackClick && (
                <button
                  onClick={onBackClick}
                  className="bg-transparent text-slate-600 border border-slate-300 rounded-lg px-4 py-2 text-sm font-medium hover:bg-slate-100 transition-colors"
                >
                  Back
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ChatMessage;