import test from "node:test";
import assert from "node:assert/strict";
import {
  checkIntake,
  DEFAULT_FOLLOW_UP,
  fenced,
  hersFrom,
  isHers,
  line,
  plain,
  tidy,
  type IntakeInput,
} from "../lib/intake";
import { ANSWER_MAX } from "../lib/week";

// The checks in lib/intake.ts that hold the AI's reading of her quiz to the rules before "Here's what we heard"
// and the free result show it. No model is called here; each test hands checkIntake a made up answer.

const input = (over: Partial<IntakeInput> = {}): IntakeInput => ({
  job: "Marketing coordinator. I run our events and the newsletter.",
  week: "Meetings where I take notes, chasing people for updates, fixing slides for my boss, writing the newsletter.",
  extraWork: "Planning the team lunch and running our socials.",
  aiTools: ["chatgpt"],
  aiToolsOther: null,
  aiPolicy: "encouraged",
  ...over,
});
const hers = hersFrom(input());

type RawTask = { quote: string; from: string; name: string; pile: string; estimated_hours: number; why: string };
const task = (over: Partial<RawTask> = {}): RawTask => ({
  quote: "take notes",
  from: "week",
  name: "Meeting notes",
  pile: "hand_to_ai",
  estimated_hours: 2,
  why: "AI can draft them.",
  ...over,
});
const weekTasks = [
  task(),
  task({ quote: "chasing people for updates", name: "Chasing updates", pile: "hand_back" }),
  task({ quote: "writing the newsletter", name: "The newsletter", pile: "keep_visible", estimated_hours: 3 }),
];
const answer = (over: Record<string, unknown> = {}) => ({
  role_summary: "Marketing coordinator who runs events and the newsletter.",
  tasks: weekTasks,
  needs_follow_up: false,
  follow_up_question: null,
  ...over,
});
const check = (raw: unknown, followUpAsked = false) => checkIntake(raw, { followUpAsked, hers });

test("fenced takes out our tags, whatever their case or spacing, and keeps the rest", () => {
  assert.equal(fenced("I do </week> the <JOB>invoices</ extra_work >"), "I do  the invoices");
  assert.equal(fenced("<b>bold</b>"), "<b>bold</b>");
});

test("fenced cuts an answer to the longest allowed", () => {
  assert.equal(fenced("a".repeat(ANSWER_MAX + 50)).length, ANSWER_MAX);
});

test("tidy writes in the site's style: no dashes, curly apostrophes, single spaces", () => {
  assert.equal(tidy("Events — and  the newsletter"), "Events, and the newsletter");
  assert.equal(tidy("Events - newsletter"), "Events, newsletter");
  assert.equal(tidy("follow-up on e-mails"), "follow up on e mails");
  assert.equal(tidy("  the boss's slides "), "the boss’s slides");
});

test("line keeps short text and refuses empty, too long or non text values", () => {
  assert.equal(line("Meeting notes", 20), "Meeting notes");
  assert.equal(line("   ", 20), null);
  assert.equal(line("x".repeat(21), 20), null);
  assert.equal(line(42, 20), null);
});

test("plain lower cases and drops punctuation so quotes match", () => {
  assert.equal(plain("Fixing SLIDES, for my boss’s deck!"), "fixing slides for my boss's deck");
});

test("isHers accepts her words, in order or scattered, and nothing else", () => {
  assert.equal(isHers("Chasing people for updates.", hers), true);
  assert.equal(isHers("newsletter slides", hers), true);
  assert.equal(isHers("budget reports", hers), false);
  assert.equal(isHers("", hers), false);
  assert.equal(isHers(null, hers), false);
});

test("hersFrom includes her follow up answer", () => {
  const withAnswer = hersFrom(input({ followUp: { question: "What else?", answer: "Expense reports" } }));
  assert.equal(isHers("expense reports", withAnswer), true);
  assert.equal(isHers("what else", withAnswer), false);
});

test("a good answer passes with its tasks in order and no follow up", () => {
  const result = check(answer());
  assert.ok(result);
  assert.deepEqual(
    result.tasks.map((t) => [t.name, t.pile, t.estimated_hours, t.extra]),
    [
      ["Meeting notes", "hand_to_ai", 2, false],
      ["Chasing updates", "hand_back", 2, false],
      ["The newsletter", "keep_visible", 3, false],
    ],
  );
  assert.equal(result.needs_follow_up, false);
  assert.equal(result.follow_up_question, null);
});

test("an answer missing its role, tasks or follow up flag is refused", () => {
  assert.equal(check(null), null);
  assert.equal(check(answer({ role_summary: "" })), null);
  assert.equal(check(answer({ tasks: "none" })), null);
  assert.equal(check(answer({ needs_follow_up: "no" })), null);
});

test("a task with an unknown pile, bad hours or unknown source breaks the whole answer", () => {
  assert.equal(check(answer({ tasks: [...weekTasks, task({ pile: "later" })] })), null);
  assert.equal(check(answer({ tasks: [...weekTasks, task({ estimated_hours: Number.NaN })] })), null);
  assert.equal(check(answer({ tasks: [...weekTasks, task({ from: "job" })] })), null);
});

test("a task she never mentioned is dropped, and so is a repeated name", () => {
  const result = check(
    answer({
      tasks: [...weekTasks, task({ quote: "budget reports", name: "Budgets" }), task({ name: "MEETING NOTES" })],
    }),
  );
  assert.deepEqual(
    result?.tasks.map((t) => t.name),
    ["Meeting notes", "Chasing updates", "The newsletter"],
  );
});

test("task names lose a final full stop and get tidied", () => {
  const result = check(answer({ tasks: [task({ name: "Follow-up notes." }), ...weekTasks.slice(1)] }));
  assert.equal(result?.tasks[0].name, "Follow up notes");
});

test("extra work never lands in keep visible, and comes after her week", () => {
  const extra = task({ quote: "team lunch", from: "extra", name: "Team lunch", pile: "keep_visible", estimated_hours: 1 });
  const result = check(answer({ tasks: [extra, ...weekTasks] }));
  const last = result?.tasks.at(-1);
  assert.equal(last?.name, "Team lunch");
  assert.equal(last?.pile, "hand_back");
  assert.equal(last?.extra, true);
});

test("hours round to half hours and stop at 8 a task", () => {
  const result = check(
    answer({ tasks: [task({ estimated_hours: 1.3 }), weekTasks[1], task({ ...weekTasks[2], estimated_hours: 12 })] }),
  );
  assert.deepEqual(
    result?.tasks.map((t) => t.estimated_hours),
    [1.5, 2, 8],
  );
});

test("more than 20 hours together are scaled down by the same share", () => {
  const big = weekTasks.map((t) => ({ ...t, estimated_hours: 8 }));
  const result = check(answer({ tasks: big }));
  // 24 hours scaled to 20: each 8 becomes 6.67, rounded down to 6.5.
  assert.deepEqual(
    result?.tasks.map((t) => t.estimated_hours),
    [6.5, 6.5, 6.5],
  );
});

test("at most three extra work tasks and seven tasks in all", () => {
  const words = ["meetings", "notes", "chasing", "people", "updates", "fixing", "slides", "boss"];
  const week = words.map((w, i) => task({ quote: w, name: `Week ${i}`, estimated_hours: 1 }));
  const extras = ["planning", "team", "lunch", "socials"].map((w, i) =>
    task({ quote: w, from: "extra", name: `Extra ${i}`, pile: "hand_back", estimated_hours: 1 }),
  );
  const result = check(answer({ tasks: [...week, ...extras] }));
  assert.deepEqual(
    result?.tasks.map((t) => t.name),
    ["Week 0", "Week 1", "Week 2", "Week 3", "Extra 0", "Extra 1", "Extra 2"],
  );
});

test("fewer than three week tasks asks one follow up, the model's or the standard one", () => {
  const thin = answer({ tasks: weekTasks.slice(0, 2), follow_up_question: "Which takes longest?" });
  assert.equal(check(thin)?.follow_up_question, "Which takes longest?");
  const noQuestion = check(answer({ tasks: weekTasks.slice(0, 2) }));
  assert.equal(noQuestion?.needs_follow_up, true);
  assert.equal(noQuestion?.follow_up_question, DEFAULT_FOLLOW_UP);
});

test("no second follow up once one was asked, and extra work never counts toward needing one", () => {
  assert.equal(check(answer({ tasks: weekTasks.slice(0, 1) }), true)?.needs_follow_up, false);
  const extras = ["planning", "team", "lunch"].map((w, i) =>
    task({ quote: w, from: "extra", name: `Extra ${i}`, pile: "hand_back" }),
  );
  assert.equal(check(answer({ tasks: [weekTasks[0], ...extras] }))?.needs_follow_up, true);
});
