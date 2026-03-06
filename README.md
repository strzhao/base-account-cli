# @stringzhao/base-account-cli

CLI tool for AI agents to interact with the base-account system.

## Install

```bash
npm install -g @stringzhao/base-account-cli
```

## Authentication

### API Key (recommended for AI agents)

```bash
export BA_API_KEY=ba_k_xxxxxxxx
ba admin users list
```

### Interactive Login

```bash
ba login
```

## Commands

Commands are dynamically fetched from the server. After authentication:

```bash
ba admin users list
ba admin services list
ba admin api-keys create --name "my-key"
ba whoami
```

Run `ba --help` for all available commands.
