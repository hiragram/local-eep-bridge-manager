import test from "node:test";
import assert from "node:assert/strict";
import { normalizeConfig } from "../src/config.js";

test("normalizes a bridge config", () => {
  const config = normalizeConfig({
    bridges: {
      github: {
        command: ["npx", "@hiragram/github-eep-bridge"],
        port: 8711
      }
    }
  }, "/tmp/project");

  assert.equal(config.bridges.github.id, "github");
  assert.equal(config.bridges.github.port, 8711);
  assert.equal(config.bridges.github.portEnv, "PORT");
  assert.equal(config.bridges.github.host, "127.0.0.1");
  assert.equal(config.bridges.github.cwd, "/tmp/project");
});

test("rejects duplicate ports", () => {
  assert.throws(() => normalizeConfig({
    bridges: {
      github: { command: ["node", "a.js"], port: 8711 },
      rss: { command: ["node", "b.js"], port: 8711 }
    }
  }), /duplicate port 8711/);
});

test("rejects invalid bridge ids and ports", () => {
  assert.throws(() => normalizeConfig({
    bridges: {
      "bad/id": { command: ["node"], port: 8711 }
    }
  }), /invalid bridge id/);

  assert.throws(() => normalizeConfig({
    bridges: {
      github: { command: ["node"], port: 70000 }
    }
  }), /port must be an integer/);
});
