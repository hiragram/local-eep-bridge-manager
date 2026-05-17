import fs from "node:fs";
import path from "node:path";

export function loadConfig(configPath) {
  const resolvedPath = path.resolve(configPath);
  const raw = fs.readFileSync(resolvedPath, "utf8");
  const parsed = JSON.parse(raw);
  return normalizeConfig(parsed, path.dirname(resolvedPath));
}

export function normalizeConfig(config, baseDir = process.cwd()) {
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("config must be an object");
  }
  if (!config.bridges || typeof config.bridges !== "object" || Array.isArray(config.bridges)) {
    throw new Error("config.bridges must be an object");
  }

  const bridges = {};
  for (const [id, bridge] of Object.entries(config.bridges)) {
    validateBridgeId(id);
    bridges[id] = normalizeBridge(id, bridge, baseDir);
  }

  assertNoDuplicatePorts(bridges);
  return { bridges };
}

function normalizeBridge(id, bridge, baseDir) {
  if (!bridge || typeof bridge !== "object" || Array.isArray(bridge)) {
    throw new Error(`bridge ${id} must be an object`);
  }
  if (!Array.isArray(bridge.command) || bridge.command.length === 0) {
    throw new Error(`bridge ${id} command must be a non-empty array`);
  }
  for (const part of bridge.command) {
    if (typeof part !== "string" || !part) {
      throw new Error(`bridge ${id} command entries must be non-empty strings`);
    }
  }
  if (!Number.isInteger(bridge.port) || bridge.port < 1 || bridge.port > 65535) {
    throw new Error(`bridge ${id} port must be an integer from 1 to 65535`);
  }

  return {
    id,
    command: bridge.command,
    cwd: resolveOptionalPath(bridge.cwd || baseDir, baseDir),
    port: bridge.port,
    portEnv: bridge.portEnv || "PORT",
    host: bridge.host || "127.0.0.1",
    healthPath: bridge.healthPath || null,
    env: bridge.env || {},
    envFile: bridge.envFile ? resolveOptionalPath(bridge.envFile, baseDir) : null,
    logFile: bridge.logFile ? resolveOptionalPath(bridge.logFile, baseDir) : null
  };
}

function validateBridgeId(id) {
  if (!/^[a-zA-Z0-9._-]+$/.test(id)) {
    throw new Error(`invalid bridge id: ${id}`);
  }
}

function resolveOptionalPath(value, baseDir) {
  return path.isAbsolute(value) ? value : path.resolve(baseDir, value);
}

function assertNoDuplicatePorts(bridges) {
  const seen = new Map();
  for (const bridge of Object.values(bridges)) {
    const existing = seen.get(bridge.port);
    if (existing) {
      throw new Error(`duplicate port ${bridge.port}: ${existing} and ${bridge.id}`);
    }
    seen.set(bridge.port, bridge.id);
  }
}
