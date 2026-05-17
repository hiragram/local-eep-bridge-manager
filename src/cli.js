#!/usr/bin/env node

import { main } from "./main.js";

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exit(error.exitCode || 1);
});
