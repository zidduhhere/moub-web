import test from "node:test";
import assert from "node:assert/strict";
import { editPath, parseRoute, projectPath, reelPath, sectionPath, sections, stepFromPath, stepPath } from "./routes.ts";
import { steps } from "./onboarding.ts";

test("every section has its own address and reads back", () => {
  const paths = sections.map(sectionPath);
  assert.equal(new Set(paths).size, sections.length);
  for (const section of sections) assert.deepEqual(parseRoute(sectionPath(section)), { section, project: null });
  assert.equal(sectionPath("home"), "/");
  assert.equal(sectionPath("new"), "/new");
  assert.equal(sectionPath("kit"), "/brand-kit");
  assert.equal(sectionPath("campaign"), "/projects/campaign");
});

test("a project has an address, and unknown addresses lead home", () => {
  assert.deepEqual(parseRoute(projectPath("abc-123")), { section: "projects", project: "abc-123" });
  assert.deepEqual(parseRoute(reelPath("v-1")), { section: "studio", project: null, reel: "v-1" });
  assert.deepEqual(parseRoute(editPath("abc-123")), { section: "projects", project: "abc-123", editing: true });
  assert.deepEqual(parseRoute("/nothing/here"), { section: "home", project: null });
  assert.deepEqual(parseRoute("/onboarding/welcome"), { section: "home", project: null });
  assert.deepEqual(parseRoute("/settings/"), { section: "settings", project: null });
});

test("each onboarding step has an address", () => {
  for (const step of steps.filter((s) => s !== "complete")) assert.equal(stepFromPath(stepPath(step)), step);
  assert.equal(stepPath("callName"), "/onboarding/call-name");
  assert.equal(stepPath("complete"), "/");
  assert.equal(stepFromPath("/settings"), null);
});
