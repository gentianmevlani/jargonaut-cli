# Governance & Execution Receipts

## Two Honest Governance Modes

`jargonaut` never claims interception it did not perform. Every receipt explicitly states which governance mode applied:

1. **`mediated` (ACP agents such as Gemini CLI `--acp`)**: Every file read, file write, and shell command passes live through `TaskGovernor` (`VolitionCore`) before execution.
2. **`sandboxed` (Claude Code, Codex CLI)**: The vendor's runtime confines the agent to the task worktree; reported tool calls are appended to the hash-chained Volition journal, and every resulting changed path is authorized against the worktree contract before it can leave the worktree.

## Immutable Test Evaluators (`proposedTests`)

Inside `jargonaut run`, agents are forbidden from modifying existing test suites (`IMMUTABLE_GOVERNOR_VIOLATION`). If an agent attempts to write a test file, `TaskGovernor` refuses the mutation and records the file in `proposedTests` on the receipt so the repository owner can review and adopt it intentionally.

## Baseline-vs-After Verification

Before the agent runs, Jargonaut records baseline results for your repository's `test`, `typecheck`, and `lint` scripts plus static analysis findings. After the agent finishes:
- **Regressions**: Passed at baseline, fails now -> blocks `pass` verdict.
- **Pre-existing failures**: Failed at baseline and still failing -> reported honestly without misattributing blame to the task.
- **Acceptance criteria**: Every `--check "<cmd>"` and `--page /route=text` criterion is executed against the isolated worktree and recorded in the SHA-256-sealed receipt.
