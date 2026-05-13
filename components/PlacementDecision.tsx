import React from 'react';

interface Story {
  storyId: string;
  sourceHeadline: string;
  displayHeadline: string;
  score: number;
  storyClass: string;
  headlineMode?: string;
  headlineIntensity?: number;
  labels?: string[];
}

interface ZoneInfo {
  threshold: number;
  currentStory?: Story;
  challengerStories?: Story[];
  decision?: string;
}

interface PlacementDecisionProps {
  zone: string;
  zoneInfo: ZoneInfo;
}

export function PlacementDecision({ zone, zoneInfo }: PlacementDecisionProps) {
  return (
    <div className="border-2 border-black p-4 mb-4">
      <h3 className="text-lg font-bold mb-3 border-b-2 border-black pb-2">
        {formatZoneName(zone)}
      </h3>

      {/* Threshold */}
      <div className="mb-3 p-2 bg-gray-100 border border-gray-400">
        <div className="text-sm">
          <span className="font-bold">Displacement Threshold:</span> {zoneInfo.threshold} points
        </div>
      </div>

      {/* Current Story */}
      {zoneInfo.currentStory && (
        <div className="mb-3">
          <div className="text-sm font-bold text-gray-600 mb-1">CURRENT STORY:</div>
          {renderStory(zoneInfo.currentStory, false)}
        </div>
      )}

      {/* No Current Story */}
      {!zoneInfo.currentStory && (
        <div className="mb-3 p-2 bg-yellow-100 border border-yellow-600 text-sm">
          No current story in this zone
        </div>
      )}

      {/* Challenger Stories */}
      {zoneInfo.challengerStories && zoneInfo.challengerStories.length > 0 && (
        <div className="mb-3">
          <div className="text-sm font-bold text-gray-600 mb-1">
            CHALLENGER STORIES ({zoneInfo.challengerStories.length}):
          </div>
          <div className="space-y-2">
            {zoneInfo.challengerStories.map((story) => {
              const currentScore = zoneInfo.currentStory?.score || 0;
              const improvement = story.score - currentScore;
              const meetsThreshold = improvement >= zoneInfo.threshold;

              return (
                <div
                  key={story.storyId}
                  className={`p-2 border-2 ${meetsThreshold ? 'border-green-600 bg-green-50' : 'border-gray-300 bg-gray-50'}`}
                >
                  {renderStory(story, true, currentScore, improvement, meetsThreshold, zoneInfo.threshold)}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Decision */}
      {zoneInfo.decision && (
        <div className="p-2 bg-blue-100 border border-blue-600 text-sm">
          <div className="font-bold">DECISION:</div>
          <div>{zoneInfo.decision}</div>
        </div>
      )}
    </div>
  );
}

function formatZoneName(zone: string): string {
  return zone
    .split('_')
    .map(word => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ');
}

function renderStory(
  story: Story,
  isChallenger: boolean,
  currentScore?: number,
  improvement?: number,
  meetsThreshold?: boolean,
  threshold?: number
) {
  return (
    <div>
      <div className="font-semibold text-sm">{story.displayHeadline}</div>
      <div className="text-xs text-gray-600 mt-1">
        Original: {story.sourceHeadline}
      </div>
      <div className="text-xs text-gray-600">
        Class: {story.storyClass} • Score: <span className="font-bold">{story.score.toFixed(1)}</span>
        {story.headlineMode && ` • Mode: ${story.headlineMode}`}
        {story.headlineIntensity !== undefined && ` • Intensity: ${'★'.repeat(story.headlineIntensity)}`}
      </div>
      {story.labels && story.labels.length > 0 && (
        <div className="text-xs text-gray-600">
          Labels: {story.labels.join(', ')}
        </div>
      )}
      {isChallenger && currentScore !== undefined && improvement !== undefined && threshold !== undefined && (
        <div className={`mt-2 text-sm font-bold ${meetsThreshold ? 'text-green-700' : 'text-red-700'}`}>
          Improvement: +{improvement.toFixed(1)} points (vs {currentScore.toFixed(1)}){' '}
          {meetsThreshold ? '✓ MEETS THRESHOLD' : `✗ BELOW THRESHOLD (${threshold})`}
        </div>
      )}
    </div>
  );
}
