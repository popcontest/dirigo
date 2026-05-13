import React from 'react';

interface ScoreBreakdownProps {
  scores: {
    urgencyScore: number;
    impactScore: number;
    maineRelevanceScore: number;
    freshnessScore: number;
    sourceTrustScore: number;
    conflictScore: number;
    scandalScore: number;
    publicSafetyScore: number;
    weatherScore: number;
    institutionalFailureScore: number;
    taxpayerMoneyScore: number;
    weirdnessScore: number;
    clickPowerScore: number;
    legalRiskScore: number;
    duplicatePenalty: number;
    stalePenalty: number;
    repetitionPenalty: number;
    sourceDiversityPenalty: number;
    finalEditorialScore: number;
  };
  scoringReason?: string;
}

export function ScoreBreakdown({ scores, scoringReason }: ScoreBreakdownProps) {
  const scoreRows = [
    { label: 'Urgency', key: 'urgencyScore', threshold: 70 },
    { label: 'Impact', key: 'impactScore', threshold: 70 },
    { label: 'Maine Relevance', key: 'maineRelevanceScore', threshold: 80 },
    { label: 'Freshness', key: 'freshnessScore', threshold: 70 },
    { label: 'Source Trust', key: 'sourceTrustScore', threshold: 80 },
    { label: 'Conflict', key: 'conflictScore', threshold: 60 },
    { label: 'Scandal', key: 'scandalScore', threshold: 60 },
    { label: 'Public Safety', key: 'publicSafetyScore', threshold: 70 },
    { label: 'Weather', key: 'weatherScore', threshold: 60 },
    { label: 'Institutional Failure', key: 'institutionalFailureScore', threshold: 60 },
    { label: 'Taxpayer Money', key: 'taxpayerMoneyScore', threshold: 60 },
    { label: 'Weirdness', key: 'weirdnessScore', threshold: 50 },
    { label: 'Click Power', key: 'clickPowerScore', threshold: 60 },
    { label: 'Legal Risk', key: 'legalRiskScore', threshold: 30, invert: true },
    { label: 'Duplicate Penalty', key: 'duplicatePenalty', isPenalty: true },
    { label: 'Stale Penalty', key: 'stalePenalty', isPenalty: true },
    { label: 'Repetition Penalty', key: 'repetitionPenalty', isPenalty: true },
    { label: 'Source Diversity Penalty', key: 'sourceDiversityPenalty', isPenalty: true },
  ];

  return (
    <div className="border-2 border-black p-4 mb-4">
      <h3 className="text-lg font-bold mb-3 border-b-2 border-black pb-2">
        SCORE BREAKDOWN
      </h3>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-black">
            <th className="text-left py-2">Metric</th>
            <th className="text-right py-2">Score</th>
            <th className="text-left py-2">Visual</th>
          </tr>
        </thead>
        <tbody>
          {scoreRows.map((row) => {
            const value = scores[row.key as keyof typeof scores] as number;
            const isHigh = row.threshold ? value >= row.threshold : false;
            const isHighLegal = row.key === 'legalRiskScore' && value > 60;
            const barColor = row.isPenalty ? 'bg-red-500' :
                           isHighLegal ? 'bg-red-600' :
                           isHigh ? 'bg-green-600' : 'bg-gray-300';
            const barWidth = Math.min(Math.abs(value), 100);

            return (
              <tr key={row.key} className="border-b border-gray-200">
                <td className="py-1">{row.label}</td>
                <td className={`text-right py-1 font-mono ${isHighLegal ? 'text-red-600 font-bold' : ''}`}>
                  {value.toFixed(1)}
                </td>
                <td className="py-1">
                  <div className="w-full bg-gray-200 h-4">
                    <div
                      className={`${barColor} h-4`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="mt-4 pt-3 border-t-2 border-black">
        <div className="flex justify-between items-center">
          <span className="text-lg font-bold">FINAL EDITORIAL SCORE:</span>
          <span className={`text-2xl font-bold font-mono ${scores.finalEditorialScore >= 70 ? 'text-green-600' : scores.finalEditorialScore >= 50 ? 'text-yellow-600' : 'text-gray-600'}`}>
            {scores.finalEditorialScore.toFixed(1)}
          </span>
        </div>
        {scoringReason && (
          <div className="mt-2 text-sm text-gray-600 italic">
            Reason: {scoringReason}
          </div>
        )}
      </div>

      {scores.legalRiskScore > 60 && (
        <div className="mt-3 p-2 bg-red-100 border-2 border-red-600 text-red-800 font-bold">
          WARNING: HIGH LEGAL RISK ({scores.legalRiskScore.toFixed(1)}%)
        </div>
      )}
    </div>
  );
}
