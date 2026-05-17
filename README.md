# local-eep-bridge-manager

`local-eep-bridge-manager` is a small local CLI supervisor for EEP bridge
processes.

It intentionally does not proxy SSE, multiplex events, discover bridge URLs for
clients, or allocate dynamic ports. Each bridge declares its own fixed port in a
configuration file. The manager only validates ports and starts, stops, restarts,
checks, and reports the local bridge processes.

## Install / Run

Requires Node.js 20 or newer.

```bash
npm test

npx @hiragram/local-eep-bridge-manager check
npx @hiragram/local-eep-bridge-manager start github
npx @hiragram/local-eep-bridge-manager status
npx @hiragram/local-eep-bridge-manager stop github
```

During local development:

```bash
node src/cli.js --config bridges.json check
```

## Configuration

Default config path: `./bridges.json`

Example:

```json
{
  "bridges": {
    "github": {
      "cwd": "/Users/rei/.openclaw/workspace/github-eep-bridge",
      "command": ["npx", "@hiragram/github-eep-bridge"],
      "port": 8711,
      "portEnv": "PORT",
      "host": "127.0.0.1",
      "healthPath": "/healthz",
      "env": {
        "HOST": "127.0.0.1"
      },
      "envFile": "/Users/rei/.openclaw/secrets/github-eep-bridge.env",
      "logFile": "/Users/rei/.openclaw/logs/bridges/github.log"
    }
  }
}
```

Fields:

- `cwd`: working directory for the bridge process.
- `command`: command array to spawn.
- `port`: explicit bridge port. Required.
- `portEnv`: environment variable used to pass the port. Default: `PORT`.
- `host`: host used for health checks. Default: `127.0.0.1`.
- `healthPath`: optional health endpoint path.
- `env`: inline environment variables.
- `envFile`: optional dotenv-style file.
- `logFile`: optional stdout/stderr append log path.

## Commands

```bash
local-eep-bridge-manager check
local-eep-bridge-manager start <bridge-id>
local-eep-bridge-manager start --all
local-eep-bridge-manager stop <bridge-id>
local-eep-bridge-manager stop --all
local-eep-bridge-manager restart <bridge-id>
local-eep-bridge-manager status [bridge-id]
local-eep-bridge-manager logs <bridge-id> [--lines 100]
```

Global options:

```bash
--config <path>      Config file path. Default: ./bridges.json
--state <path>       State file path. Default: ./.local-eep-bridge-manager/state.json
```

## Scope

This manager only handles local process supervision and port collision checks.
Clients should subscribe directly to each bridge's configured SSE endpoint.
