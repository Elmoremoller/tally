import test from "node:test";
import assert from "node:assert/strict";
import {
  CAN_USE,
  canUseLabels,
  canUseOf,
  canUseToWork,
  beginnerTool,
  DEFAULT_TOOL,
  hasEmployer,
  markFor,
  trackFor,
  usesAi,
  workLine,
} from "../../lib/beginner/types";

test("Never used it and Tried it a few times are Starter, the other two Builder", () => {
  assert.equal(trackFor("not_yet"), "starter");
  assert.equal(trackFor("tried"), "starter");
  assert.equal(trackFor("uses"), "builder");
  assert.equal(trackFor("heavy"), "builder");
});

test("Can you use AI for your work becomes who she works for and a policy the database takes", () => {
  assert.deepEqual(canUseToWork("yes"), { worksFor: "employer", aiPolicy: "encouraged" });
  assert.deepEqual(canUseToWork("not_sure"), { worksFor: "employer", aiPolicy: "no_idea" });
  assert.deepEqual(canUseToWork("restricted"), { worksFor: "employer", aiPolicy: "restricted" });
  assert.deepEqual(canUseToWork("self"), { worksFor: "self", aiPolicy: null });
  assert.equal(CAN_USE.length, 4);
});

test("the prompts get her own answer, so Yes is never told as encouraged", () => {
  const qas = [{ id: "can_use", title: "Can you use AI for your work?", picked: [canUseLabels.yes], text: null }];
  const line = workLine({ worksFor: "employer", aiPolicy: "encouraged", qas });
  assert.equal(line, "Can she use AI for her work? Her answer: Yes");
  assert.ok(!/encourag/i.test(line));
});

test("answers saved before the merged question keep the old two lines", () => {
  assert.equal(
    workLine({ worksFor: "both", aiPolicy: "unclear", qas: [] }),
    "She works: Both\nHer company's view on AI: Unclear",
  );
  assert.equal(workLine({ worksFor: "self", aiPolicy: null, qas: [] }), "She works: For myself\nHer company's view on AI: she works for herself");
});

test("each answer to Can you use AI for your work reads back as the same answer", () => {
  for (const answer of CAN_USE) {
    const { worksFor, aiPolicy } = canUseToWork(answer);
    assert.equal(canUseOf(worksFor, aiPolicy), answer);
  }
  assert.equal(canUseOf("both", "unclear"), "not_sure", "an older Unclear answer reads as Not sure");
  assert.equal(canUseOf("both", "restricted"), "restricted");
  assert.equal(canUseOf("self", "restricted"), "self", "nobody to ask when she works for herself");
});

test("only someone who works for herself alone has no employer, and no answer yet means she does not use AI", () => {
  assert.equal(hasEmployer("self"), false);
  assert.equal(hasEmployer("employer"), true);
  assert.equal(hasEmployer("both"), true);
  assert.equal(usesAi(null), false);
});

test("her plan names the first chat tool she picked, in the chips' order, or Claude when she picked none", () => {
  assert.equal(beginnerTool(["claude", "chatgpt"]), "chatgpt");
  assert.equal(beginnerTool(["other", "gemini"]), "gemini");
  assert.equal(beginnerTool([]), DEFAULT_TOOL);
  assert.equal(beginnerTool(["none_yet"]), "claude");
  assert.equal(beginnerTool(["other", "not_sure"]), "claude");
});

test("daily life is safe today, and at work private details or a restricted company mean check first", () => {
  const atWork = { worksFor: "employer" as const, aiPolicy: "encouraged" as const };
  const restricted = { worksFor: "employer" as const, aiPolicy: "restricted" as const };
  const self = { worksFor: "self" as const, aiPolicy: null };

  assert.equal(markFor({ private: true, life: true }, restricted), "safe_today", "daily life never waits for her company");
  assert.equal(markFor({ private: false }, atWork), "safe_today");
  assert.equal(markFor({ private: true }, atWork), "check_first");
  assert.equal(markFor({ private: false }, restricted), "check_first");
  assert.equal(markFor({ private: false }, { worksFor: "both", aiPolicy: "no_idea" }), "safe_today");
  assert.equal(markFor({ private: true }, { worksFor: "both", aiPolicy: "no_idea" }), "check_first");
  assert.equal(markFor({ private: false }, self), "safe_today");
  assert.equal(markFor({ private: true }, self), null, "nobody to ask, so her safe use rules cover it");
});
