import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { readEnvFile } from "./env-file.js";

export function isProcessAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function startBridgeProcess(bridge) {
  if (!fs.existsSync(bridge.cwd)) {
    throw new Error(`cwd does not exist for ${bridge.id}: ${bridge.cwd}`);
  }

  const env = {
    ...process.env,
    ...readEnvFile(bridge.envFile),
    ...bridge.env,
    [bridge.portEnv]: String(bridge.port)
  };

  const stdio = ["ignore", "ignore", "ignore"];
  let logFd = null;
  if (bridge.logFile) {
    fs.mkdirSync(path.dirname(bridge.logFile), { recursive: true });
    logFd = fs.openSync(bridge.logFile, "a");
    stdio[1] = logFd;
    stdio[2] = logFd;
  }

  const child = spawn(bridge.command[0], bridge.command.slice(1), {
    cwd: bridge.cwd,
    env,
    detached: true,
    stdio
  });

  child.unref();

  if (logFd !== null) {
    // The child owns a duplicated fd after spawn. Close the parent copy.
    fs.closeSync(logFd);
  }

  return child.pid;
}

export async function stopProcess(pid, timeoutMs = 5000) {
  if (!isProcessAlive(pid)) return { stopped: true, alreadyExited: true };

  signalProcessGroup(pid, "SIGTERM");
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isProcessAlive(pid)) return { stopped: true, alreadyExited: false };
    await delay(100);
  }

  signalProcessGroup(pid, "SIGKILL");
  return { stopped: true, killed: true };
}

function signalProcessGroup(pid, signal) {
  try {
    process.kill(-pid, signal);
  } catch {
    process.kill(pid, signal);
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
