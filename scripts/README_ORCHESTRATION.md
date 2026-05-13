# Hourly Update Orchestration

## Overview

The `runHourlyUpdate.ts` script orchestrates the entire Dirigo Report homepage update pipeline, running all 14 stages in sequence to produce and publish a new edition.

## Pipeline Stages

### 1. Fetch Sources
Fetches stories from RSS/Atom feeds defined in `content/config/sources.json`.

**Input:** Source configuration
**Output:** `content/inbox/YYYY-MM-DD/HH-raw.json`
**Side effects:** Updates `content/generated/source-status.json`

### 2. Normalize Items
Normalizes fetched items: canonicalize URLs, parse dates, decode HTML entities, validate required fields.

**Input:** `HH-raw.json`
**Output:** `HH-normalized.json`

### 3. Deduplicate Items
Removes duplicate stories based on canonical URLs and headline similarity.

**Input:** `HH-normalized.json`
**Output:** `HH-deduped.json`

### 4. Cluster Stories
Groups related stories into clusters based on entities, keywords, and similarity.

**Input:** `HH-deduped.json`
**Output:** `HH-clustered.json` and `HH-clusters.json`

### 5. Classify Stories
Classifies stories using three-layer model: Story Class, Editorial Angles, Page Labels.

**Input:** `HH-clustered.json`
**Output:** `content/generated/HH-classified.json`

### 6. Score Stories
Calculates 19 editorial score dimensions for each story.

**Input:** `HH-classified.json`
**Output:** `HH-scored.json`

### 7. Load Previous Edition + Editorial Memory
Loads existing homepage edition and editorial context for continuity.

**Input:** `content/generated/current.json`, `content/memory/editorialMemory.json`, `content/manual/overrides.json`

### 8. AI Editorial Decision
Runs AI editor (OpenAI GPT-4 or deterministic mock) to make placement decisions.

**Input:** Scored stories, current edition, editorial memory, manual overrides
**Output:** `content/generated/editorial-decisions/YYYY-MM-DD/HH.json`

### 9. Validate AI Decision
Validates AI editorial decisions against placement rules and applies repairs.

**Input:** AI editorial decision
**Output:** `content/generated/validation/YYYY-MM-DD/HH-ai-decision.json`

**Fallback:** Runs deterministic placement if validation fails

### 10. Apply Manual Overrides
Applies manual editorial overrides: pins, blocks, headline overrides.

**Input:** Homepage edition, scored stories
**Output:** Updated `content/generated/homepage-edition.json`

### 11. Validate Final Edition
Final safety check before publishing: validates all stories, URLs, sources, headlines.

**Input:** Homepage edition, scored stories
**Output:** `content/generated/validation/YYYY-MM-DD/HH-final-edition.json`

**Blocks publishing if:** Critical errors found

### 12. Publish Current Edition
Writes final edition to `content/generated/current.json` atomically.

**Input:** Homepage edition
**Output:** `content/generated/current.json`

### 13. Archive Edition
Saves edition to archive for historical record.

**Input:** Homepage edition
**Output:** `content/generated/archive/YYYY-MM-DD/HH.json`

### 14. Update Editorial Memory
Updates editorial memory with new edition for next run.

**Input:** Homepage edition, all placed stories
**Output:** `content/memory/editorialMemory.json` (7-day retention)

## Usage

### Run with current time
```bash
npx tsx scripts/runHourlyUpdate.ts
```

### Run with specific hour
```bash
npx tsx scripts/runHourlyUpdate.ts --hour=2026-05-12-14
```

### Dry run (no publishing)
```bash
npx tsx scripts/runHourlyUpdate.ts --dry-run
```

### Run with cron (every hour)
```cron
0 * * * * cd /path/to/dirigo && npx tsx scripts/runHourlyUpdate.ts >> /var/log/dirigo/pipeline.log 2>&1
```

## Exit Codes

- **0**: Success, edition published
- **1**: Critical error, edition not published (fetch, normalize, dedupe, cluster, classify, score failed)
- **2**: Validation failed, edition not published (final validation failed)

## Error Handling

Each stage is wrapped in error handling:
- Logs errors to console and log file
- Continues to next stage if non-critical
- Exits with appropriate code if critical
- Never publishes broken edition

## Logging

All pipeline activity is logged to:
- Console output (for cron)
- `content/logs/hourly-updates/YYYY-MM-DD/HH.log` (detailed JSONL logs)

Each log entry includes:
- Timestamp (ISO 8601)
- Stage name
- Level (info, warning, error)
- Message
- Optional data

## File Management

### Directory Structure
```
content/
├── inbox/YYYY-MM-DD/
│   ├── HH-raw.json
│   ├── HH-normalized.json
│   ├── HH-deduped.json
│   └── HH-clustered.json
├── generated/
│   ├── current.json (atomic write)
│   ├── HH-classified.json
│   ├── HH-scored.json
│   ├── homepage-edition.json
│   ├── editorial-decisions/YYYY-MM-DD/HH.json
│   ├── validation/YYYY-MM-DD/
│   │   ├── HH-ai-decision.json
│   │   └── HH-final-edition.json
│   └── archive/YYYY-MM-DD/HH.json
├── memory/
│   └── editorialMemory.json
├── logs/
│   └── hourly-updates/YYYY-MM-DD/HH.log
└── manual/
    ├── overrides.json
    ├── pinnedStories.json
    ├── blockedUrls.json
    └── blockedSources.json
```

### Atomic Writes
Critical files (`current.json`) use atomic writes:
1. Write to temp file
2. Rename to final path (atomic on most filesystems)
3. Prevents partial reads

## Performance

Each stage is timed:
- Logs duration for each stage
- Alerts if stage takes > 5 minutes
- Logs total pipeline time

Expected total time: 2-5 minutes (depends on source count and AI mode)

## Configuration

### Environment Variables
- `AI_EDITOR_MODE`: `mock` (default) or `openai`
- `OPENAI_API_KEY`: Required for OpenAI mode

### Configuration Files
- `content/config/sources.json`: RSS/Atom feed sources
- `content/config/placementRules.json`: Placement thresholds and rules
- `content/config/sections.json`: Section configuration
- `content/config/editorialRules.json`: Custom classification rules
- `content/config/headlineRules.json`: Headline validation rules
- `content/manual/overrides.json`: Manual editorial overrides

## Testing

### Test dry run
```bash
npx tsx scripts/runHourlyUpdate.ts --dry-run
```

### Test with specific hour
```bash
npx tsx scripts/runHourlyUpdate.ts --hour=2026-05-12-14
```

### Test error handling
Simulate failures by:
- Removing input files
- Providing invalid JSON
- Blocking all sources

## Monitoring

### Log monitoring
```bash
tail -f content/logs/hourly-updates/$(date +%Y-%m-%d)/$(date +%H).log
```

### Check exit codes
```bash
npx tsx scripts/runHourlyUpdate.ts
echo $?  # Exit code
```

## Troubleshooting

### Pipeline fails at fetch
- Check internet connection
- Verify source URLs are accessible
- Check `content/generated/source-status.json` for errors

### Pipeline fails at validation
- Check validation reports for details
- Review blocked URLs/sources
- Verify editorial rules

### Edition not publishing
- Check exit code
- Review logs for validation failures
- Verify directory permissions

### AI editor errors
- Check `OPENAI_API_KEY` is set
- Verify API quota
- Falls back to deterministic mode on error

## Maintenance

### Log rotation
Logs are organized by date/hour. Delete old logs as needed:
```bash
find content/logs/hourly-updates -type f -mtime +7 -delete
```

### Archive cleanup
Archives are retained indefinitely. Clean up as needed:
```bash
find content/generated/archive -type f -mtime +90 -delete
```

### Memory retention
Editorial memory automatically ages out entries older than 7 days.

## Development

### Add new stage
1. Implement stage function in `scripts/runHourlyUpdate.ts`
2. Add to pipeline sequence
3. Update this README
4. Test with dry run

### Modify stage
1. Update stage function
2. Test with dry run
3. Verify output files
4. Check logs for errors

## Dependencies

- Node.js >= 18
- tsx (TypeScript executor)
- rss-parser (RSS/Atom feed parsing)
- date-fns (date utilities)
- OpenAI SDK (optional, for AI mode)
