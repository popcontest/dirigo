# Dirigo Report: Design Document

**Date:** 2026-05-12
**Status:** Approved
**Version:** 1.0

## Executive Summary

Dirigo Report is an automated Maine-focused news link board with a stark, urgent, Drudge-like editorial sensibility. It is not a generic RSS aggregator—it is an automated front-page editor that decides what matters, what screams, what simmers, and what gets archived.

The system prioritizes editorial intelligence over feed ingestion, building a three-layer architecture: deterministic classification/scoring (assignment editor), LLM-based editorial decisions (front-page editor), and validation (lawyer/copy desk).

---

## 1. Product Vision

### Core Concept

An automated Maine news homepage that behaves like a sharp, obsessive human editor is making front-page decisions—not a neutral algorithm dumping links into a template.

### What It Is

- Automated front-page editor for Maine
- Stark, urgent, link-heavy design
- Hourly editions with editorial continuity
- AI-driven splash selection and headline writing
- Story classification based on editorial angles, not just topics
- Three-column layout: Power/Politics, Danger/Weather, Weird/Culture
- Complete traceability from fetch to placement

### What It Is Not

- Generic RSS aggregator
- Newsletter landing page
- Modern card-based news layout
- Social media feed
- SEO content farm
- Polished corporate news site

---

## 2. Three-Layer Architecture

### Layer 1: Deterministic System (Assignment Editor)

**Responsibility:** Classify, score, cluster, and filter all stories

**Outputs:**
- Story classification (class + angles + labels)
- Multi-dimensional scoring (15+ scores)
- Story clustering
- URL canonicalization
- Deduplication
- Legal risk assessment

**Key Principle:** Produce a structured, inspectable candidate set for the AI editor.

### Layer 2: LLM System (Front-Page Editor)

**Responsibility:** Make final editorial judgment calls from narrowed candidates

**Decisions:**
- Above-logo selection (rare, emergency-only)
- Top strip usage (major developing alerts)
- Splash headline selection
- Secondary splash selection
- Column leads selection
- Story hold/replace decisions
- Headline sharpening (within legal safety rules)

**Key Principle:** The LLM makes taste decisions inside a strong cage of deterministic rules.

### Layer 3: Validation System (Lawyer/Copy Desk)

**Responsibility:** Ensure safety, legality, and technical validity

**Checks:**
- Legal risk intensity ceilings
- Headline factuality
- Above-logo gate enforcement
- Placement threshold compliance
- No blocked URLs
- No duplicate URLs
- No stale splash
- No empty homepage

**Key Principle:** The system never fails to publish because of one bad LLM decision.

---

## 3. Editorial Page Hierarchy

### Page Zones (Priority Order)

1. **ZONE_ABOVE_LOGO** - Extraordinary emergencies only (mass casualty, governor resignation, historic disaster)
2. **ZONE_TOP_STRIP** - Major alerts/developing situations that don't meet above-logo threshold
3. **ZONE_SPLASH** - Dominant story of the hour
4. **ZONE_SECONDARY_SPLASH** - 2-4 supporting developments
5. **ZONE_LEFT_COLUMN_LEAD** - Top power/politics/tax/schools story
6. **ZONE_CENTER_COLUMN_LEAD** - Top danger/weather/courts/cops story
7. **ZONE_RIGHT_COLUMN_LEAD** - Top weird/culture/business/Maine identity story
8. **ZONE_SECTION_LEAD** - Lead story within each section
9. **ZONE_NORMAL_LINK** - Routine worthwhile stories
10. **ZONE_ARCHIVE_ONLY** - Low-priority, stale, or rejected

### Displacement Thresholds

A new story replaces an existing slot only if it exceeds the current occupant by:

- Above-logo: Must clear absolute gate + 25 points
- Top strip: +18 points
- Splash: +15 points
- Secondary splash: +10 points
- Column leads: +8 points
- Section leads: +6 points
- Normal links: +3 points

### Slot Half-Life

- Above-logo: Replace only with bigger emergency
- Top strip: Holds 1-4 hours during developing situations
- Splash: Holds 2-6 hours if still dominant
- Secondary splash: Rotates more often
- Column leads: Hold 3-8 hours
- Section leads: Hold 2-6 hours
- Normal links: Rotate hourly

### Above-Logo Absolute Gate

A story may enter ZONE_ABOVE_LOGO only if:

```
finalEditorialScore >= 95
urgencyScore >= 90
statewideImpactScore >= 85
confidenceScore >= 90
legalRiskScore <= 30
```

And story class is one of: MAJOR_BREAKING, URGENT_PUBLIC_SAFETY, WEATHER_POWER_ALARM, POLITICAL_CONFLICT with extraordinary consequence, or INSTITUTIONAL_FAILURE with extraordinary consequence.

**Default:** No above-logo story.

---

## 4. Story Classification System

### Three-Layer Model

Every story has three distinct classification layers:

1. **Primary Story Class** - What kind of story is this?
2. **Editorial Angles** - Why does this story matter?
3. **Page Labels** - How should it be presented visually?

### 15 Primary Story Classes

- MAJOR_BREAKING - Changes the day statewide/nationally
- URGENT_PUBLIC_SAFETY - Immediate danger, warnings, evacuation
- WEATHER_POWER_ALARM - Storms, outages, NWS warnings
- POLITICAL_CONFLICT - Governor, legislature, taxes, elections
- INSTITUTIONAL_FAILURE - Resignations, investigations, audits
- TAXPAYER_MONEY - Budgets, bonds, property taxes, spending
- COURTS_COPS - Arrests, trials, sentencing, police conduct
- SCHOOLS_TOWN_HALLS - School boards, town councils, zoning
- LOCAL_WEIRD - Moose, lobster oddities, strange local happenings
- MAINE_IDENTITY - Lobster, fisheries, coast, housing, out-of-staters
- ELITE_CLASS_FRICTION - Wealth, coastal towns, development fights
- SOFT_CLICKABLE - Restaurants, culture, events, sports
- OPINION - Editorials, op-eds, commentary
- DOCUMENTS_RECORDS - Public documents, agendas, audits, filings
- FILLER - Routine press releases, bland announcements

### Editorial Angles

The key innovation—why the story matters editorially:

- SCANDAL, SECRECY, HYPOCRISY, TAXPAYER_ANGER, PUBLIC_DANGER
- INSTITUTIONAL_DECAY, ELITE_PANIC, LOCAL_REBELLION, BUREAUCRATIC_FAILURE
- STATEWIDE_CONSEQUENCE, NATIONAL_MAINE_ANGLE, CULTURAL_FLASHPOINT
- WEIRDNESS, DOCUMENT_TRAIL, FOLLOW_THE_MONEY

### Page Labels

Short, visible presentation markers:

BREAKING, DEVELOPING, LIVE, WATCH, ALERT, WEIRD, STATEHOUSE, WEATHER, COURTS, SCHOOLS, POWER, OUTAGE, TAXES, DOCUMENTS, AGENDA, AUDIT, LAWSUIT, VOTE, ELECTION, OPINION, OBIT, VIDEO, PHOTOS, EXCLUSIVE

### Example Classification

```json
{
  "storyClass": "SCHOOLS_TOWN_HALLS",
  "editorialAngles": ["TAXPAYER_ANGER", "SECRECY", "LOCAL_REBELLION"],
  "labels": ["SCHOOLS", "TAXES", "AGENDA"]
}
```

This is not merely a school board story. It is a taxpayer anger and secrecy story with local rebellion energy.

---

## 5. Headline Generation System

### 10 Headline Modes

1. **SOURCE_HEADLINE** - Original (high legal risk, sensitive cases)
2. **COMPRESSED** - Shorten, keep same tone
3. **STRAIGHT_ALARM** - Factual urgency (NWS warnings, evacuations)
4. **POWER_CONFLICT** - Politics, institutions, lawsuits, taxes
5. **INSTITUTIONAL_FAILURE** - Resignations, audits, investigations
6. **TAXPAYER_ANGER** - Budget fights, property taxes, assessments
7. **WEIRD_MAINE** - Playful but grounded oddity stories
8. **ELLIPSIS_SUSPENSE** - Dramatic pauses (use sparingly)
9. **QUESTION** - Analytical, unresolved consequence stories
10. **SPLASH_DRAMA** - Main splash headline intensity

### Intensity Scale (0-5)

- 0 = original source headline
- 1 = compressed
- 2 = sharpened
- 3 = urgent
- 4 = splash
- 5 = above-logo emergency

### Legal Risk Ceiling

A story's maximum allowed intensity is capped by legal risk:

```
Legal risk 0-20:   Max intensity 5 allowed
Legal risk 21-40:  Max intensity 4 allowed
Legal risk 41-60:  Max intensity 3 allowed
Legal risk 61-80:  Max intensity 1 or 2 only
Legal risk 81-100: SOURCE_HEADLINE only
```

### Safety Rules

- Never fabricate facts
- Never imply guilt when source says "charged/alleged"
- Never introduce unsupported accusations
- Preserve legal uncertainty
- Max 110 characters (70 preferred for splash)
- Use source headline for high legal-risk stories

### Transformation Examples

- "Maine lawmakers consider changes to school funding formula"
  → "SCHOOL MONEY FIGHT RETURNS TO AUGUSTA"
- "High wind warning issued for coastal Cumberland County"
  → "COAST WARNED: HIGH WINDS COMING"
- "Audit finds problems in state agency payment system"
  → "AUDIT FINDS STATE PAYMENT FAILURES"

---

## 6. Data Pipeline

### 14-Stage Pipeline

```
1. Fetch
2. Normalize
3. Deduplicate
4. Cluster
5. Classify
6. Score
7. Load Previous Edition + Editorial Memory
8. AI Editorial Decision
9. Validate AI Decision
10. Apply Manual Overrides
11. Validate Final Edition
12. Publish Current Edition
13. Archive Edition
14. Update Editorial Memory
```

### JSON at Every Stage

Each stage writes an inspectable artifact:

```
/content/inbox/YYYY-MM-DD/
  09-raw.json
  09-normalized.json
  09-deduped.json
  09-clustered.json
  09-classified.json
  09-scored.json

/content/generated/editorial-decisions/YYYY-MM-DD/
  09.json

/content/generated/validation/YYYY-MM-DD/
  09-ai-decision.json
  09-final-edition.json

/content/generated/archive/YYYY-MM-DD/
  09.json

/content/generated/current.json
```

### Traceability

Every homepage decision can be traced backward:

```
current.json placement
→ editorial decision reason
→ validation
→ generated headline
→ scored story
→ classified story
→ cluster
→ deduped story
→ normalized story
→ raw source item
```

### Failure Tolerance

- Each source fetch can fail independently
- Log errors but continue pipeline
- If AI fails, use deterministic fallback
- If validation fails, repair or fall back
- Never fail entire update due to one bad component

---

## 7. Scoring System

### Multi-Dimensional Scoring

Every story receives 15+ scores:

**Core Scores:**
- urgencyScore, impactScore, maineRelevanceScore, freshnessScore, sourceTrustScore

**Editorial Scores:**
- conflictScore, scandalScore, publicSafetyScore, weatherScore, institutionalFailureScore, taxpayerMoneyScore, weirdnessScore, clickPowerScore

**Penalty Scores:**
- legalRiskScore, duplicatePenalty, stalePenalty, repetitionPenalty, sourceDiversityPenalty

**Final Score:**
- finalEditorialScore (weighted combination, not simple sum)

### Important: Score ≠ Placement

High score means "this story deserves attention." It does not automatically mean "this story is the splash."

The AI editor uses scores as input, not as automatic placement decisions.

---

## 8. Homepage Sections

### Default Sections

- FRONT PAGE
- AUGUSTA
- CAPE / PORTLAND / SOUTHERN MAINE
- COURTS / COPS
- SCHOOLS / TOWN HALLS
- WEATHER / POWER
- COAST / LOBSTER / FISHERIES
- BUSINESS / REAL ESTATE
- CULTURE / FOOD / EVENTS
- WEIRD MAINE
- OPINION
- OBITS
- DOCUMENTS / AGENDAS
- NATIONAL STORIES WITH MAINE ANGLE

### Column Preferences

- Left column: Power/politics/taxes/schools
- Center column: Danger/weather/courts/cops
- Right column: Weird/culture/business/Maine identity

---

## 9. Story Clustering

### Purpose

Group related stories into editorial packages to avoid duplicate spam on homepage.

### Cluster When Stories Share

- Major named entities
- Event location
- Topic
- High semantic similarity
- Same official announcement
- Same weather event
- Same court case
- Same school/town meeting

### Example Cluster

```
SPLASH:
COASTAL FLOOD WARNING HITS MAINE

SECONDARY:
Portland prepares barricades
CMP crews stage across state
NWS: high tide danger peaks tonight
Photos: waves over seawall
```

---

## 10. Editorial Memory

### Purpose

Maintain continuity across editions so the page doesn't jitter.

### Track

- Stories splashed today
- Above-logo stories this week
- Top strip history
- Held stories
- Active story clusters
- Stale story clusters
- Buried high scorers
- Overused sources
- Manual editorial actions
- Topic balance
- Source balance

### Memory File

`/content/memory/editorialMemory.json`

---

## 11. Manual Overrides

### Override Types

- Pin splash story
- Pin above-logo story
- Pin story to section
- Block URL
- Block source
- Override headline
- Override section
- Override label
- Adjust source weight
- Force story to archive
- Force story to remain visible

### Manual Override Files

```
/content/manual/
  overrides.json
  pinnedStories.json
  blockedUrls.json
  headlineOverrides.json
  sourceWeights.json
```

---

## 12. Admin Preview

### Purpose

Local-only editorial debugging page.

### Must Show

- Fetched candidates
- Story scores and breakdowns
- Clusters
- Generated headlines
- Headline intensity
- Legal risk warnings
- Selected page placement
- Replacement decisions
- Held stories
- Rejected duplicates
- Stale stories
- Blocked stories
- Manual override effects
- Why above-logo was/was not used
- Why splash was selected

### Warning

> Do not deploy this page publicly without authentication.

---

## 13. Site Pages

- `/` - Current homepage from `current.json`
- `/about` - Short explanation of project
- `/sources` - List of monitored sources
- `/archive` - Archive index by date and hour
- `/archive/YYYY-MM-DD/HH` - Hourly archive page
- `/admin-preview` - Local-only editorial debugging

---

## 14. Technical Stack

- Next.js (App Router)
- TypeScript
- Tailwind CSS
- Node.js scripts
- Local JSON files (v1 storage)
- Static-friendly rendering
- Cron-based generation

### Deployment Options

- Vercel
- Cloudflare Pages
- Netlify
- Small VPS
- Static hosting + scheduled build
- GitHub Actions publishing static output

---

## 15. Scheduling

### Timezone

America/New_York

### Normal Update Cadence

Hourly from 6:00 AM to 10:00 PM

Cron: `0 6-22 * * *`

### Emergency Overnight Exception

Every 15 minutes overnight for:
- NWS warnings
- Evacuation notices
- Major power outages
- Maine State Police alerts

Cron: `*/15 23-5 * * *`

### Emergency Checker

`/scripts/emergencyCheck.ts`

If emergency detected, run full update. Otherwise, do not regenerate.

---

## 16. Initial Sources (V1)

### Core Maine Media

- Portland Press Herald
- Bangor Daily News
- Maine Public
- News Center Maine
- WGME
- WMTW
- WABI
- Mainebiz
- Sun Journal
- The Maine Wire

### Official / High-Signal

- Maine.gov news
- Governor's office
- Maine Legislature
- Maine State Police
- Maine DOT
- Maine CDC
- Maine DEP

### Weather / Emergency

- NWS Gray
- NWS Caribou
- NOAA alerts
- CMP outages (if available)
- Versant outages (if available)

### Local Priority

- Cape Elizabeth town notices
- Portland city notices
- South Portland, Scarborough, Biddeford, Lewiston, Bangor

### V1 Approach

Start with sample source configs and mock feed data so the editorial engine can be built before fighting feed formats.

---

## 17. Directory Structure

```
/app
  /page.tsx
  /about/page.tsx
  /sources/page.tsx
  /archive/page.tsx
  /archive/[date]/[hour]/page.tsx
  /admin-preview/page.tsx

/components
  Masthead.tsx
  AboveLogoAlert.tsx
  TopStripAlert.tsx
  SplashHeadline.tsx
  SecondarySplash.tsx
  ColumnLayout.tsx
  LinkSection.tsx
  NewsLink.tsx
  LabelBadge.tsx
  Footer.tsx
  ArchiveList.tsx
  SourceList.tsx
  AdminPreview.tsx

/lib
  /content
    loadCurrentEdition.ts
    loadArchiveEdition.ts
    loadSources.ts
  /editor
    types.ts
    classifyStory.ts
    scoreStory.ts
    clusterStories.ts
    generateHeadline.ts
    placeStories.ts
    replaceStories.ts
    editorialMemory.ts
    runAiEditor.ts
    validateEditorialDecision.ts

/scripts
  fetchSources.ts
  normalizeItems.ts
  dedupeItems.ts
  clusterStories.ts
  classifyStories.ts
  scoreStories.ts
  runAiEditor.ts
  validateAiDecision.ts
  applyManualOverrides.ts
  validateFinalEdition.ts
  publishCurrentEdition.ts
  archiveEdition.ts
  updateEditorialMemory.ts
  runHourlyUpdate.ts
  emergencyCheck.ts

/content
  /config
    sources.json
    sections.json
    editorialDNA.json
    headlineRules.json
    placementRules.json
    replacementRules.json
    editorialRules.json
  /inbox
    /YYYY-MM-DD
      HH-raw.json
      HH-normalized.json
      HH-deduped.json
      HH-clustered.json
      HH-classified.json
      HH-scored.json
  /generated
    current.json
    source-status.json
    /archive
      /YYYY-MM-DD/HH.json
    /editorial-decisions
      /YYYY-MM-DD/HH.json
    /validation
      /YYYY-MM-DD
        HH-ai-decision.json
        HH-final-edition.json
  /manual
    overrides.json
    blockedUrls.json
    pinnedStories.json
    headlineOverrides.json
    sourceWeights.json
  /memory
    editorialMemory.json
```

---

## 18. Design Philosophy

### Homepage Design

- White background
- Black text
- Red only for urgent labels
- No cards
- No glossy UI
- No rounded modern components
- No carousels
- No modals
- No newsletter popups
- No infinite scroll
- No social sharing clutter
- Three columns on desktop
- One column on mobile
- Very fast page load

### Typography

System fonts or simple serif/sans-serif combinations.

The design should feel ugly-useful, not polished.

---

## 19. Testing Scenarios

Create tests for:

1. Boring news day
2. Major storm day
3. Governor scandal day
4. School budget fight day
5. Weird Maine story day
6. Mass public safety alert
7. Multiple duplicate stories
8. Old story trying to remain splash
9. Legally sensitive crime story
10. Major national story with Maine angle
11. Emergency overnight update
12. Excessive above-logo use
13. Overrepresentation from one source
14. Manual pinned splash
15. Blocked URL trying to appear

---

## 20. Definition of Done

The project is working when:

- Homepage renders from `current.json`
- Hourly script fetches candidate stories
- Stories are normalized and deduped
- Related stories are clustered
- Stories are classified and scored
- AI editor decides page placement
- Generated headlines are grounded and safe
- Above-logo slot is rarely used
- Splash behaves like human editor selected it
- Page does not fully reshuffle every hour
- Strong stories can hold positions
- Weak stories rotate
- Every edition is archived
- Admin preview explains decisions
- Manual overrides work
- Validation catches unsafe/broken output
- Site can be deployed and updated on schedule

---

## 21. Key Data Structures

### NormalizedStory

Core story with all metadata

### StoryCluster

Related story groupings

### StoryClassification

Story class + editorial angles + labels

### StoryScores

15+ dimensional scoring

### GeneratedHeadline

Display headline, mode, intensity, legal risk

### EditorialDecision

AI rationale and placement decisions

### HomepageEdition

Final page structure

### EditorialMemory

Continuity across editions

---

## 22. Implementation Phases

### Phase 1: Static Skeleton

Scaffold Next.js app, create homepage layout, sample current.json, render all zones, build archive/sources/about pages.

### Phase 2: Data Pipeline

Source config, RSS/Atom fetching, normalization, URL canonicalization, deduplication, hourly inbox files.

### Phase 3: Editorial Engine

Story classification, multi-dimensional scoring, clustering, deterministic placements, replacement logic, editorial memory.

### Phase 4: AI Editor

LLM editorial pass, strict JSON output, validation, deterministic fallback, headline generation safeguards.

### Phase 5: Admin Preview

Show candidates, placements, decision logs, score breakdowns, legal risk warnings, cluster logic, replacement/hold decisions.

### Phase 6: Scheduling & Deployment

Hourly update script, archive writes, cron examples, deployment documentation, emergency overnight check.

### Phase 7: QA & Tuning

Tests, scoring tuning, headline rules, replacement thresholds, source weights, manual override workflows.

---

## 23. Final Product Sentence

Dirigo Report is not an automated feed. It is an automated front-page editor for Maine: a stark, hourly link board that decides what matters, what screams, what simmers, what gets buried, and what everyone in the state will be talking about next.

---

**End of Design Document**
