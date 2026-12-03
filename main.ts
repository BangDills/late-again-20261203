// Picks the funniest straight-faced one-line excuse for being late to work.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Candidate = { line: string; premise: string };

const CANDIDATES: Candidate[] = [
  { line: "I got here on time, but the revolving door spun me back onto the pavement twice, and I didn't want to argue with architecture.", premise: "revolving door" },
  { line: "A pigeon took the lobby hostage, and after ten minutes of negotiation it became clear he had no demands.", premise: "pigeon" },
  { line: "The escalator stopped between floors, so I waited for a technician rather than climb it like an animal.", premise: "escalator" },
  { line: "My ergonomic chair was delivered to the fourth floor, and I refuse to do a standup without lumbar support.", premise: "ergonomic chair" },
  { line: "My calendar booked this meeting in a timezone that doesn't exist, so I have been waiting for it since Tuesday.", premise: "calendar bug" },
  { line: "The printer and I had a standoff over a jam it caused, and neither of us was willing to escalate.", premise: "printer" },
  { line: "My badge was reissued in a font the scanner cannot read, so I stood outside while IT and HR settled whose fault I was.", premise: "badge" },
  { line: "A man with a ladder blocked the whole lobby, and there was no lawful way around him.", premise: "ladder" },
  { line: "The office plant needed water and I am the only one who notices, so I stayed until it stopped looking sad.", premise: "office plant" },
  { line: "I was on time for the wrong building, and the security guard agreed it was a very convincing wrong building.", premise: "wrong building" },
  { line: "I was already inside, but the fire drill marched me out to the car park and would not let me back in.", premise: "fire drill" },
];

const BANNED = ["alarm", "traffic", "snooze", "dog ate", "overslept", "oversleep"];
const TAILS = ["which meant", "so basically", "because that", "if that makes sense", "to be fair", "became clear"];
const HEDGES = ["lol", "haha", "my bad", "so sorry", "oops", "kinda", "literally", "honestly"];

// Premise keywords that must actually show up in the line, so the note can't lie.
const PREMISE_WORDS: Record<string, string[]> = {
  "revolving door": ["revolving", "architecture"],
  pigeon: ["pigeon", "demands"],
  escalator: ["escalator", "technician"],
  "ergonomic chair": ["ergonomic", "lumbar"],
  "calendar bug": ["calendar", "timezone"],
  printer: ["printer", "standoff"],
  badge: ["badge", "font"],
  "wrong building": ["wrong building", "convincing"],
  ladder: ["ladder", "lawful"],
  "office plant": ["plant", "water"],
  "fire drill": ["fire drill", "car park"],
};

const words = (s: string) => s.toLowerCase().split(/\s+/).filter(Boolean);
const charCount = (s: string) => Array.from(s).length;

function tailOf(line: string): string {
  const cut = Math.max(line.lastIndexOf(", "), line.lastIndexOf("; "));
  return cut === -1 ? line : line.slice(cut + 2);
}

function score(c: Candidate): { total: number; why: string[] } {
  const line = c.line;
  const len = charCount(line);
  const lower = line.toLowerCase();
  const why: string[] = [];
  let total = 50;

  // Concrete premise: keywords must appear, and a premise nobody else reaches for.
  const keys = PREMISE_WORDS[c.premise] ?? [];
  if (keys.length && keys.every((k) => lower.includes(k))) {
    total += 18;
    why.push("premise +18");
  } else {
    total += 2;
    why.push("premise +2");
  }

  // Tight length: thin under 50, flabby over 150, sweet spot 90-150.
  if (len < 50) {
    total -= (50 - len) * 1.5;
    why.push(`thin ${len} -${((50 - len) * 1.5).toFixed(1)}`);
  } else if (len > 150) {
    total -= (len - 150) * 2;
    why.push(`flabby ${len} -${(len - 150) * 2}`);
  } else {
    total += 8;
    if (len >= 90) total += 4;
    if (len >= 110 && len <= 145) total += 4; // room for the joke without padding
    const lenBonus = 8 + (len >= 90 ? 4 : 0) + (len >= 110 && len <= 145 ? 4 : 0);
    why.push(`length +${lenBonus}`);
  }

  // Straight face: no shouting, no questions, no slang, no hedging.
  if (/[!?]/.test(line)) {
    total -= 12;
    why.push("shout/question -12");
  }
  const hedges = HEDGES.filter((h) => lower.includes(h));
  if (hedges.length) {
    total -= 8 * hedges.length;
    why.push(`hedge(${hedges.join(",")}) -${8 * hedges.length}`);
  }
  if (/^[A-Z]/.test(line) && !/\b(u|ur|pls)\b/.test(lower)) {
    total += 6;
    why.push("boss voice +6");
  }

  // Punch lands late: short final clause that still carries the premise.
  const tail = tailOf(line);
  if (words(tail).length <= 14) {
    total += 8;
    why.push("short final clause +8");
  }
  const late = line.slice(Math.max(0, len - 45)).toLowerCase();
  if (keys.some((k) => late.includes(k))) {
    total += 10;
    why.push("punch late +10");
  }

  // Boring premises the whole field will use.
  for (const b of BANNED) {
    if (lower.includes(b)) {
      total -= 30;
      why.push(`banned "${b}" -30`);
    }
  }
  // Explainer tails and bolted-on clarifications.
  for (const t of TAILS) {
    if (lower.includes(t)) {
      total -= 14;
      why.push(`tail "${t}" -14`);
    }
  }

  return { total, why };
}

const ranked = CANDIDATES.map((c) => ({ ...c, ...score(c), len: charCount(c.line) }))
  .sort((a, b) => b.total - a.total || a.len - b.len);

const best = ranked[0];
if (charCount(best.line) < 1 || charCount(best.line) > 159) throw new Error("length out of range");
if (best.line.includes("\n")) throw new Error("not one line");

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.txt"), best.line + "\n", "utf8");

console.log(ranked.map((r) => `${r.total.toFixed(1).padStart(6)}  ${r.len}  ${r.premise}`).join("\n"));
console.log(`\nchosen: ${best.line}`);
console.log(`chars: ${charCount(best.line)}`);
console.log(`score: ${best.total.toFixed(1)}  (${best.why.join(", ")})`);
