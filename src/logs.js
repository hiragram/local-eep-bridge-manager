import fs from "node:fs";

export function tailFile(filePath, lineCount = 100) {
  if (!filePath) {
    throw new Error("bridge has no logFile configured");
  }
  if (!fs.existsSync(filePath)) {
    return "";
  }

  const content = fs.readFileSync(filePath, "utf8");
  return content.split(/\r?\n/).slice(-lineCount).join("\n");
}
