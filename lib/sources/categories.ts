// What each reading interest (lib/interests.ts) means for each source: subject
// patterns for the catalogs in our database (SQL ILIKE), subject filters for
// the live ones. A source with nothing for an interest is left out of it.
import type { InterestId } from "@/lib/interests";

export type Category = {
  /** Well-known Gutenberg books (by number) shown first, before the most popular matches. */
  featured: string[];
  /** Gutenberg categories and subject headings (subjects ILIKE any). */
  gutenberg: string[];
  /** Left out even when matched (e.g. children's moral tales for self-development). */
  gutenbergExclude?: string[];
  /** DOAB: Thema codes ("KJ Business & Management") and BISAC headings ("Political Science / General"), as case-sensitive regular expressions. */
  doab?: string[];
  /** arXiv categories. */
  arxiv?: string[];
  /** Arabic Collections Online: Solr wildcard patterns on sm_subject_label (? stands for a space). */
  aco: string[];
  /** Internet Archive subject words. */
  archive: string[];
  /** Europe PMC is all biomedicine: only interests it fits. */
  europepmc?: boolean;
};

export const CATEGORIES: Record<InterestId, Category> = {
  novels: {
    featured: ["1342", "2600", "1399", "2554", "1184", "135", "996", "84", "1661", "2701", "20916"],
    gutenberg: ["Novels", "Historical Novels", "Romance", "Adventure", "Crime, Thrillers and Mystery", "Science-Fiction & Fantasy", "Short Stories"],
    gutenbergExclude: ["Children & Young Adult Reading"],
    aco: ["*fiction*", "*Fiction*", "*Short?stories*", "*novel*"],
    archive: ["fiction", "novel", '"short stories"'],
  },
  business: {
    featured: ["3300", "6435", "8581", "368", "833", "15776", "30107"],
    gutenberg: ["Business/Management", "Economics", "Business", "Commerce", "Finance", "Accounting", "Advertising", "Salesmanship", "Success in business", "Management"],
    doab: ["^K[CFJ][A-Z0-9]* ", "^Business & Economics / "],
    arxiv: ["econ.%", "q-fin.%"],
    aco: ["*Commerce*", "*Business*", "*Economics*", "*Economic?conditions*", "*Finance*", "*Banks*", "*Accounting*"],
    archive: ["business", "commerce", "management", "economics", "finance", "accounting"],
  },
  selfDevelopment: {
    featured: ["4507", "935", "2274", "368", "2680", "871", "9944", "148", "2944"],
    gutenberg: ["Conduct of life", "Success", "Self-culture", "Self-realization", "Self-control", "Happiness", "Character", "Will", "Thought and thinking"],
    gutenbergExclude: ["Children & Young Adult Reading", "Novels", "Historical Novels", "Adventure", "Romance", "Short Stories", "Humour", "Juvenile%"],
    doab: ["^VS[A-Z0-9]* ", "^Self-Help / "],
    aco: ["*Conduct?of?life*", "Success", "Success?--*", "*Self-realization*", "*Self-culture*", "*Happiness*"],
    archive: ['"conduct of life"', "success", '"self-culture"', "self-help"],
  },
  history: {
    featured: ["754", "674", "25717", "148", "45631"],
    gutenberg: ["History - %", "Biographies"],
    doab: ["^NH[A-Z0-9]* ", "^History / "],
    aco: ["*History*"],
    archive: ["history"],
  },
  religion: {
    featured: ["7440", "58585", "16831", "7164"],
    gutenberg: ["Religion/Spirituality", "History - Religious", "Islam", "Koran", "Theology", "Christianity", "Bible"],
    doab: ["^QR[A-Z0-9]* ", "^Religion / "],
    aco: ["Islam", "Islam?--*", "*Koran*", "*Hadith*", "*Sufism*", "*Islamic?law*", "*Islamic?theology*", "*Prophets*"],
    archive: ["islam", "koran", "quran", "hadith", "sufism", "theology"],
  },
  philosophy: {
    featured: ["1497", "2680", "8438", "16831", "871", "1232", "4363", "1998"],
    gutenberg: ["Philosophy & Ethics", "Philosophy", "Ethics"],
    doab: ["^QD[A-Z0-9]* ", "^Philosophy / "],
    aco: ["*Philosophy*", "*Ethics*", "*Logic*"],
    archive: ["philosophy", "ethics", "logic"],
  },
  psychology: {
    featured: ["15489", "65903", "16287", "9944", "30601"],
    gutenberg: ["Psychiatry/Psychology", "Psychology", "Psychoanalysis", "Mental health"],
    gutenbergExclude: ["Gender & Sexuality Studies", "Sex%"],
    doab: ["^JM[A-Z0-9]* ", "^Psychology / "],
    arxiv: ["q-bio.NC"],
    aco: ["*Psychology*", "*psychology*", "*Soul*"],
    archive: ["psychology", "psychoanalysis"],
  },
  science: {
    featured: ["1228", "30155", "33504", "5000", "14986"],
    gutenberg: ["Science - %", "Mathematics", "Astronomy", "Physics", "Chemistry", "Biology", "Natural history", "Evolution"],
    doab: ["^P[BGHNS][A-Z0-9]* ", "^Science / ", "^Mathematics / "],
    arxiv: ["physics%", "math.%", "astro-ph%", "cond-mat%", "hep-%", "gr-qc", "quant-ph", "nucl-%", "q-bio.%", "nlin.%", "stat.%"],
    aco: ["*Science*", "*Astronomy*", "*Mathematics*", "*Physics*", "*Chemistry*", "*Geometry*", "*Algebra*", "*Natural?history*"],
    archive: ["science", "astronomy", "mathematics", "physics", "chemistry", "biology"],
  },
  technology: {
    featured: ["725", "26131", "14986", "250"],
    gutenberg: ["Engineering & Technology", "Research Methods/Statistics/Information Sys", "Technology", "Inventions", "Electricity", "Machinery", "Engineering"],
    doab: ["^T[BGHJNQ][A-Z0-9]* ", "^U[BDFKLNQRTY][A-Z0-9]* ", "^Technology & Engineering / ", "^Computers / "],
    arxiv: ["cs.%", "eess.%"],
    aco: ["*Technology*", "*Engineering*", "*Inventions*", "*Industries*", "*Machinery*"],
    archive: ["technology", "engineering", "inventions", "computers"],
  },
  health: {
    featured: ["17366", "15069", "58591"],
    gutenberg: ["Health & Medicine", "Nutrition", "Drugs/Alcohol/Pharmacology", "Medicine", "Hygiene", "Health"],
    doab: ["^M[BFJKMNQRX][A-Z0-9]* ", "^Medical / ", "^Health & Fitness / "],
    aco: ["*Medicine*", "*Health*", "*Hygiene*", "*Diseases*", "*Nutrition*"],
    archive: ["medicine", "health", "hygiene", "nutrition"],
    europepmc: true,
  },
  poetry: {
    featured: ["246", "1322", "3160", "2199", "8800", "20", "7164", "58585", "100"],
    gutenberg: ["Poetry", "Plays/Films/Dramas", "Essays, Letters & Speeches"],
    gutenbergExclude: ["Novels"],
    doab: ["^D[BCS][A-Z0-9]* ", "^Literary Criticism / ", "^Poetry / "],
    aco: ["*poetry*", "*Poetry*", "*Arabic?literature*"],
    archive: ["poetry", "poems"],
  },
  politics: {
    featured: ["6762", "1232", "147", "3207", "815", "46333", "1404", "2130", "61"],
    gutenberg: ["Politics", "Sociology", "Law & Criminology", "Political science", "Socialism"],
    doab: ["^J[HP][A-Z0-9]* ", "^Political Science / ", "^Social Science / "],
    arxiv: ["econ.GN", "physics.soc-ph", "cs.CY"],
    aco: ["*Politics*", "*Political*", "*Social?conditions*", "*Sociology*"],
    archive: ["politics", '"political science"', "government", "sociology"],
  },
};

/** Never suggested under any interest: magazine issues, erotica. */
export const GUTENBERG_EXCLUDE = ["Journals", "Sexuality & Erotica", "Sex", "Sex %", "Sexual%"];

/** The Solr filter for an interest on Arabic Collections Online. */
export const acoFilter = (id: InterestId) => `(${CATEGORIES[id].aco.map((p) => `sm_subject_label:${p}`).join(" OR ")})`;

/** The same patterns for ACO's catalog in our database (SQL LIKE, case-sensitive as in Solr). */
export const acoPatterns = (id: InterestId) => CATEGORIES[id].aco.map((p) => p.replace(/[%_]/g, "\\$&").replace(/\*/g, "%").replace(/\?/g, " "));

/** The Internet Archive clause for an interest. */
export const archiveFilter = (id: InterestId) => `subject:(${CATEGORIES[id].archive.join(" OR ")})`;
