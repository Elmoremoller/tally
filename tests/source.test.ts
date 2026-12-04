import test from "node:test";
import assert from "node:assert/strict";
import { readSource, sourceFrom, writeSource, type Source } from "../lib/source";
import { angleFor, isBeginner } from "../lib/offer";

// The quiz copies the visitor's ad angle and UTM values onto her session, and the angle picks which
// version of the quiz and result she sees. These checks keep that reading safe and predictable.

const params = (query: string) => new URLSearchParams(query);

test("sourceFrom is null when the address carries no angle and no UTM values", () => {
  assert.equal(sourceFrom(params("")), null);
  assert.equal(sourceFrom(params("ref=friend&gclid=abc")), null);
});

test("sourceFrom reads the angle and every UTM value", () => {
  assert.deepEqual(
    sourceFrom(params("angle=late_nights&utm_source=meta&utm_medium=paid&utm_campaign=nov&utm_content=v2")),
    { angle: "late_nights", utm_source: "meta", utm_medium: "paid", utm_campaign: "nov", utm_content: "v2" },
  );
});

test("sourceFrom with only a UTM value falls back to the default angle", () => {
  assert.deepEqual(sourceFrom(params("utm_source=tiktok")), {
    angle: "default",
    utm_source: "tiktok",
    utm_medium: null,
    utm_campaign: null,
    utm_content: null,
  });
});

test("sourceFrom turns an unknown angle into the default one but still keeps the source", () => {
  assert.equal(sourceFrom(params("angle=not_a_real_angle"))?.angle, "default");
  assert.equal(sourceFrom(params("angle="))?.angle, "default");
});

test("sourceFrom trims UTM values, drops blank ones and cuts long ones at 200 characters", () => {
  const long = "x".repeat(500);
  const source = sourceFrom(params(`utm_source=%20%20meta%20&utm_medium=%20%20&utm_campaign=${long}`));
  assert.equal(source?.utm_source, "meta");
  assert.equal(source?.utm_medium, null);
  assert.equal(source?.utm_campaign?.length, 200);
});

test("writeSource and readSource give back the same source", () => {
  const source: Source = {
    angle: "new_to_ai",
    utm_source: "meta",
    utm_medium: "paid social",
    utm_campaign: "beginners; week 1",
    utm_content: "“quoted” & ünïcode",
  };
  assert.deepEqual(readSource(writeSource(source)), source);
});

test("readSource gives the default source when the cookie is missing or broken", () => {
  const empty: Source = { angle: "default", utm_source: null, utm_medium: null, utm_campaign: null, utm_content: null };
  assert.deepEqual(readSource(undefined), empty);
  assert.deepEqual(readSource(""), empty);
  assert.deepEqual(readSource("not json"), empty);
  assert.deepEqual(readSource("%E0%A4%A"), empty);
});

test("readSource ignores values of the wrong type and unknown angles", () => {
  const cookie = encodeURIComponent(JSON.stringify({ angle: 42, utm_source: ["meta"], utm_medium: { a: 1 }, utm_campaign: "  ok  " }));
  assert.deepEqual(readSource(cookie), {
    angle: "default",
    utm_source: null,
    utm_medium: null,
    utm_campaign: "ok",
    utm_content: null,
  });
});

test("angleFor only accepts the angles Tally has, not names inherited from objects", () => {
  assert.equal(angleFor("secret_ai"), "secret_ai");
  assert.equal(angleFor("toString"), "default");
  assert.equal(angleFor("__proto__"), "default");
  assert.equal(angleFor(undefined), "default");
  assert.equal(angleFor(null), "default");
});

test("only the three beginner angles open the beginner version", () => {
  assert.equal(isBeginner("new_to_ai"), true);
  assert.equal(isBeginner("own_job"), true);
  assert.equal(isBeginner("first_try"), true);
  assert.equal(isBeginner("default"), false);
  assert.equal(isBeginner("late_nights"), false);
});
