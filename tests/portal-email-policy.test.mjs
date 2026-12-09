import test from "node:test";
import assert from "node:assert/strict";
import { portalActionUrl, portalPin } from "../src/lib/email-templates/portal-email-policy.ts";

test("portal actions stay on the LavaFlow HTTPS domains", () => {
  assert.equal(portalActionUrl("https://lavaflow.dev/"), "https://lavaflow.dev/");
  assert.equal(portalActionUrl("https://www.lavaflow.dev/"), "https://www.lavaflow.dev/");
  for (const url of [
    "http://lavaflow.dev/",
    "https://lavaflow.dev.evil.test/",
    "javascript:alert(1)",
    "https://user:password@lavaflow.dev/",
    "https://evil.test/",
    "https://lavaflow.dev:8080/",
    "/portal",
  ]) {
    assert.equal(portalActionUrl(url), undefined);
  }
});
test("portal PIN preserves issued digits and never invents a missing credential", () => {
  assert.equal(portalPin("0042"), "0042");
  assert.equal(portalPin("048291"), "048291");
  for (const value of [undefined, "", "12345", "abcd", 123456, "<script>", "1234567"])
    assert.equal(portalPin(value), undefined);
});
