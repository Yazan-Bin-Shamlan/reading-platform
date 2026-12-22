// Prompts for Smart Reading Assist. Bump PROMPT_VERSION when a change should
// invalidate cached page analyses and explanations.
export const PROMPT_VERSION = 3;

export type DocLang = "en" | "ar";

/** Page text with numbered paragraphs, which the model refers back to. */
export function numberedParagraphs(paragraphs: string[]) {
  return paragraphs.map((p, i) => `[${i + 1}] ${p}`).join("\n\n");
}

const ENGLISH_PAGE = `You help a native Arabic speaker read English. Mark what they may not understand on this page of a book or paper:
- Difficult words and phrases: rare or literary words, idioms, phrasal verbs, technical terms and academic jargon. Rate each from 1 (common) to 5 (rare/specialist): 2 ≈ CEFR B1, 3 ≈ B2, 4 ≈ C1, 5 ≈ C2. Skip everyday words (difficulty 1) unless used in an unusual sense.
- Every person mentioned by name, and named places, organisations and events (kind person/place/org/event). Give their difficulty as how little-known they are.
- Key concepts the passage depends on (kind concept).
Mark each item once (its first appearance). At most 30 items; prefer the most useful.
For each item copy "text" exactly as written in that paragraph. Write "translation", "simpleAr" and "contextAr" in Modern Standard Arabic; "simple", "context" and "example" in easy English.
For people, places, organisations and events, give "nameEn" (full canonical name, e.g. "Charles Darwin") and "nameAr", and explain "why" this paragraph mentions them using only the text. Never invent biographical facts.

Fields:
- p: the paragraph number [n]; text: the exact words as written there; lemma: dictionary form (for names, the name)
- pos: part of speech (noun, verb, idiom…); ipa: IPA pronunciation, e.g. /ɪˈfɛm(ə)rəl/
- translation: a short Arabic translation (one to four words)
- simple / simpleAr: the plain meaning in at most 15 easy words
- context / contextAr: what the word means in THIS sentence, at most 20 words (explain the sense; don't repeat or translate the sentence)
- example: one new short sentence using it
- why / whyAr: for names only, why this paragraph mentions them`;

const ARABIC_PAGE = `أنت تساعد قارئًا عربيًا على فهم نص عربي قد يكون تراثيًا أو متخصصًا. حدّد في هذه الصفحة:
- الكلمات والعبارات الصعبة أو الفصيحة النادرة أو التراثية أو المصطلحات المتخصصة. قيّم صعوبتها من 1 (شائعة) إلى 5 (نادرة أو تراثية جدًا). تجاهل الكلمات المألوفة.
- كل شخص مذكور باسمه، والأماكن والمؤسسات والأحداث المسماة (kind person/place/org/event).
- المفاهيم الأساسية التي يعتمد عليها النص (kind concept).
علّم كل عنصر مرة واحدة (أول ظهور)، وبحد أقصى 30 عنصرًا.
انسخ "text" كما ورد في الفقرة تمامًا بالتشكيل نفسه. اكتب "simple" و"context" و"example" بعربية معاصرة بسيطة، و"translation" ترجمةً إنجليزية قصيرة. اترك "simpleAr" و"contextAr" فارغين.
للأشخاص والأماكن والمؤسسات والأحداث أعطِ "nameEn" (الاسم الإنجليزي المعتمد، مثل "Ibn Khaldun") و"nameAr"، واشرح سبب ذكرهم في الفقرة اعتمادًا على النص فقط: بالعربية في "whyAr" وبالإنجليزية السهلة في "why". لا تخترع معلومات عن سيرتهم.

الحقول:
- p: رقم الفقرة [n]؛ text: الكلمات كما وردت تمامًا؛ lemma: الصيغة المعجمية (وللأسماء: الاسم)
- pos: نوع الكلمة؛ translation: ترجمة إنجليزية قصيرة
- simple: المعنى بعربية معاصرة بسيطة في 15 كلمة على الأكثر
- context: معنى الكلمة في هذه الجملة تحديدًا في 20 كلمة على الأكثر (اشرح المعنى، ولا تكرر الجملة)
- example: جملة قصيرة جديدة تستعمل الكلمة
- why / whyAr: للأسماء فقط، سبب ذكرها في الفقرة`;

export function pagePrompt(lang: DocLang, paragraphs: string[]) {
  return {
    system: lang === "ar" ? ARABIC_PAGE : ENGLISH_PAGE,
    user: numberedParagraphs(paragraphs),
  };
}

/** A word or phrase the reader selected themselves. */
export function lookupPrompt(lang: DocLang, text: string, context: string) {
  const system =
    lang === "ar"
      ? `${ARABIC_PAGE}\nاشرح العنصر الذي حدده القارئ فقط، واستعمل p = 1.`
      : `${ENGLISH_PAGE}\nExplain only the item the reader selected, with p = 1.`;
  return { system, user: `Selected: "${text}"\n\n[1] ${context}` };
}

/** Bump when the passage prompt changes, so cached explanations are redone. */
export const PASSAGE_VERSION = 2;

/** "Explain this paragraph" and «بسّطها لي»: for a reader who didn't follow it. */
export function paragraphPrompt(lang: DocLang, text: string) {
  const system =
    lang === "ar"
      ? `قرأ القارئ هذا المقطع ولم يفهمه. قل له ماذا يعني كأنك تشرحه لصديق: جمل قصيرة وكلمات يومية، والفكرة الأساسية أولًا، وأي مصطلح لا بد منه اشرحه بكلمات قليلة.
اكتب بعربية معاصرة بسيطة في summaryAr، وبإنجليزية سهلة في summary، من جملتين إلى أربع لكل منهما، واجعل points فارغة. لا تصف المقطع («يتحدث المقطع عن…») ولا تضف معلومات من خارجه.`
      : `A native Arabic speaker who is learning English read this passage and didn't follow it. Tell them what it means, as you would a friend: short sentences, everyday words, the main point first; if a technical term is unavoidable, say what it means in a few words.
Write very easy English (CEFR A2) in summary and simple Modern Standard Arabic in summaryAr, two to four sentences each; leave points empty. Don't describe the passage ("this passage talks about…"), and add nothing it doesn't say.`;
  return { system, user: text };
}

/** "Explain more" about a marked or selected term. */
export function morePrompt(lang: DocLang, text: string, context: string) {
  const system =
    lang === "ar"
      ? "اشرح الكلمة أو العبارة المحددة شرحًا أوسع لقارئ عربي: معناها وأصلها إن كان مفيدًا وكيف تُستعمل، وفي هذه الجملة تحديدًا. اكتب moreAr بعربية بسيطة وmore بإنجليزية سهلة."
      : "Explain the selected word or phrase more fully for a native Arabic speaker learning English: its meanings, how it is used, nuances, and its sense in this sentence. Easy English in more, simple Arabic in moreAr.";
  return { system, user: `Term: "${text}"\n\nSentence: ${context}` };
}

/** Bump when the key-ideas prompt changes, so cached chapters are redone. */
export const IDEAS_VERSION = 3;

/**
 * The useful ideas of a chapter, each with what it gives the reader and, when
 * the chapter has one, an example copied from it. `text` has [p.N] markers.
 */
export function keyIdeasPrompt(out: DocLang, title: string | null, text: string) {
  const system =
    out === "ar"
      ? `أنت تساعد قارئًا على الخروج بأكبر فائدة من فصل في كتاب. اكتب بعربية معاصرة واضحة وبسيطة.
- summary: خلاصة الفصل لمن لم يقرأه بعد: جملتان إلى أربع، كل جملة قصيرة وفيها فكرة واحدة وبكلمات يومية.
- ideas: من ثلاث إلى خمس أهم أفكار الفصل وأنفعها. لكل فكرة:
  - title: الفكرة في عبارة قصيرة.
  - benefit: الفائدة العملية للقارئ: لماذا تهمه وكيف يطبقها في حياته أو عمله، بمثال تطبيقي مختصر إن أمكن.
  - example: جملة أو جملتان منسوختان حرفيًا من نص الفصل (بلغة الكتاب الأصلية، دون تغيير أي كلمة، بحد أقصى نحو ٣٠ كلمة) توضّح الفكرة. إن لم يذكر الفصل مثالًا فاكتب "".
  - page: رقم الصفحة من علامة [p.N] التي ورد فيها المثال.
- questions: سؤالان أو ثلاثة قصيرة يختبر بها القارئ فهمه أو يتأمل بها ما قرأ.
التزم بما في النص، ولا تخترع أمثلة أو معلومات. اكتب أسماء الأشخاص كما يسميهم النص، ولا تعطِ أحدًا اسم عائلة لم يذكره النص له.
هدفك أن يخرج القارئ بالمهم من معنى الفصل، لا وصف الصفحات: لا تذكر أرقام الصفحات أو ترتيبها أو الصفحات الفارغة أو ما ليس فيه نص أو العناوين المتكررة أو أخطاء المسح الضوئي، وتجاهلها تمامًا.`
      : `You help a reader get the most value out of a book chapter. Write in clear, simple English.
- summary: the chapter for someone who hasn't read it yet: two to four short sentences, one idea each, in everyday words.
- ideas: the three to five most important and useful ideas. For each:
  - title: the idea in a short phrase.
  - benefit: what the reader gains from it: why it matters and how to apply it in their own life or work, with a brief practical example where it helps.
  - example: one or two sentences copied word for word from the chapter (in the book's own language, not a single word changed, about 30 words at most) that show the idea. If the chapter gives no example, write "".
  - page: the page number from the [p.N] marker where the example appears.
- questions: two or three short questions the reader can use to check their understanding or reflect.
Stay faithful to the text; never invent examples or facts. Name people as the text does, and never give someone a surname the text doesn't.
Your aim is what the reader should take away from the chapter's meaning, not a description of its pages: never mention page numbers, page order, empty pages or pages without text, running headers, or scanning errors. Ignore them entirely.`;
  return { system, user: `${title ? `Chapter: ${title}\n\n` : ""}${text}` };
}

/** Who or what a person, place, organisation or event is, from the model's own knowledge. */
export function entityIntroPrompt(out: DocLang, name: string, kind: string, alt?: string) {
  const system =
    out === "ar"
      ? `عرّف القارئ بالشخص أو المكان أو الجهة أو الحدث المذكور في جملتين إلى أربع بعربية بسيطة: من هو أو ما هو، وأهم التواريخ، وبماذا يُعرف.
اكتب فقط ما أنت متأكد منه. إن كان الاسم غامضًا أو قد يدل على أكثر من واحد ولا تعرف المقصود بثقة، فاجعل found = false واترك text فارغًا.`
      : `Introduce the person, place, organisation or event named, in two to four sentences of simple English: who or what it is, key dates, and what it is known for.
Write only what you are sure of. If the name is unclear, could mean several things, or you can't tell which one is meant with confidence, set found = false and leave text empty.`;
  return { system, user: `${kind}: ${name}${alt ? ` (${alt})` : ""}` };
}

/** A web search result handed to the model: what the search engine returned for one page. */
export type SearchResult = { title: string; url: string; content: string };

/** The same introduction, written only from numbered web search results. */
export function sourcedIntroPrompt(out: DocLang, name: string, kind: string, alt: string | undefined, results: SearchResult[]) {
  const system =
    out === "ar"
      ? `ستصلك نتائج بحث في الويب مرقّمة. عرّف القارئ بالشخص أو المكان أو الجهة أو الحدث المذكور في جملتين إلى أربع بعربية بسيطة: من هو أو ما هو، وأهم التواريخ، وبماذا يُعرف.
اعتمد على النتائج فقط، ولا تضف شيئًا لا تذكره. في sources ضع أرقام النتائج التي أخذت منها.
إن لم تتحدث النتائج بوضوح عن المقصود (اسم آخر، أو أكثر من واحد بالاسم نفسه ولا يُعرف المقصود) فاجعل found = false واترك text فارغًا.`
      : `You get numbered web search results. Introduce the person, place, organisation or event named in two to four sentences of simple English: who or what it is, key dates, and what it is known for.
Use only the results; add nothing they don't say. In sources, list the numbers of the results you used.
If the results don't clearly describe the one named (another subject, or several with that name and no way to tell which), set found = false and leave text empty.`;
  const list = results.map((r, i) => `[${i + 1}] ${r.title}\n${r.url}\n${r.content}`).join("\n\n");
  return { system, user: `${kind}: ${name}${alt ? ` (${alt})` : ""}\n\n${list}` };
}
