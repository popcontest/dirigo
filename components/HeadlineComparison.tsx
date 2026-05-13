import React from 'react';

interface HeadlineComparisonProps {
  sourceHeadline: string;
  displayHeadline: string;
  headlineMode?: string;
  headlineIntensity?: number;
  legalRiskScore?: number;
}

export function HeadlineComparison({
  sourceHeadline,
  displayHeadline,
  headlineMode,
  headlineIntensity,
  legalRiskScore
}: HeadlineComparisonProps) {
  const intensityStars = headlineIntensity ? '★'.repeat(headlineIntensity) + '☆'.repeat(5 - headlineIntensity) : '';

  return (
    <div className="border-2 border-black p-4 mb-4">
      <h3 className="text-lg font-bold mb-3 border-b-2 border-black pb-2">
        HEADLINE COMPARISON
      </h3>

      <div className="space-y-3">
        {/* Original Headline */}
        <div>
          <div className="text-sm font-bold text-gray-600 mb-1">SOURCE HEADLINE:</div>
          <div className="p-2 bg-gray-100 border border-gray-400 text-sm">
            {sourceHeadline}
          </div>
        </div>

        {/* Display Headline */}
        <div>
          <div className="text-sm font-bold text-gray-600 mb-1">DISPLAY HEADLINE:</div>
          <div className="p-2 bg-black text-white font-bold">
            {displayHeadline}
          </div>
        </div>

        {/* Headline Mode */}
        {headlineMode && (
          <div>
            <div className="text-sm font-bold text-gray-600 mb-1">HEADLINE MODE:</div>
            <div className="p-2 bg-blue-100 border border-blue-600 font-mono text-sm">
              {headlineMode}
            </div>
          </div>
        )}

        {/* Intensity */}
        {headlineIntensity !== undefined && headlineIntensity > 0 && (
          <div>
            <div className="text-sm font-bold text-gray-600 mb-1">INTENSITY:</div>
            <div className="text-2xl tracking-widest">
              {intensityStars}
            </div>
          </div>
        )}

        {/* Legal Risk Warning */}
        {legalRiskScore !== undefined && legalRiskScore > 60 && (
          <div className="mt-3 p-2 bg-red-100 border-2 border-red-600 text-red-800 font-bold text-sm">
            ⚠️ LEGAL RISK WARNING: {legalRiskScore.toFixed(1)}%
          </div>
        )}
      </div>
    </div>
  );
}
