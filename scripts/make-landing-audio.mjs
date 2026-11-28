// Records the landing page's preview words once, so visitors hear an AI voice
// without an account and without using the daily AI allowance. The clips go to
// public/landing/audio/<lang>-<id>.m4a (AAC, made with macOS afconvert).
//   node scripts/make-landing-audio.mjs   (GEMINI_API_KEY from .env.local; LANDING_VOICE picks the voice)
// Run it again after changing the words in components/landing/preview-pages.json.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { config } from "dotenv";
import { GoogleGenAI } from "@google/genai";

config({ path: [".env.local", ".env"], quiet: true });
const pages = JSON.parse(readFileSync(resolve("components/landing/preview-pages.json"), "utf8"));
const out = resolve("public/landing/audio");
mkdirSync(out, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), "qiraa-audio-"));

/** Gemini's speech model, the same call and voice as the app's AI voice (lib/ai/gemini.ts). */
async function gemini(text) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta" } });
  const res = await ai.interactions.create(
    {
      model: process.env.GEMINI_MODEL_SPEECH || "gemini-3.8-flash-lite-tts",
      input: [{ type: "user_input", content: [{ type: "text", text }] }],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: process.env.LANDING_VOICE || "Erinome" }] },
    },
    { timeout_ms: 30_000 },
  );
  const data = res.output_audio?.data;
  if (!data) throw new Error("No audio in the response");
  return { bytes: Buffer.from(data, "base64"), ext: "wav" };
}

const terms = Object.entries(pages).flatMap(([lang, page]) =>
  page.paragraphs.flat().filter((p) => typeof p !== "string").map((t) => ({ lang, ...t })),
);
for (const t of terms) {
  const { bytes, ext } = await gemini(t.word);
  const raw = join(tmp, `${t.lang}-${t.id}.${ext}`);
  writeFileSync(raw, bytes);
  const file = join(out, `${t.lang}-${t.id}.m4a`);
  execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "64000", raw, file]);
  console.log(`${t.lang}-${t.id}.m4a  ${t.word}`);
  // The Gemini free tier spaces speech requests; stay well inside it.
  await new Promise((r) => setTimeout(r, 4000));
}
rmSync(tmp, { recursive: true, force: true });
