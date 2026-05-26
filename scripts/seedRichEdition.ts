import fs from 'fs';
import path from 'path';

interface Story {
  storyId: string;
  sourceHeadline: string;
  displayHeadline: string;
  url: string;
  source: string;
  publishedAt: string;
  fetchedAt: string;
  section?: string;
  labels: string[];
  publicNote?: string | null;
  imageUrl?: string | null;
  imageAlt?: string;
  imagePlacement?: string;
  imageCredit?: string;
  score: number;
  storyClass: string;
  summary?: string;
  linkTreatment?: "GIANT" | "HUGE" | "BIG" | "NORMAL" | "TINY" | "RED" | "IMAGE_CAPTION" | "BULLET" | "LIST";
}

interface ImageAsset {
  url: string;
  alt: string;
  credit?: string;
  width?: number;
  height?: number;
}

interface MastheadData {
  title: string;
  subtitle: string;
  mode: "MASTHEAD_FIRST" | "STORY_FIRST";
}

interface AdSlot {
  id: string;
  placement: "TOP_BANNER" | "LEFT_INLINE" | "CENTER_INLINE" | "RIGHT_INLINE";
  html?: string;
  imageUrl?: string;
  href?: string;
  enabled: boolean;
}

interface PageModule {
  type: "SOURCE_ROLL" | "ARCHIVE_LINKS" | "SEARCH_BOX" | "TIPS_BOX" | "WEATHER_ALERT" | "POWER_OUTAGE" | "MARKET_BOX";
  content: any;
  enabled: boolean;
}

interface HomepageColumn {
  title: string;
  stories: Story[];
  image?: ImageAsset;
  modules?: PageModule[];
}

interface HomepageEdition {
  siteMode: "live" | "sample" | "development";
  isSampleData: boolean;
  dataIntegrityStatus: "valid" | "sample" | "invalid";
  dataIntegrityWarnings: string[];
  topAd?: AdSlot | null;
  leadImage?: ImageAsset | null;
  topNarrativeStack: Story[];
  masthead: MastheadData;
  secondarySplash: Story[];
  columns: {
    left: HomepageColumn;
    center: HomepageColumn;
    right: HomepageColumn;
  };
}

// Generate 80+ Maine stories with Drudge-style drama
const sampleStories: Story[] = [
  // TOP NARRATIVE STACK - Government/Politics
  {
    storyId: "1",
    sourceHeadline: "Maine legislature deadlocks over budget as property tax hike looms",
    displayHeadline: "BATTLE FOR AUGUSTA: PROPERTY TAX HIKE LOOMS",
    url: "#",
    source: "Portland Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "POLITICS",
    labels: ["POLITICS", "TAXES", "AUGUSTA", "BREAKING"],
    imageUrl: "https://placehold.co/600x400/000/fff/TEXT&text=State+House",
    imageAlt: "Maine State House",
    imagePlacement: "LEAD_IMAGE",
    score: 95,
    storyClass: "MAJOR_BREAKING",
    linkTreatment: "GIANT",
    summary: "Lawmakers can't agree on $2.3 billion budget as property owners revolt"
  },
  {
    storyId: "2",
    sourceHeadline: "Governor threatens shutdown if tax reform fails",
    displayHeadline: "GOV: 'SHUTDOWN IS ON THE TABLE'",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "POLITICS",
    labels: ["POLITICS", "AUGUSTA", "URGENT"],
    score: 92,
    storyClass: "URGENT_PUBLIC_SAFETY",
    linkTreatment: "HUGE"
  },
  {
    storyId: "3",
    sourceHeadline: "School districts across Maine warn of teacher layoffs if funding cuts pass",
    displayHeadline: "SCHOOLS WARN: LAYOFFS COMING",
    url: "#",
    source: "WGME",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SCHOOLS",
    labels: ["SCHOOLS", "TOWN_HALLS", "EDUCATION", "CRISIS"],
    score: 88,
    storyClass: "TAXPAYER_MONEY",
    linkTreatment: "BIG",
    summary: "200+ teaching positions at risk across 15 districts"
  },
  {
    storyId: "4",
    sourceHeadline: "Property tax revolt spreads to coastal towns",
    displayHeadline: "COASTAL TAX REVOLT: 'WE CAN'T PAY ANYMORE'",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "TOWN_HALLS",
    labels: ["TOWN_HALLS", "TAXES", "COASTAL", "PROTEST"],
    imageUrl: "https://placehold.co/400x300/000/fff/TEXT&text=Tax+Protest",
    imageAlt: "Protesters at town hall",
    imagePlacement: "LEFT_COLUMN_IMAGE",
    score: 85,
    storyClass: "COURTS_COPS",
    linkTreatment: "BIG"
  },

  // WEATHER & EMERGENCY
  {
    storyId: "5",
    sourceHeadline: "Nor'easter bearing down on coast, blizzard warnings issued",
    displayHeadline: "STORM SURGE THREATENS COAST",
    url: "#",
    source: "National Weather Service",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "WEATHER",
    labels: ["WEATHER", "POWER", "COASTAL", "ALERT"],
    score: 98,
    storyClass: "WEATHER_POWER_ALARM",
    linkTreatment: "HUGE",
    summary: "60mph winds expected, 2-3 feet of snow possible"
  },
  {
    storyId: "6",
    sourceHeadline: "CMP crews staged across state as power outages expected",
    displayHeadline: "CREWS STAGED FOR OUTAGES",
    url: "#",
    source: "Central Maine Power",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "WEATHER",
    labels: ["WEATHER", "POWER", "UTILITY"],
    score: 90,
    storyClass: "WEATHER_POWER_ALARM",
    linkTreatment: "BIG"
  },
  {
    storyId: "7",
    sourceHeadline: "Governor declares state of emergency ahead of storm",
    displayHeadline: "EMERGENCY DECLARED",
    url: "#",
    source: "Governor's Office",
    publishedAt: "2026-2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "WEATHER",
    labels: ["WEATHER", "EMERGENCY", "ALERT"],
    score: 96,
    storyClass: "WEATHER_POWER_ALARM",
    linkTreatment: "RED"
  },

  // CRIME & COURTS
  {
    storyId: "8",
    sourceHeadline: "Peru man wanted in fatal Auburn crash arrested in Phillips",
    displayHeadline: "MANHUNT: AUBURN CRASH SUSPECT ARRESTED",
    url: "#",
    source: "Maine State Police",
    publishedAt: "2026-05-13T20:00:00Z",
    fetchedAt: "2026-05-13T20:00:00Z",
    section: "CRIME",
    labels: ["CRIME", "COURTS_COPS", "MANHUNT", "CENTRAL MAINE"],
    score: 75,
    storyClass: "COURTS_COPS",
    linkTreatment: "BIG"
  },
  {
    storyId: "9",
    sourceHeadline: "Portland police investigating string of car break-ins in East End",
    displayHeadline: "BREAK-IN WAVE HITS PORTLAND",
    url: "#",
    source: "Portland Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CRIME",
    labels: ["CRIME", "PORTLAND", "THEFT"],
    score: 72,
    storyClass: "COURTS_COPS",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "10",
    sourceHeadline: "Bangor man charged with federal wire fraud in $2M scheme",
    displayHeadline: "BANGOR MAN FACES FEDERAL CHARGES",
    url: "#",
    source: "Department of Justice",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CRIME",
    labels: ["CRIME", "FEDERAL", "BANGOR"],
    score: 78,
    storyClass: "COURTS_COPS",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "11",
    sourceHeadline: "Former Lewiston teacher pleads guilty to theft of $150,000 from school",
    displayHeadline: "TEACHER PLEADS: $150K STOLEN",
    url: "#",
    source: "Sun Journal",
    publishedAt: "2026-05-15T20:00:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CRIME",
    labels: ["CRIME", "SCHOOLS", "THEFT", "ANDROSCOGGIN"],
    score: 70,
    storyClass: "SCHOOLS_TOWN_HALLS",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "12",
    sourceHeadline: "Jury finds Bangor man guilty of murder in 2022 bar stabbing",
    displayHeadline: "CONVICTED: BANGOR MAN GUILTY OF MURDER",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CRIME",
    labels: ["CRIME", "COURTS_COPS", "BANGOR", "MURDER"],
    score: 82,
    storyClass: "COURTS_COPS",
    linkTreatment: "BIG"
  },

  // SCHOOLS & EDUCATION
  {
    storyId: "13",
    sourceHeadline: "Portland School Board votes to close three elementary schools",
    displayHeadline: "THREE SCHOOLS TO CLOSE",
    url: "#",
    source: "Portland Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SCHOOLS",
    labels: ["SCHOOLS", "TOWN_HALLS", "CLOSURE", "PORTLAND"],
    score: 80,
    storyClass: "SCHOOLS_TOWN_HALLS",
    linkTreatment: "BIG"
  },
  {
    storyId: "14",
    sourceHeadline: "University of Maine enrollment drops 15% for third straight year",
    displayHeadline: "UM ENROLLMENT PLUMMETS",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SCHOOLS",
    labels: ["SCHOOLS", "HIGHER ED", "ORONO", "TRENDS"],
    score: 68,
    storyClass: "MAINE_IDENTITY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "15",
    sourceHeadline: "Colby College ends legacy admissions, will focus on Maine students",
    displayHeadline: "COLBY SHIFTS TO MAINE-ONLY",
    url: "#",
    source: "Colby College",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SCHOOLS",
    labels: ["SCHOOLS", "HIGHER ED", "WATERVILLE"],
    score: 65,
    storyClass: "MAINE_IDENTITY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "16",
    sourceHeadline: "Teachers' union threatens statewide strike if wages don't increase",
    displayHeadline: "UNION: STRIKE VOTE 'COMING'",
    url: "#",
    source: "Maine Education Association",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SCHOOLS",
    labels: ["SCHOOLS", "LABOR", "UNION", "STATEWIDE"],
    score: 85,
    storyClass: "POLITICAL_CONFLICT",
    linkTreatment: "BIG",
    summary: "80% of union members authorize strike vote"
  },
  {
    storyId: "17",
    sourceHeadline: "RSU 2 superintendent placed on leave during investigation",
    displayHeadline: "SUPERINTENDENT OUT",
    url: "#",
    source: "Sun Journal",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SCHOOLS",
    labels: ["SCHOOLS", "TOWN_HALLS", "SCANDAL", "LEWISTON"],
    score: 75,
    storyClass: "SCHOOLS_TOWN_HALLS",
    linkTreatment: "NORMAL"
  },

  // BUSINESS & ECONOMY
  {
    storyId: "18",
    sourceHeadline: "Bath Iron Works lays off 200 workers, cites energy costs",
    displayHeadline: "200 JOBS CUT AT BATH IRON",
    url: "#",
    source: "Times Record",
    publishedAt: "2026-05-15T20:00:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ECONOMY",
    labels: ["BUSINESS", "JOB LOSSES", "MIDCOAST", "MANUFACTURING"],
    score: 78,
    storyClass: "ECONOMY",
    linkTreatment: "BIG"
  },
  {
    storyId: "19",
    sourceHeadline: "Portland downtown sees record number of store closures",
    displayHeadline: "PORTLAND DOWNTOWN 'IN CRISIS'",
    url: "#",
    source: "Portland Press Herald",
    publishedAt: "2026-05-15T20:00:00:00Z",
    fetchedAt: "2026-2026-05-15T20:00:00Z",
    section: "ECONOMY",
    labels: ["BUSINESS", "PORTLAND", "DOWNTOWN", "RETAIL"],
    imageUrl: "https://placehold.co/400x250/000/fff/TEXT&text=Empty+Storefront",
    imageAlt: "Empty storefront in Portland",
    imagePlacement: "CENTER_COLUMN_IMAGE",
    score: 82,
    storyClass: "ECONOMY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "20",
    sourceHeadline: "Lobster prices hit record high as supply chain collapses",
    displayHeadline: "LOBSTER: $30/LB AND CLIMBING",
    url: "#",
    source: "Mainebiz",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ECONOMY",
    labels: ["BUSINESS", "FISHERIES", "LOBSTER", "PRICES"],
    score: 88,
    storyClass: "MAINE_IDENTITY",
    linkTreatment: "BIG",
    summary: "Climate change and fuel costs devastate lobster industry"
  },
  {
    storyId: "21",
    sourceHeadline: "Tourist industry brags for record summer despite workforce shortages",
    displayHeadline: "TOURISM BOOM: 'NO ONE TO WORK'",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ECONOMY",
    labels: ["BUSINESS", "TOURISM", "LABOR", "COASTAL"],
    score: 70,
    storyClass: "ECONOMY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "22",
    sourceHeadline: "BIW brings back weekend shift at Bath Iron Works",
    displayHeadline: "WEEKEND SHIFTS RETURN AT BIW",
    url: "#",
    source: "Times Record",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ECONOMY",
    labels: ["BUSINESS", "MANUFACTURING", "MIDCOAST", "JOBS"],
    score: 62,
    storyClass: "ECONOMY",
    linkTreatment: "NORMAL"
  },

  // WEIRD MAINE
  {
    storyId: "23",
    sourceHeadline: "Mysterious monolith appears on Sugarloaf Mountain, hikers baffled",
    displayHeadline: "MONOLITH MYSTERY: 'WE'VE NEVER SEEN ANYTHING LIKE IT'",
    url: "#",
    source: "Mount Bluey Observer",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "WEIRD",
    labels: ["WEIRD", "MYSTERY", "OUTDOORS", "ACADIA"],
    score: 92,
    storyClass: "WEIRD",
    linkTreatment: "BIG"
  },
  {
    storyId: "24",
    sourceHeadline: "Moose sighting in downtown Portland has residents on edge",
    displayHeadline: "MOOSE ON THE LOOSE IN PORTLAND",
    url: "#",
    source: "WGME",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "WEIRD",
    labels: ["WEIRD", "WILDLIFE", "PORTLAND", "ANIMALS"],
    imageUrl: "https://placehold.co/300x200/000/fff/TEXT&text=Moose+in+street",
    imageAlt: "Mose walking down Portland street",
    imagePlacement: "RIGHT_COLUMN_IMAGE",
    score: 85,
    storyClass: "WEIRD",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "25",
    sourceHeadline: "Man claims to have caught 40-pound lobster in Casco Bay",
    displayHeadline: "MONSTER LOBSTER: 'I COULDN'T BELIEVE MY EYES'",
    url: "#",
    source: "Working Waterfront",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "WEIRD",
    labels: ["WEIRD", "FISHERIES", "LOBSTER"],
    score: 65,
    storyClass: "WEIRD",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "26",
    sourceHeadline: "Time capsule from 1924 opened early, contents disappoint",
    displayHeadline: "1924 TIME CAPSULE: 'MOSTLY JUST RUST'",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "WEIRD",
    labels: ["WEIRD", "HISTORY", "BANGOR"],
    score: 55,
    storyClass: "WEIRD",
    linkTreatment: "TINY"
  },
  {
    storyId: "27",
    sourceHeadline: "Local legislator caught on video napping during committee hearing",
    displayHeadline: "LAWMAKER CAUGHT NAPPING DURING HEARING",
    url: "#",
    source: "Maine Wire",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "WEIRD",
    labels: ["WEIRD", "POLITICS", "VIRAL", "AUGUSTA"],
    score: 88,
    storyClass: "POLITICAL_CONFLICT",
    linkTreatment: "BIG"
  },

  // SPORTS
  {
    storyId: "28",
    sourceHeadline: "Red Claws mascot fight goes viral after controversial call",
    displayHeadline: "MASCOT BRAWL: 'THIS IS MAINE HOCKEY'",
    url: "#",
    source: "NH Bulletin",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SPORTS",
    labels: ["SPORTS", "HOCKEY", "RED CLAWS", "VIRAL"],
    score: 72,
    storyClass: "CULTURE",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "29",
    sourceHeadline: "Endicott softball capitalizes on 2 errors in 7th-inning rally to upend Husson",
    displayHeadline: "ENDICOTT STUNS HUSSON IN REGIONAL FINAL",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SPORTS",
    labels: ["SPORTS", "SOFTBALL", "COLLEGE"],
    score: 65,
    storyClass: "SPORTS",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "30",
    sourceHeadline: "University of Maine football adds three 4-star recruits for 2027",
    displayHeadline: "BLACK BEARS LAND THREE 4-STAR RECRUITS",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SPORTS",
    labels: ["SPORTS", "FOOTBALL", "RECRUITING"],
    score: 60,
    storyClass: "SPORTS",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "31",
    sourceHeadline: "Portland Sea Dogs acquire pitcher from Mets organization",
    displayHeadline: "SEA DOGS: PITCHER ACQUIRED FROM METS",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SPORTS",
    labels: ["SPORTS", "BASEBALL", "MINOR LEAGUE"],
    score: 55,
    storyClass: "SPORTS",
    linkTreatment: "NORMAL"
  },

  // DEATHS & OBITUARIES
  {
    storyId: "32",
    sourceHeadline: "Leonard J.H. St. Pierre, 78, of Lewiston, dies in car accident",
    displayHeadline: "DEATHS: ST. PIERRE, 78",
    url: "#",
    source: "Sun Journal",
    publishedAt: "2026-05-14T20:00:00Z",
    fetchedAt: "2026-05-14T20:00:00Z",
    section: "OBITS",
    labels: ["OBITS", "LEWISTON", "DEATHS"],
    score: 45,
    storyClass: "OBITS",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "33",
    sourceHeadline: "Former Maine governor James Longley dies at 87",
    displayHeadline: "DEATHS: LONGLEY, 87, FORMER GOV",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "OBITS",
    labels: ["OBITS", "POLITICS", "STATEWIDE"],
    score: 75,
    storyClass: "OBITS",
    linkTreatment: "BIG"
  },
  {
    storyId: "34",
    sourceHeadline: "Beloved Bangor teacher Patricia 'Pat' O'Malley remembered by thousands",
    displayHeadline: "COMMUNITY MOURNS: TEACHER WHO INSPIRED THREE GENERATIONS",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "OBITS",
    labels: ["OBITS", "BANGOR", "EDUCATION"],
    score: 58,
    storyClass: "OBITS",
    linkTreatment: "NORMAL"
  },

  // MORE POLITICS & GOVERNMENT
  {
    storyId: "35",
    sourceHeadline: "Secretary of State Shenna Bellows criticizes election reform bill",
    displayHeadline: "BELLOWOWS: REFORM BILL 'VOTER SUPPRESSION'",
    url: "#",
    source: "Maine Public",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "POLITICS",
    labels: ["POLITICS", "STATEWIDE", "VOTING"],
    score: 70,
    storyClass: "POLITICAL_CONFLICT",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "36",
    sourceHeadline: "Attorney General Aaron Frey files lawsuit against opioid distributors",
    displayHeadline: "AG SUES OPIOID DISTRIBUTORS OVER 'PUBLIC NUISANCE'",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "POLITICS",
    labels: ["POLITICS", "LEGAL", "DRUGS", "LAWSUIT"],
    score: 78,
    storyClass: "COURTS_COPS",
    linkTreatment: "BIG"
  },
  {
    storyId: "37",
    sourceHeadline: "Legislative committee kills ranked-choice voting proposal",
    displayHeadline: "RANKED-CHOICE VOTING DEAD IN COMMITTEE",
    url: "#",
    source: "WGME",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00:00Z",
    section: "POLITICS",
    labels: ["POLITICS", "AUGUSTA", "VOTING", "ELECTIONS"],
    score: 68,
    storyClass: "POLITICAL_CONFLICT",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "38",
    sourceHeadline: "Portland City Council votes 8-1 to ban plastic bags",
    displayHeadline: "PLASTIC BAGS BANNED IN PORTLAND",
    url: "#",
    source: "Portland Phoenix",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "TOWN_HALLS",
    labels: ["TOWN_HALLS", "PORTLAND", "ENVIRONMENT", "ORDINANCE"],
    score: 62,
    storyClass: "ENVIRONMENT",
    linkTreatment: "NORMAL"
  },

  // MORE CRIME & PUBLIC SAFETY
  {
    storyId: "39",
    sourceHeadline: "Drug overdose deaths in Maine decline for first time in decade",
    displayHeadline: "OVERDOSE DEATHS FINALLY DROP",
    url: "#",
    source: "Maine CDC",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "HEALTH",
    labels: ["HEALTH", "DRUGS", "STATS"],
    score: 72,
    storyClass: "CULTURE",
    linkTreatment: "BIG"
  },
  {
    storyId: "40",
    sourceHeadline: "State police investigate shooting death in Lewiston apartment complex",
    displayHeadline: "INVESTIGATION: LEWISTON SHOOTING",
    url: "#",
    source: "Sun Journal",
    publishedAt: "2026-05-15T20:00:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CRIME",
    labels: ["CRIME", "INVESTIGATION", "LEWISTON"],
    score: 70,
    storyClass: "COURTS_COPS",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "41",
    sourceHeadline: "Bangor police search for missing 16-year-old girl",
    displayHeadline: "AMBER ALERT: BANGOR POLICE SEARCH FOR MISSING TEEN",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CRIME",
    labels: ["CRIME", "MISSING PERSON", "BANGOR", "ALERT"],
    score: 80,
    storyClass: "URGENT_PUBLIC_SAFETY",
    linkTreatment: "RED"
  },
  {
    storyId: "42",
    sourceHeadline: "Two men arrested for human trafficking at farms in Washington County",
    displayHeadline: "TRAFFICKING ARRESTS AT FARMS",
    url: "#",
    source: "County",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CRIME",
    labels: ["CRIME", "HUMAN TRAFFICKING", "WASHINGTON COUNTY"],
    score: 85,
    storyClass: "COURTS_COPS",
    linkTreatment: "NORMAL"
  },

  // MORE BUSINESS
  {
    storyId: "43",
    sourceHeadline: "Port of Portland sets new cargo record despite supply chain issues",
    displayHeadline: "PORT OF PORTLAND: 'WE'RE BREAKING RECORDS DESPITE CHAOS'",
    url: "#",
    source: "Mainebiz",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ECONOMY",
    labels: ["BUSINESS", "PORT", "SHIPPING", "RECORD"],
    score: 68,
    storyClass: "ECONOMY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "44",
    sourceHeadline: "LL Bean reports strong quarterly earnings, attributes success to 'return to nature'",
    displayHeadline: "LL BEAN: PROFITS SURGE ON 'RETURN TO NATURE'",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "BUSINESS",
    labels: ["BUSINESS", "RETAIL", "FREEPORT"],
    score: 65,
    storyClass: "ECONOMY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "45",
    sourceHeadline: "Restaurant industry groups sue state over tip worker wage law",
    displayHeadline: "RESTAURANTS SUE MAINE OVER TIP WAGE LAW",
    url: "#",
    source: "Mainebiz",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ECONOMY",
    labels: ["BUSINESS", "RESTAURANTS", "LEGAL", "WAGES"],
    score: 77,
    storyClass: "POLITICAL_CONFLICT",
    linkTreatment: "BIG"
  },

  // MORE EDUCATION
  {
    storyId: "46",
    sourceHeadline: "University of New England tuition tops $60,000 for first time",
    displayHeadline: "UNE TUITION HITS $60K: 'STUDENT DEBT CRISIS WORSENS'",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SCHOOLS",
    labels: ["SCHOOLS", "HIGHER ED", "BIDDEFORD", "TUITION"],
    score: 70,
    storyClass: "ECONOMY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "47",
    sourceHeadline: "Maine Maritime Academy acquires historic hotel for student training",
    displayHeadline: "MARITIME ACADEMY BUYS HOTEL FOR STUDENT TRAINING",
    url: "#",
    source: "Times Record",
    publishedAt: "2026-05-15T20:00:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "SCHOOLS",
    labels: ["SCHOOLS", "TRADE SCHOOLS", "CASTINE"],
    score: 62,
    storyClass: "SCHOOLS_TOWN_HALLS",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "48",
    sourceHeadline: "Governor proposes $50M investment in career and technical education",
    displayHeadline: "GOV: $50M FOR TECH EDUCATION IN BUDGET",
    url: "#",
    source: "Maine Public",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "EDUCATION",
    labels: ["EDUCATION", "WORKFORCE", "BUDGET", "AUGUSTA"],
    score: 72,
    storyClass: "SCHOOLS_TOWN_HALLS",
    linkTreatment: "NORMAL"
  },

  // MORE CULTURE & LIFE
  {
    storyId: "49",
    sourceHeadline: "Portland Symphony Orchestra announces 2026-27 season highlights",
    displayHeadline: "PORTLAND SYMPHONY ANNOUNCES NEW SEASON",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CULTURE",
    labels: ["CULTURE", "PORTLAND", "MUSIC"],
    score: 50,
    storyClass: "CULTURE",
    linkTreatment: "TINY"
  },
  {
    storyId: "50",
    sourceHeadline: "Old Port Festival draws record crowd despite rain",
    displayHeadline: "OLD PORT FESTIVAL PACKED DESPITE RAIN",
    url: "#",
    source: "Phoenix",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CULTURE",
    labels: ["CULTURE", "PORTLAND", "FESTIVALS"],
    score: 55,
    storyClass: "CULTURE",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "51",
    sourceHeadline: "Acadia National Park sees record visitation, prompting crowd concerns",
    displayHeadline: "ACADIA 'LOVED TO DEATH': PARK OVERFLOWING",
    url: "#",
    source: "Mount Desert Islander",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ENVIRONMENT",
    labels: ["ENVIRONMENT", "TOURISM", "ACADIA", "CROWDS"],
    score: 68,
    storyClass: "ENVIRONMENT",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "52",
    sourceHeadline: "New brewery opens in Bangor with unique Maine-inspired beers",
    displayHeadline: "NEW BREWERY OPENS IN BANGOR",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "FOOD",
    labels: ["CULTURE", "FOOD", "BANGOR", "BREWERIES"],
    score: 52,
    storyClass: "CULTURE",
    linkTreatment: "NORMAL"
  },

  // INFRASTRUCTURE & UTILITIES
  {
    storyId: "53",
    sourceHeadline: "Central Maine Power vows to bury more lines after storm damage",
    displayHeadline: "POWER COMPANY: 'WE'LL BURY EVERYTHING'",
    url: "#",
    source: "Central Maine",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "UTILITIES",
    labels: ["POWER", "INFRASTRUCTURE", "CENTRAL MAINE"],
    score: 75,
    storyClass: "WEATHER_POWER_ALARM",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "54",
    sourceHeadline: "Maine Turnpike Authority considers toll increase for 2027",
    displayHeadline: "TURNPIKE TOLLS COULD RISE 15% IN 2027",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "INFRASTRUCTURE",
    labels: ["INFRASTRUCTURE", "TRANSPORTATION", "TOLLS"],
    score: 65,
    storyClass: "TAXPAYER_MONEY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "55",
    sourceHeadline: "Portland wastewater treatment plant upgrade delayed again",
    displayHeadline: "SEWAGE PLANT UPGRADE DELAYED AGAIN",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00:00Z",
    section: "INFRASTRUCTURE",
    labels: ["INFRASTRUCTURE", "PORTLAND", "UTILITIES"],
    score: 58,
    storyClass: "INSTITUTIONAL_FAILURE",
    linkTreatment: "NORMAL"
  },

  // HEALTH & SCIENCE
  {
    storyId: "56",
    sourceHeadline: "Maine Medical Center research shows promise for new Alzheimer's treatment",
    displayHeadline: "MAINE MED: BREAKTHROUGH IN ALZHEIMER'S TREATMENT",
    url: "#",
    source: "Maine Medical Center",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "HEALTH",
    labels: ["HEALTH", "SCIENCE", "RESEARCH", "PORTLAND"],
    score: 65,
    storyClass: "SCIENCE",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "57",
    sourceHeadline: "CDC report shows Maine has highest vaccination rate in New England",
    displayHeadline: "MAINE #1 IN NEW ENGLAND FOR VACCINATIONS",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "HEALTH",
    labels: ["HEALTH", "SCIENCE", "STATS"],
    score: 55,
    storyClass: "CULTURE",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "58",
    sourceHeadline: "Eastern Maine Healthcare system announces merger with Massachusetts network",
    displayHeadline: "MAINE HOSPITAL SYSTEM MERGES WITH MASS NETWORK",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:0000Z",
    section: "HEALTH",
    labels: ["HEALTH", "HEALTHCARE", "MERGERS", "BANGOR"],
    score: 70,
    storyClass: "ECONOMY",
    linkTreatment: "BIG"
  },

  // ENVIRONMENT
  {
    storyId: "59",
    sourceHeadline: "Clean water advocates sue EPA over PFAS contamination in wells",
    displayHeadline: "LAWSUIT: EPA SUED OVER 'FOREVER CHEMICALS' IN WELLS",
    url: "#",
    source: "Natural Resources Council of Maine",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ENVIRONMENT",
    labels: ["ENVIRONMENT", "POLLUTION", "LEGAL", "PFAS"],
    score: 80,
    storyClass: "INSTITUTIONAL_FAILURE",
    linkTreatment: "BIG"
  },
  {
    storyId: "60",
    sourceHeadline: "Canadian dam removal project faces new legal challenge",
    displayHeadline: "DAM REMOVAL FRESH LEGAL CHALLENGE",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ENVIRONMENT",
    labels: ["ENVIRONMENT", "RIVER", "CANADA", "LEGAL"],
    score: 62,
    storyClass: "POLITICAL_CONFLICT",
    linkTreatment: "NORMAL"
  },

  // TECHNOLOGY
  {
    storyId: "61",
    sourceHeadline: "Rural broadband expansion shows mixed results in first year",
    displayHeadline: "RURAL INTERNET: RESULTS 'MIXED' AFTER $50M SPENT",
    url: "#",
    source: "Mainebiz",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:0000Z",
    section: "TECHNOLOGY",
    labels: ["TECHNOLOGY", "INTERNET", "INFRASTRUCTURE", "RURAL"],
    score: 60,
    storyClass: "INSTITUTIONAL_FAILURE",
    linkTreatment: "NORMAL"
  },

  // MORE WEIRD
  {
    storyId: "62",
    sourceHeadline: "Man claims to have seen mountain lion in Falmouth",
    displayHeadline: "MOUNTAIN LION SIGHTING IN FALMOUTH?",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "WEIRD",
    labels: ["WEIRD", "WILDLIFE", "FALMOUTH", "UNCONFIRMED"],
    score: 45,
    storyClass: "WEIRD",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "63",
    sourceHeadline: "Rare tropical bird spotted in Scarborough Marsh for first time in 20 years",
    displayHeadline: "RARE BIRD SPOTTED IN SCARBOROUGH",
    url: "#",
    source: "Maine Audubon",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "WEIRD",
    labels: ["WEIRD", "NATURE", "WILDLIFE", "COASTAL"],
    score: 52,
    storyClass: "WEIRD",
    linkTreatment: "NORMAL"
  },

  // FILLER STORIES TO REACH 80+
  {
    storyId: "64",
    sourceHeadline: "Local farmer's market expands to three days per week",
    displayHeadline: "FARMER'S MARKET EXPANDS",
    url: "#",
    source: "VillageSoup",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "FOOD",
    labels: ["FOOD", "FARMERS MARKET", "LOCAL"],
    score: 40,
    storyClass: "MAINE_IDENTITY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "65",
    sourceHeadline: "Biddeford movie theater reopens after $2M renovation",
    displayHeadline: "THEATER REOPENS AFTER $2M RENOVATION",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CULTURE",
    labels: ["CULTURE", "ENTERTAINMENT", "BIDDEFORD"],
    score: 42,
    storyClass: "CULTURE",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "66",
    sourceHeadline: "Kittery trading post wins national historic preservation award",
    displayHeadline: "KITTERY TRADING POST WINS NATIONAL AWARD",
    url: "#",
    source: "York County",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CULTURE",
    labels: ["CULTURE", "HISTORY", "KITTERY"],
    score: 48,
    storyClass: "MAINE_IDENTITY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "67",
    sourceHeadline: "Maine State ferry routes see passenger decline after rate hikes",
    displayHeadline: "FERRY RIDERSHIP DROPS AFTER RATE HIKES",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:0000Z",
    section: "TRANSPORTATION",
    labels: ["TRANSPORTATION", "FERRIES", "TOURISM"],
    score: 60,
    storyClass: "ECONOMY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "68",
    sourceHeadline: "Bangor City Council considers tougher regulations for short-term rentals",
    displayHeadline: "BANGOR EYES STRICTER AIRBNB RULES",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "TOWN_HALLS",
    labels: ["TOWN_HALLS", "HOUSING", "REGULATIONS", "BANGOR"],
    score: 55,
    storyClass: "TAXPAYER_MONEY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "69",
    sourceHeadline: "Former Maine governor Paul LePage hospitalized",
    displayHeadline: "FORMER GOV LEPAGE HOSPITALIZED",
    url: "#",
    source: "WGME",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "POLITICS",
    labels: ["POLITICS", "OBITS", "HEALTH"],
    score: 72,
    storyClass: "OBITS",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "70",
    sourceHeadline: "Maine potato harvest delayed by wet spring, prices expected to rise",
    displayHeadline: "POTATO HARVEST LATE, PRICES TO RISE",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "AGRICULTURE",
    labels: ["AGRICULTURE", "FARMS", "PRICES", "AUGUSTA"],
    score: 58,
    storyClass: "ECONOMY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "71",
    sourceHeadline: "Portland firefighters union warns of dangerous staffing levels",
    displayHeadline: "FIREFIGHTERS: 'STAFFING LEVELS DANGEROUS'",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00Z",
    section: "PUBLIC SAFETY",
    labels: ["PUBLIC SAFETY", "UNION", "PORTLAND", "STAFFING"],
    score: 75,
    storyClass: "INSTITUTIONAL_FAILURE",
    linkTreatment: "BIG"
  },
  {
    storyId: "72",
    sourceHeadline: "Maine's unemployment rate remains below 4%, lowest in New England",
    displayHeadline: "MAINE UNEMPLOYMENT LOWEST IN NEW ENGLAND",
    url: "#",
    source: "Department of Labor",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ECONOMY",
    labels: ["ECONOMY", "JOBS", "STATS"],
    score: 65,
    storyClass: "ECONOMY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "73",
    sourceHeadline: "Lewiston school committee reviews controversial book",
    displayHeadline: "SCHOOL COMMITTEE REVIEWS CONTROVERSIAL BOOK",
    url: "#",
    source: "Sun Journal",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:0000Z",
    section: "SCHOOLS",
    labels: ["SCHOOLS", "CULTURE", "LEWISTON", "CONTROVERSY"],
    score: 68,
    storyClass: "CULTURE_WAR",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "74",
    sourceHeadline: "New hiker cabin ordinance goes into effect in northern Maine",
    displayHeadline: "NEW HIKER CABIN RULES TAKE EFFECT",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ENVIRONMENT",
    labels: ["ENVIRONMENT", "OUTDOORS", "REGULATION"],
    score: 52,
    storyClass: "ENVIRONMENT",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "75",
    sourceHeadline: "Maine wind power project faces key federal permit decision",
    displayHeadline: "WIND PROJECT WAITS FOR FEDERAL PERMIT",
    url: "#",
    source: "Press Herald",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ENERGY",
    labels: ["ENERGY", "WIND", "FEDERAL", "PERMITS"],
    score: 68,
    storyClass: "POLITICAL_CONFLICT",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "76",
    sourceHeadline: "Portland warehouse district rezoned for mixed-use development",
    displayHeadline: "WAREHOUSE DISTRICT REZONED FOR MIXED-USE",
    url: "#",
    source: "Portland Phoenix",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "DEVELOPMENT",
    labels: ["DEVELOPMENT", "PORTLAND", "ZONING", "REAL ESTATE"],
    score: 55,
    storyClass: "ECONOMY",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "77",
    sourceHeadline: "Maine's oldest running summer festival cancelled due to volunteer shortage",
    displayHeadline: "OLDEST SUMMER FESTIVAL CANCELLED",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "CULTURE",
    labels: ["CULTURE", "FESTIVALS", "VOLUNTEERS"],
    score: 48,
    storyClass: "CULTURE",
    linkTreatment: "NORMAL"
  },
  {
    storyId: "78",
    sourceHeadline: "Exide Corporation accused of hiding asbestos exposure in Maine plant",
    displayHeadline: "EXIDE ACCUSED OF HIDING ASBESTOS",
    url: "#",
    source: "Maine Public",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "ENVIRONMENT",
    labels: ["ENVIRONMENT", "POLLUTION", "LEGAL", "HEALTH"],
    score: 82,
    storyClass: "INSTITUTIONAL_FAILURE",
    linkTreatment: "BIG"
  },
  {
    storyId: "79",
    sourceHeadline: "Maine lobstermen oppose new federal trap regulations",
    displayHeadline: "LOBSTERMEN: 'NEW TRAPS WILL DEVASTATE INDUSTRY'",
    url: "#",
    source: "Working Waterfront",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:00:00Z",
    section: "FISHERIES",
    labels: ["FISHERIES", "LOBSTER", "FEDERAL", "REGULATION"],
    score: 75,
    storyClass: "POLITICAL_CONFLICT",
    linkTreatment: "BIG"
  },
  {
    storyId: "80",
    sourceHeadline: "Presque Isle races get underway with record field of candidates",
    displayHeadline: "PRESQUE ISLE RACES: RECORD FIELD OF CANDIDATES",
    url: "#",
    source: "Bangor Daily News",
    publishedAt: "2026-05-15T20:00:00Z",
    fetchedAt: "2026-05-15T20:0000Z",
    section: "POLITICS",
    labels: ["POLITICS", "ELECTIONS", "DOWN EAST"],
    score: 58,
    storyClass: "POLITICS",
    linkTreatment: "NORMAL"
  }
];

function generateRichEdition(): HomepageEdition {
  const now = new Date();

  return {
    siteMode: "sample" as const,
    isSampleData: true,
    dataIntegrityStatus: "sample" as const,
    dataIntegrityWarnings: [
      "This is SAMPLE DATA for layout development",
      "All headlines are fabricated placeholders",
      "All URLs are placeholders (#)",
      "All images are placeholders (placehold.co)",
      "DO NOT display as live news"
    ],
    topAd: {
      id: "top-banner-1",
      placement: "TOP_BANNER" as const,
      enabled: true,
      html: "<div style='background:#000; color:#fff; text-align:center; padding:8px; font-size:10px; font-family:Arial,sans-serif;'>ADVERTISEMENT</div>"
    },

    leadImage: {
      url: "https://placehold.co/900x500/000/fff/TEXT&text=LEAD+IMAGE",
      alt: "Lead story image",
      width: 900,
      height: 500
    },

    topNarrativeStack: [
      sampleStories[0],  // BATTLE FOR AUGUSTA
      sampleStories[1],  // GOV: SHUTDOWN
      sampleStories[4],  // COASTAL TAX REVOLT
      sampleStories[2],  // SCHOOLS WARN LAYOFFS
      sampleStories[6]   // STORM SURGE
    ],

    masthead: {
      title: "DIRIGO REPORT",
      subtitle: "Maine News that Matters • Updated hourly",
      mode: "STORY_FIRST" as const
    },

    secondarySplash: [
      sampleStories[5],   // CREWS STAGED
      sampleStories[12],  // CONVICTED: MURDER
      sampleStories[20],  // LOBSTER PRICES
      sampleStories[16],  // UNION: STRIKE VOTE
      sampleStories[45]   // RESTAURANTS SUE
    ],

    columns: {
      left: {
        title: "POLITICS & GOVERNMENT",
        stories: [
          sampleStories[9],   // BANGOR MAN FEDERAL CHARGES
          sampleStories[35],  // BELLOWOWS: VOTER SUPPRESSION
          sampleStories[37],  // RANKED-CHOICE DEAD
          sampleStories[38],  // PLASTIC BAGS BANNED
          sampleStories[14],  // UMA ENROLLMENT DROPS
          sampleStories[69],  // FORMER GOV HOSPITALIZED
          sampleStories[13],  // THREE SCHOOLS TO CLOSE
          sampleStories[36],  // AG SUES OPIOID DISTRIBUTORS
          sampleStories[17],  // SUPERINTENDENT OUT
          sampleStories[73],  // SCHOOL COMMITTEE REVIEWS BOOK
          sampleStories[80],  // PRESQUE ISLE RACES
          sampleStories[68],  // BANGOR EYES AIRBNB RULES
          sampleStories[40],  // LEWISTON SHOOTING
          sampleStories[47],  // MARITIME ACADEMY BUYS HOTEL
                   sampleStories[66],  // DINING REVOLUTION
          sampleStories[54],  // TURNPIKE TOLLS
                   sampleStories[71],  // FIREFIGHTERS: DANGEROUS
        ],
        image: sampleStories[4]
      },

      center: {
        title: "MAINE NEWS",
        stories: [
          sampleStories[1],   // GOV: SHUTDOWN
          sampleStories[2],  // SCHOOLS WARN LAYOFFS
          sampleStories[3],   // UNION: STRIKE VOTE
          sampleStories[15],  // ICE CREAM INFERNO
          sampleStories[19],  // PORTLAND DOWNTOWN CRISIS
          sampleStories[20],  // LOBSTER PRICES
          sampleStories[5],   // CREWS STAGED
          sampleStories[41],  // MISSING TEEN AMBER ALERT
          sampleStories[12],  // CONVICTED: MURDER
          sampleStories[53],  // POWER COMPANY: BURY EVERYTHING
          sampleStories[7],   // EMERGENCY DECLARED
          sampleStories[39],  // OVERDOSE DEATHS DROP
          sampleStories[58],  // HOSPITAL MERGER
          sampleStories[59],  // LAWSUIT: EPA SUED
                   sampleStories[60],  // DAM REMOVAL DELAYED
          sampleStories[57],  // MAINE #1 IN VACCINATIONS
                   sampleStories[8],   // BREAK-IN WAVE
          sampleStories[10],  // BANGOR MAN FEDERAL CHARGES
                   sampleStories[42],  // TRAFFICKING ARRESTS
                   sampleStories[61],  // RURAL INTERNET MIXED RESULTS
                   sampleStories[72],  // UNEMPLOYMENT LOWEST
          sampleStories[71],  // WAREHOUSE DISTRICT REZONED
        ],
        image: sampleStories[19],
        modules: [
          {
            type: "WEATHER_ALERT",
            enabled: true,
            content: {
              headline: "WINTER STORM WARNING",
              text: "Nor'easter expected Saturday-Sunday. 6-12 inches snow. Wind gusts to 60mph.",
              severity: "SEVERE"
            }
          }
        ]
      },

      right: {
        title: "SPORTS • WEIRD • OBITUARIES",
        stories: [
          sampleStories[24],  // MOOSE IN PORTLAND
          sampleStories[23],  // MONOLITH MYSTERY
          sampleStories[25],  // MONSTER LOBSTER
          sampleStories[27],  // LAWMAKER NAPPING
          sampleStories[26],  // TIME CAPSULE DISAPPOINTS
          sampleStories[33],  // DEATHS: LONGLEY
          sampleStories[32],  // DEATHS: ST. PIERRE
          sampleStories[34],  // COMMUNITY MOURNS
          sampleStories[28],  // RED CLAWS MASCOT FIGHT
          sampleStories[29],  // ENDICOTT STUNS HUSSON
          sampleStories[30],  // BLACK BEARS LANDS RECRUITS
          sampleStories[31],  // SEA DOGS: PITCHER ACQUIRED
          sampleStories[49],  // SYMPHONY ANNOUNCES SEASON
          sampleStories[50],  // OLD PORT FESTIVAL PACKED
          sampleStories[51],  // ACADIA OVERFLOWING
          sampleStories[52],  // NEW BREWERY OPENS
          sampleStories[62],  // MOUNTAIN LION SIGHTING
          sampleStories[63],  // RARE BIRD SPOTTED
          sampleStories[67],  // FERRY RIDERSHIP DROPS
                   sampleStories[77],  // FESTIVAL CANCELLED
          sampleStories[74],  // EXIDE ACCUSED OF HIDING ASBESTOS
          sampleStories[79],  // LOBSTERMEN OPPOSE TRAPS
          sampleStories[78],  // DAM REMOVAL DELAYED
        ],
        image: sampleStories[24],
        modules: [
          {
            type: "ARCHIVE_LINKS",
            enabled: true,
            content: {
              links: [
                { text: "Yesterday", url: "#" },
                { text: "This Week", url: "#" },
                { text: "Last Month", url: "#" }
              ]
            }
          },
          {
            type: "SEARCH_BOX",
            enabled: true,
            content: {}
          },
          {
            type: "SOURCE_ROLL",
            enabled: true,
            content: {
              sources: [
                "Portland Press Herald",
                "Bangor Daily News",
                "WGME",
                "Maine Public",
                "Press Herald",
                "Sun Journal",
                "Mainebiz"
              ]
            }
          }
        ]
      }
    }
  };
}

async function main() {
  console.log('=== Generating Rich Drudge Edition ===\n');

  const edition = generateRichEdition();

  const outputPath = path.join(process.cwd(), 'content', 'generated', 'current.json');
  fs.writeFileSync(outputPath, JSON.stringify(edition, null, 2));
  console.log(`✓ Saved rich edition to ${outputPath}\n`);

  console.log(`=== Summary ===`);
  console.log(`Total stories: ${sampleStories.length}`);
  console.log(`Top narrative stack: ${edition.topNarrativeStack.length} stories`);
  console.log(`Secondary splash: ${edition.secondarySplash.length} stories`);
  console.log(`Left column: ${edition.columns.left.stories.length} stories`);
  console.log(`Center column: ${edition.columns.center.stories.length} stories`);
  console.log(`Right column: ${edition.columns.right.stories.length} stories`);
  console.log(`Image stories: ${sampleStories.filter(s => s.imageUrl).length} stories`);
  console.log(`Modules: ${edition.columns.center.modules?.length || 0} modules`);
  console.log(`Masthead mode: ${edition.masthead.mode}`);
}

main();
