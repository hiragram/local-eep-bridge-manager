import fs from "node:fs";
import path from "node:path";

export function readState(statePath) {
  if (!fs.existsSync(statePath)) return { bridges: {} };
  return JSON.parse(fs.readFileSync(statePath, "utf8"));
}

export function writeState(statePath, state) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`);
}

export function updateBridgeState(statePath, bridgeId, patch) {
  const state = readState(statePath);
  state.bridges ||= {};
  state.bridges[bridgeId] = {
    ...(state.bridges[bridgeId] || {}),
    ...patch,
    updatedAt: new Date().toISOString()
  };
  writeState(statePath, state);
  return state.bridges[bridgeId];
}

export function removeBridgeState(statePath, bridgeId) {
  const state = readState(statePath);
  state.bridges ||= {};
  delete state.bridges[bridgeId];
  writeState(statePath, state);
}
