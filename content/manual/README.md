# Manual Editorial Overrides System

This directory contains configuration files for manual editorial control over the homepage automation system.

## Purpose

The manual overrides system allows human editors to:
- Force stories into prime positions (splash, above-logo, top-strip, columns)
- Block specific URLs or entire sources from appearing
- Override headlines with custom text
- Adjust source trust weights
- Track all manual interventions for transparency

## Files

### `overrides.json` (Primary)
Main configuration file that consolidates all override settings. This is the authoritative source loaded by the system.

### `pinnedStories.json`
Stories pinned to specific homepage positions:
- `pinnedSplash`: Story pinned to splash position
- `pinnedAboveLogo`: Story pinned to above-logo position
- `pinnedTopStrip`: Story pinned to top-strip position
- `pinnedColumnStories`: Stories pinned to column positions

### `blockedUrls.json`
URLs that should never appear on the homepage. Supports:
- Exact URL matches
- Wildcard prefixes (e.g., `https://example.com/spam/*`)

### `blockedSources.json`
Source IDs that should never be fetched or displayed.

### `headlineOverrides.json`
Custom headlines for specific story URLs. Map of URL → custom headline.

### `sourceWeights.json`
Source weight multipliers (0.5-2.0 range). Used to adjust source trust:
- `1.0` = default weight
- `2.0` = double weight (highly trusted)
- `0.5` = half weight (less trusted)

## Usage

### Programmatic API

```typescript
import manualOverrides from '@/lib/editor/manualOverrides';

// Pin a story to splash (expires in 24 hours)
const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
manualOverrides.pinSplash(
  'https://example.com/breaking-news',
  expiresAt,
  {
    displayHeadline: 'MANUAL: Breaking News Update',
    reason: 'Major developing story',
    pinnedBy: 'editor-name'
  }
);

// Block a URL
manualOverrides.blockUrl('https://example.com/spam-article', 'Low quality content');

// Block a source
manualOverrides.blockSource('unreliable-source-id', 'Consistently low quality');

// Set headline override
manualOverrides.setHeadlineOverride(
  'https://example.com/story',
  'Better Headline Text Here',
  'Original too verbose'
);

// Adjust source weight
manualOverrides.setSourceWeight('bangor-daily-news', 1.2, 'High quality local reporting');

// Apply overrides to edition
const { edition, actions } = manualOverrides.applyOverrides(homepageEdition, allStories);

// Filter blocked stories from a list
const filteredStories = manualOverrides.filterBlockedStories(allStories);

// Check overrides
const isBlocked = manualOverrides.checkBlockedUrl('https://example.com/story');
const isPinned = manualOverrides.checkPinnedSplash('https://example.com/story');
const customHeadline = manualOverrides.getHeadlineOverride('https://example.com/story');
const sourceWeight = manualOverrides.getSourceWeight('bangor-daily-news');

// Get current configuration
const config = manualOverrides.getOverrideConfig();

// Get statistics
const stats = manualOverrides.getOverrideStats();
console.log(`Active pins: ${stats.activePins}`);
console.log(`Blocked URLs: ${stats.blockedUrls}`);
```

## Override Priority

Manual overrides take priority over all automated decisions:
1. **Manual overrides** (highest priority)
2. AI editorial decisions
3. Algorithmic scoring
4. Default placement rules

## Pinned Story Structure

```json
{
  "url": "https://example.com/story",
  "expiresAt": "2026-05-12T18:00:00-04:00",
  "displayHeadline": "MANUAL HEADLINE",
  "displayExcerpt": "Custom excerpt text",
  "displayImage": "https://example.com/image.jpg",
  "reason": "Editor's reasoning for pinning",
  "pinnedBy": "editor-name",
  "pinnedAt": "2026-05-13T10:00:00-04:00"
}
```

## Expiration

All pinned stories must have an `expiresAt` timestamp. Expired pins are automatically removed when:
- The override configuration is loaded
- Overrides are applied to an edition

## Transparency

All override applications are logged and tracked as `ManualEditorialAction` entries in the editorial memory system. This creates an audit trail of all human interventions.

## Configuration Management

### Remove specific overrides:
```typescript
manualOverrides.unpinSplash();
manualOverrides.unblockUrl('https://example.com/spam-article');
manualOverrides.removeHeadlineOverride('https://example.com/story');
```

### Clear all overrides of a type:
```typescript
manualOverrides.clearAllPins();
manualOverrides.clearAllBlocks();
manualOverrides.clearAllHeadlineOverrides();
manualOverrides.clearAllSourceWeights();
```

### Reset everything:
```typescript
manualOverrides.resetAllOverrides();
```

## Best Practices

1. **Set reasonable expiration times** for pins (typically 2-24 hours)
2. **Document reasons** for all manual interventions
3. **Review overrides regularly** to prevent stale configurations
4. **Use source weights** for gradual preference changes rather than hard blocks
5. **Test headline overrides** to ensure they display properly
6. **Monitor override statistics** to track editorial intervention patterns

## File Format Notes

- All JSON files use UTF-8 encoding
- Timestamps are ISO 8601 format
- The system creates individual files for easier editing and version control
- The main `overrides.json` file consolidates all settings at runtime
- Individual files can be edited directly; changes take effect on next load
