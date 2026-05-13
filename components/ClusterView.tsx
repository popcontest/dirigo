import React from 'react';

interface ClusterStory {
  id: string;
  sourceHeadline: string;
  url: string;
  source: string;
  publishedAt: string;
  score?: number;
}

interface Cluster {
  clusterId: string;
  leadStoryId: string;
  stories: ClusterStory[];
  angle: string;
  size: number;
}

interface ClusterViewProps {
  clusters: Cluster[];
}

export function ClusterView({ clusters }: ClusterViewProps) {
  if (clusters.length === 0) {
    return (
      <div className="border-2 border-black p-4 mb-4">
        <h3 className="text-lg font-bold mb-3 border-b-2 border-black pb-2">
          STORY CLUSTERS
        </h3>
        <p className="text-gray-600">No clusters found in this edition.</p>
      </div>
    );
  }

  return (
    <div className="border-2 border-black p-4 mb-4">
      <h3 className="text-lg font-bold mb-3 border-b-2 border-black pb-2">
        STORY CLUSTERS ({clusters.length})
      </h3>

      <div className="space-y-4">
        {clusters.map((cluster) => (
          <div key={cluster.clusterId} className="border-2 border-gray-400 p-3">
            {/* Cluster Header */}
            <div className="bg-gray-100 p-2 mb-2 border border-gray-300">
              <div className="flex justify-between items-start">
                <div>
                  <div className="text-sm text-gray-600">Cluster ID: {cluster.clusterId}</div>
                  <div className="font-bold">Angle: {cluster.angle}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm text-gray-600">Size: {cluster.size} stories</div>
                </div>
              </div>
            </div>

            {/* Lead Story */}
            {cluster.stories.find(s => s.id === cluster.leadStoryId) && (
              <div className="mb-2">
                <div className="text-xs font-bold text-blue-600 mb-1">LEAD STORY:</div>
                {renderStory(cluster.stories.find(s => s.id === cluster.leadStoryId)!)}
              </div>
            )}

            {/* Supporting Stories */}
            <div>
              <div className="text-xs font-bold text-gray-600 mb-1">
                SUPPORTING STORIES ({cluster.stories.length - 1}):
              </div>
              <div className="space-y-1">
                {cluster.stories
                  .filter(s => s.id !== cluster.leadStoryId)
                  .map(story => (
                    <div key={story.id} className="text-sm pl-2 border-l-2 border-gray-300">
                      {renderStory(story)}
                    </div>
                  ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function renderStory(story: ClusterStory) {
  return (
    <div>
      <div className="font-semibold">{story.sourceHeadline}</div>
      <div className="text-xs text-gray-600">
        {story.source} • {new Date(story.publishedAt).toLocaleString()}
        {story.score !== undefined && ` • Score: ${story.score.toFixed(1)}`}
      </div>
      <div className="text-xs text-blue-600 underline">
        <a href={story.url} target="_blank" rel="noopener noreferrer">
          {story.url}
        </a>
      </div>
    </div>
  );
}
