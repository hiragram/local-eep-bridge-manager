import path from "node:path";
import { loadConfig } from "./config.js";
import { isPortAvailable } from "./ports.js";
import { checkHealth } from "./health.js";
import { tailFile } from "./logs.js";
import { isProcessAlive, startBridgeProcess, stopProcess } from "./processes.js";
import { readState, removeBridgeState, updateBridgeState } from "./state.js";

const DEFAULT_CONFIG = "bridges.json";
const DEFAULT_STATE = ".local-eep-bridge-manager/state.json";

export async function main(argv) {
  const { options, command, args } = parseArgs(argv);
  if (!command || command === "help" || options.help) {
    printHelp();
    return;
  }

  const configPath = options.config || DEFAULT_CONFIG;
  const statePath = path.resolve(options.state || DEFAULT_STATE);
  const config = loadConfig(configPath);

  switch (command) {
    case "check":
      await checkCommand(config, statePath);
      break;
    case "start":
      await startCommand(config, statePath, args);
      break;
    case "stop":
      await stopCommand(config, statePath, args);
      break;
    case "restart":
      await restartCommand(config, statePath, args);
      break;
    case "status":
      await statusCommand(config, statePath, args);
      break;
    case "logs":
      await logsCommand(config, args, options);
      break;
    default:
      throw commandError(`unknown command: ${command}`);
  }
}

function parseArgs(argv) {
  const options = {};
  const positional = [];

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--config") {
      options.config = argv[++index];
    } else if (arg === "--state") {
      options.state = argv[++index];
    } else if (arg === "--all") {
      options.all = true;
      positional.push(arg);
    } else if (arg === "--lines") {
      options.lines = Number.parseInt(argv[++index], 10);
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else {
      positional.push(arg);
    }
  }

  const [command, ...args] = positional;
  return { options, command, args };
}

async function checkCommand(config, statePath) {
  const state = readState(statePath);
  let hasError = false;

  for (const bridge of Object.values(config.bridges)) {
    const managed = state.bridges?.[bridge.id];
    const managedAlive = managed?.pid && isProcessAlive(managed.pid);
    const available = await isPortAvailable(bridge.port, bridge.host);

    if (!available && !managedAlive) {
      hasError = true;
      console.log(`${bridge.id}: port ${bridge.port} is already in use`);
      continue;
    }

    console.log(`${bridge.id}: ok port=${bridge.port}`);
  }

  if (hasError) {
    throw commandError("check failed");
  }
}

async function startCommand(config, statePath, args) {
  const targets = resolveTargets(config, args);
  for (const bridge of targets) {
    await startOne(config, statePath, bridge);
  }
}

async function startOne(config, statePath, bridge) {
  const state = readState(statePath);
  const existing = state.bridges?.[bridge.id];

  if (existing?.pid && isProcessAlive(existing.pid)) {
    console.log(`${bridge.id}: already running pid=${existing.pid} port=${existing.port}`);
    return;
  }

  const available = await isPortAvailable(bridge.port, bridge.host);
  if (!available) {
    throw commandError(`${bridge.id}: port ${bridge.port} is already in use`);
  }

  const pid = startBridgeProcess(bridge);
  const health = await waitForHealth(bridge);
  updateBridgeState(statePath, bridge.id, {
    status: health.ok ? "running" : "starting",
    pid,
    port: bridge.port,
    command: bridge.command,
    cwd: bridge.cwd,
    logFile: bridge.logFile,
    health
  });

  console.log(`${bridge.id}: started pid=${pid} port=${bridge.port} health=${health.ok ? "ok" : "pending"}`);
}

async function stopCommand(config, statePath, args) {
  const targets = resolveTargets(config, args);
  for (const bridge of targets) {
    await stopOne(statePath, bridge.id);
  }
}

async function stopOne(statePath, bridgeId) {
  const state = readState(statePath);
  const existing = state.bridges?.[bridgeId];
  if (!existing?.pid) {
    console.log(`${bridgeId}: not running`);
    return;
  }

  await stopProcess(existing.pid);
  removeBridgeState(statePath, bridgeId);
  console.log(`${bridgeId}: stopped pid=${existing.pid}`);
}

async function restartCommand(config, statePath, args) {
  const targets = resolveTargets(config, args);
  for (const bridge of targets) {
    await stopOne(statePath, bridge.id);
    await startOne(config, statePath, bridge);
  }
}

async function statusCommand(config, statePath, args) {
  const targets = args[0] ? [getBridge(config, args[0])] : Object.values(config.bridges);
  const state = readState(statePath);

  for (const bridge of targets) {
    const existing = state.bridges?.[bridge.id];
    const alive = existing?.pid ? isProcessAlive(existing.pid) : false;
    const health = alive ? await checkHealth(bridge, 1000) : null;
    const status = alive ? (health?.ok ? "running" : "unhealthy") : "stopped";

    console.log(JSON.stringify({
      id: bridge.id,
      status,
      pid: existing?.pid || null,
      port: bridge.port,
      logFile: bridge.logFile,
      health
    }));
  }
}

async function logsCommand(config, args, options) {
  const bridge = getBridge(config, args[0]);
  const output = tailFile(bridge.logFile, options.lines || 100);
  if (output) {
    console.log(output);
  }
}

function resolveTargets(config, args) {
  if (args.includes("--all")) {
    return Object.values(config.bridges);
  }
  if (!args[0]) {
    throw commandError("bridge id is required, or use --all");
  }
  return [getBridge(config, args[0])];
}

function getBridge(config, id) {
  const bridge = config.bridges[id];
  if (!bridge) {
    throw commandError(`unknown bridge: ${id}`);
  }
  return bridge;
}

async function waitForHealth(bridge) {
  if (!bridge.healthPath) {
    return { ok: true, skipped: true };
  }

  const deadline = Date.now() + 5000;
  let last = null;
  while (Date.now() < deadline) {
    last = await checkHealth(bridge, 1000);
    if (last.ok) return last;
    await delay(250);
  }
  return last || { ok: false, error: "health check failed" };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function commandError(message) {
  const error = new Error(message);
  error.exitCode = 1;
  return error;
}

function printHelp() {
  console.log(`local-eep-bridge-manager

Usage:
  local-eep-bridge-manager [--config bridges.json] [--state state.json] <command>

Commands:
  check
  start <bridge-id>|--all
  stop <bridge-id>|--all
  restart <bridge-id>|--all
  status [bridge-id]
  logs <bridge-id> [--lines 100]
`);
}
