import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { readEnvFile } from "../src/env-file.js";

test("reads dotenv-style env files", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bridge-manager-"));
  const envPath = path.join(dir, "bridge.env");
  fs.writeFileSync(envPath, [
    "# comment",
    "TOKEN=abc",
    "QUOTED=\"hello world\"",
    "SINGLE='ok'"
  ].join("\n"));

  assert.deepEqual(readEnvFile(envPath), {
    TOKEN: "abc",
    QUOTED: "hello world",
    SINGLE: "ok"
  });
});
