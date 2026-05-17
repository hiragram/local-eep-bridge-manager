import net from "node:net";
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { isPortAvailable } from "../src/ports.js";

test("detects whether a fixed port is available", async () => {
  const server = net.createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();

  assert.equal(await isPortAvailable(port, "127.0.0.1"), false);

  await new Promise((resolve) => server.close(resolve));
  assert.equal(await isPortAvailable(port, "127.0.0.1"), true);
});
