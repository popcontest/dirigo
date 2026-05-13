'use client';

import React, { useEffect, useState } from 'react';
import { ScoreBreakdown } from './ScoreBreakdown';
import { HeadlineComparison } from './HeadlineComparison';
import { ClusterView } from './ClusterView';
import { PlacementDecision } from './PlacementDecision';

interface ScoredStory {
  id: string;
  sourceHeadline: string;
  url: string;
  source: string;
  publishedAt: string;
  storyClass: string;
  editorialAngles: string[];
  labels: string[];
  confidence: number;
  likelySections: string[];
  bestFitZones: string[];
  classificationReason: string;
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
  scoringReason: string;
}

interface PlacedStory {
  storyId: string;
  sourceHeadline: string;
  displayHeadline: string;
  url: string;
  source: string;
  publishedAt: string;
  score: number;
  storyClass: string;
  headlineMode?: string;
  headlineIntensity?: number;
  labels?: string[];
}

interface CurrentEdition {
  editionTime: string;
  dateLabel: string;
  updateLabel: string;
  nextUpdateLabel: string;
  aboveLogo: PlacedStory | null;
  topStrip: PlacedStory | null;
  splash: PlacedStory | null;
  secondarySplash: PlacedStory[];
  columns: {
    left: Array<{ title: string; stories: PlacedStory[] }>;
    center: Array<{ title: string; stories: PlacedStory[] }>;
    right: Array<{ title: string; stories: PlacedStory[] }>;
  };
  editorialSummary: string;
}

interface ManualOverride {
  pinnedSplash?: string | null;
  pinnedAboveLogo?: string | null;
  pinnedTopStrip?: string | null;
  pinnedColumnStories?: string[];
  blockedUrls?: string[];
  blockedSources?: string[];
  headlineOverrides?: Record<string, string>;
}

export function AdminPreview() {
  const [scoredStories, setScoredStories] = useState<ScoredStory[]>([]);
  const [currentEdition, setCurrentEdition] = useState<CurrentEdition | null>(null);
  const [manualOverrides, setManualOverrides] = useState<ManualOverride | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStory, setSelectedStory] = useState<ScoredStory | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      setError(null);

      // Load scored stories
      const scoredRes = await fetch('/api/admin/scored-stories');
      if (!scoredRes.ok) throw new Error('Failed to load scored stories');
      const scoredData = await scoredRes.json();
      setScoredStories(scoredData);

      // Load current edition
      const currentRes = await fetch('/api/admin/current-edition');
      if (!currentRes.ok) throw new Error('Failed to load current edition');
      const currentData = await currentRes.json();
      setCurrentEdition(currentData);

      // Load manual overrides
      const overrideRes = await fetch('/api/admin/manual-overrides');
      if (!overrideRes.ok) throw new Error('Failed to load manual overrides');
      const overrideData = await overrideRes.json();
      setManualOverrides(overrideData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-xl">Loading admin dashboard...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-100 border-2 border-red-600">
        <div className="text-xl font-bold text-red-800">Error loading data:</div>
        <div className="text-red-700">{error}</div>
      </div>
    );
  }

  return (
    <div>
      {/* Edition Info */}
      {currentEdition && (
        <div className="mb-6 p-4 bg-gray-100 border-2 border-black">
          <h2 className="text-2xl font-bold mb-2">EDITION: {currentEdition.dateLabel}</h2>
          <div className="text-sm space-y-1">
            <div>Update: {currentEdition.updateLabel}</div>
            <div>{currentEdition.nextUpdateLabel}</div>
            <div className="mt-2 font-semibold">Summary: {currentEdition.editorialSummary}</div>
          </div>
        </div>
      )}

      {/* Manual Overrides */}
      {manualOverrides && (manualOverrides.pinnedSplash || manualOverrides.pinnedAboveLogo || manualOverrides.blockedUrls?.length) && (
        <div className="mb-6 p-4 bg-yellow-100 border-2 border-yellow-600">
          <h3 className="text-xl font-bold mb-2">MANUAL OVERRIDES ACTIVE</h3>
          <div className="text-sm space-y-1">
            {manualOverrides.pinnedSplash && <div>Pinned Splash: {manualOverrides.pinnedSplash}</div>}
            {manualOverrides.pinnedAboveLogo && <div>Pinned Above Logo: {manualOverrides.pinnedAboveLogo}</div>}
            {manualOverrides.pinnedTopStrip && <div>Pinned Top Strip: {manualOverrides.pinnedTopStrip}</div>}
            {manualOverrides.blockedUrls && manualOverrides.blockedUrls.length > 0 && (
              <div>Blocked URLs: {manualOverrides.blockedUrls.length}</div>
            )}
            {manualOverrides.blockedSources && manualOverrides.blockedSources.length > 0 && (
              <div>Blocked Sources: {manualOverrides.blockedSources.join(', ')}</div>
            )}
            {Object.keys(manualOverrides.headlineOverrides || {}).length > 0 && (
              <div>Headline Overrides: {Object.keys(manualOverrides.headlineOverrides || {}).length}</div>
            )}
          </div>
        </div>
      )}

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column - Story List */}
        <div>
          <h2 className="text-2xl font-bold mb-4 border-b-2 border-black pb-2">
            FETCHED CANDIDATES ({scoredStories.length})
          </h2>
          <div className="space-y-2 max-h-screen overflow-y-auto">
            {scoredStories.map((story) => (
              <div
                key={story.id}
                className={`p-3 border-2 cursor-pointer transition-colors ${
                  selectedStory?.id === story.id
                    ? 'border-blue-600 bg-blue-50'
                    : story.scores.legalRiskScore > 60
                    ? 'border-red-600 bg-red-50'
                    : 'border-black bg-white'
                }`}
                onClick={() => setSelectedStory(story)}
              >
                <div className="font-bold text-sm">{story.sourceHeadline}</div>
                <div className="text-xs text-gray-600 mt-1">
                  {story.source} • Score: {story.scores.finalEditorialScore.toFixed(1)} • Class: {story.storyClass}
                </div>
                {story.scores.legalRiskScore > 60 && (
                  <div className="text-xs text-red-600 font-bold mt-1">
                    LEGAL RISK: {story.scores.legalRiskScore.toFixed(1)}%
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Right Column - Story Details */}
        <div>
          {selectedStory ? (
            <>
              <h2 className="text-2xl font-bold mb-4 border-b-2 border-black pb-2">
                STORY DETAILS
              </h2>

              {/* Score Breakdown */}
              <ScoreBreakdown scores={selectedStory.scores} scoringReason={selectedStory.scoringReason} />

              {/* Headline Comparison */}
              {currentEdition && (() => {
                const placedStory = findPlacedStory(currentEdition, selectedStory.id);
                return placedStory ? (
                  <HeadlineComparison
                    sourceHeadline={placedStory.sourceHeadline}
                    displayHeadline={placedStory.displayHeadline}
                    headlineMode={placedStory.headlineMode}
                    headlineIntensity={placedStory.headlineIntensity}
                    legalRiskScore={selectedStory.scores.legalRiskScore}
                  />
                ) : (
                  <div className="border-2 border-black p-4 mb-4">
                    <h3 className="text-lg font-bold mb-2">HEADLINE COMPARISON</h3>
                    <p className="text-gray-600">This story is not currently placed in the edition.</p>
                  </div>
                );
              })()}

              {/* Classification Info */}
              <div className="border-2 border-black p-4 mb-4">
                <h3 className="text-lg font-bold mb-3 border-b-2 border-black pb-2">CLASSIFICATION</h3>
                <div className="space-y-2 text-sm">
                  <div><span className="font-bold">Story Class:</span> {selectedStory.storyClass}</div>
                  <div><span className="font-bold">Confidence:</span> {selectedStory.confidence}%</div>
                  <div><span className="font-bold">Editorial Angles:</span> {selectedStory.editorialAngles.join(', ')}</div>
                  <div><span className="font-bold">Labels:</span> {selectedStory.labels.join(', ') || 'None'}</div>
                  <div><span className="font-bold">Likely Sections:</span> {selectedStory.likelySections.join(', ')}</div>
                  <div><span className="font-bold">Best Fit Zones:</span> {selectedStory.bestFitZones.join(', ')}</div>
                  <div className="text-gray-600 italic mt-2">{selectedStory.classificationReason}</div>
                </div>
              </div>

              {/* Placement Info */}
              {currentEdition && (() => {
                const placement = findPlacement(currentEdition, selectedStory.id);
                return placement ? (
                  <div className="border-2 border-black p-4 mb-4">
                    <h3 className="text-lg font-bold mb-3 border-b-2 border-black pb-2">PLACEMENT</h3>
                    <div className="text-sm">
                      <div><span className="font-bold">Zone:</span> {placement.zone}</div>
                      <div><span className="font-bold">Section:</span> {placement.section}</div>
                      {placement.position && <div><span className="font-bold">Position:</span> {placement.position}</div>}
                    </div>
                  </div>
                ) : (
                  <div className="border-2 border-black p-4 mb-4">
                    <h3 className="text-lg font-bold mb-3 border-b-2 border-black pb-2">PLACEMENT</h3>
                    <p className="text-gray-600">This story is not currently placed in the edition.</p>
                  </div>
                );
              })()}
            </>
          ) : (
            <div className="text-center text-gray-500 py-12">
              Select a story from the left to view details
            </div>
          )}
        </div>
      </div>

      {/* Placement Decisions Section */}
      {currentEdition && (
        <div className="mt-8">
          <h2 className="text-2xl font-bold mb-4 border-b-2 border-black pb-2">
            PLACEMENT DECISIONS
          </h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Above Logo */}
            <PlacementDecision
              zone="ZONE_ABOVE_LOGO"
              zoneInfo={{
                threshold: 25,
                currentStory: currentEdition.aboveLogo || undefined,
                decision: currentEdition.aboveLogo
                  ? 'Story meets above-logo absolute gate criteria'
                  : 'No story clears above-logo absolute gate (finalScore≥95, urgency≥90, impact≥85, confidence≥90, legalRisk≤30, and allowed class)'
              }}
            />

            {/* Splash */}
            <PlacementDecision
              zone="ZONE_SPLASH"
              zoneInfo={{
                threshold: 15,
                currentStory: currentEdition.splash || undefined,
                decision: currentEdition.splash
                  ? 'Highest scoring story selected for splash'
                  : 'No story meets splash criteria'
              }}
            />

            {/* Secondary Splash */}
            <PlacementDecision
              zone="ZONE_SECONDARY_SPLASH"
              zoneInfo={{
                threshold: 10,
                currentStory: undefined,
                challengerStories: currentEdition.secondarySplash,
                decision: `${currentEdition.secondarySplash.length} stories selected for secondary splash`
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function findPlacedStory(edition: CurrentEdition, storyId: string): PlacedStory | undefined {
  // Check all zones
  if (edition.aboveLogo?.storyId === storyId) return edition.aboveLogo;
  if (edition.topStrip?.storyId === storyId) return edition.topStrip;
  if (edition.splash?.storyId === storyId) return edition.splash;

  for (const story of edition.secondarySplash) {
    if (story.storyId === storyId) return story;
  }

  for (const column of [...edition.columns.left, ...edition.columns.center, ...edition.columns.right]) {
    for (const story of column.stories) {
      if (story.storyId === storyId) return story;
    }
  }

  return undefined;
}

function findPlacement(edition: CurrentEdition, storyId: string): { zone: string; section: string; position?: string } | undefined {
  if (edition.aboveLogo?.storyId === storyId) {
    return { zone: 'Above Logo', section: 'Above Logo' };
  }
  if (edition.topStrip?.storyId === storyId) {
    return { zone: 'Top Strip', section: 'Top Strip' };
  }
  if (edition.splash?.storyId === storyId) {
    return { zone: 'Splash', section: 'Splash' };
  }

  for (const story of edition.secondarySplash) {
    if (story.storyId === storyId) {
      return { zone: 'Secondary Splash', section: 'Secondary Splash' };
    }
  }

  for (const column of [...edition.columns.left, ...edition.columns.center, ...edition.columns.right]) {
    const index = column.stories.findIndex(s => s.storyId === storyId);
    if (index !== -1) {
      return {
        zone: index === 0 ? 'Section Lead' : 'Normal Link',
        section: column.title,
        position: `#${index + 1}`
      };
    }
  }

  return undefined;
}
