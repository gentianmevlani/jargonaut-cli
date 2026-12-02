# Security Policy

## Boundaries & Credentials

- **Allowlisted Child Environments**: Agent subprocesses receive an allowlisted environment (`PATH`, `HOME`, locale, and vendor auth handled by the vendor CLI itself). Remote URLs containing embedded credentials have credentials stripped during `import`.
- **Script Execution Scope**: `jargonaut run` executes the project's declared `test`/`lint`/`typecheck` scripts and `--check` commands on the local machine as the current OS user. Review untrusted third-party repositories before running checks.
- **Explicit Merge & Push**: Nothing is merged into your checkout without `jargonaut accept`, and nothing is pushed to a remote without `jargonaut push`.

## Reporting a Vulnerability

Report security vulnerabilities privately via GitHub Security Advisories on [Ship-gate/jargonaut-cli](https://github.com/Ship-gate/jargonaut-cli/security).
