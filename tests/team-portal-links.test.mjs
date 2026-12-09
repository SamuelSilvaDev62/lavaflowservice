import assert from "node:assert/strict";
import { test } from "node:test";
import { getTeamPortalLinks } from "../src/lib/team-portal-links.ts";

test("share and QR use the published team portal without changing the relative preview route", () => {
  assert.deepEqual(getTeamPortalLinks("lava-jato-itapeva"), {
    path: "/equipe/lava-jato-itapeva",
    shareUrl: "https://lavaflow.dev/equipe/lava-jato-itapeva",
    label: "lavaflow.dev/equipe/lava-jato-itapeva",
  });
  const share = new URL(getTeamPortalLinks("lava-jato-305c89").shareUrl);
  assert.equal(share.search, "");
  assert.equal(share.hash, "");
});

test("missing slugs or slugs containing an unsafe URL fragment do not generate a share link", () => {
  for (const slug of [undefined, "", "..", "/equipe/teste", "loja?pin=1234", "loja#token", "loja%2Fteste"]) {
    assert.equal(getTeamPortalLinks(slug), null);
  }
});
