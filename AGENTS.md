# Agent Context

This file contains agent-specific guidance only.

For general project information, see [`README.md`](README.md) and [`CONTRIBUTING.md`](CONTRIBUTING.md).

**Don't add a `CLAUDE.md` or `CLAUDE.local.md` to this project.** By default, either one makes Claude Code skip this file without saying so. Shared instructions go here, and personal ones go in `PRIVATE.md` (see "Private notes" below) or your own `~/.claude/CLAUDE.md`.

---

## Project knowledge

The [`knowledge/`](knowledge/README.md) folder holds notes for agents and people working on this project: work in progress, the backlog, completed work, decisions, lessons, and quirks. It's committed to git and public.

At session start, read `knowledge/current.md` if it exists, and pull in the other files when they're relevant. Update them as you work. [`knowledge/README.md`](knowledge/README.md) says what goes where, and how to prune.

Session-start reading, here and in "Private notes" below, is for the main session. A subagent reads only what its brief needs.

### Design docs

If this project has a `design/` folder, it holds design docs for the larger systems: what each one owns, the decisions behind it, and where it's heading. `design/README.md` lists them.
- **Before changing one of those systems, read its design doc.** If your change alters the design, update the doc in the same change.
- When you make a substantial change to a system that has no design doc yet, suggest starting one.

### Project wiki

The [GitHub wiki](https://github.com/osmlab/name-suggestion-index/wiki) holds the contributor and maintainer docs (`/reflect` covers how to edit it). Its branch is `master`. `Info-for-Maintainers.md`, `Distributed-Files.md`, `API-Reference.md` and `Glossary.md` are the most technical pages, and the most likely to go stale.

### Private notes

Files named `PRIVATE.*` (e.g. `PRIVATE.md`, `PRIVATE.json`) are gitignored, and can be in any folder. They hold notes that shouldn't be public, such as personal context or unreleased plans.
- At session start, read `PRIVATE.md` at the repo root if it exists.
- Search tools usually skip gitignored files. Before working in a folder, check for a `PRIVATE.*` file there by opening the path directly, or list them all with `find . -name 'PRIVATE.*' -not -path '*/node_modules/*'`.
- Use the exact uppercase name. On a case-sensitive file system, `.gitignore` won't match `private.md`.
- Never copy anything from these files into committed files without asking.
- Private isn't secret: no tokens, keys or passwords here either (see "Secrets hygiene" below).

## Skills

This project has reusable agent skills in `.claude/skills/`: one folder per skill, each with a `SKILL.md` in the open Agent Skills format. Claude Code and VS Code Copilot both find them there and list them in the `/` menu (or equivalent). When a task matches an existing skill, prefer invoking it over improvising — the skills encode project-specific conventions. Some skills run only when the user types the command (`disable-model-invocation: true`). If one of those fits, suggest it to the user.

## Shared playbooks and lessons

[agent-practices](https://github.com/rapideditor/agent-practices) also keeps knowledge that applies across projects. It's written for agents, and isn't synced here, so fetch it:
- **Lessons**, gotchas with the tools we use (e.g. Bun, TypeScript, git, the shell): `https://raw.githubusercontent.com/rapideditor/agent-practices/main/lessons/README.md`. **Before your first change to code, build or packaging in a session**, read the index, then the lesson files for the tools this project uses. They're short, and they apply to everyday work, not just upgrades.
- **Playbooks** for one-time upgrades (e.g. ESLint → oxlint, TypeScript 7): `https://raw.githubusercontent.com/rapideditor/agent-practices/main/playbooks/README.md`. Read the index before an upgrade, a tooling change or packaging work, then only the playbooks that apply.

Fetch the raw files with `curl -fsSL` (or `gh api`), so you get the exact text. A web-fetch tool that summarizes pages can drop the details that matter. This project's own conventions win where they differ. If you learn something that would help other projects, say so; `/reflect` can draft it for agent-practices.

## General Guidelines

### Communication style
These are for issues, PRs and commit messages:
- Be concise. Maintainers review many contributions — get to the point.
- Plain language over formal structure. A sentence or two beats a page of headings.
- Don't explain things the maintainer already knows (project context, how Git works, etc.).
- If a PR does one thing, describe that one thing.

### Constructive Pushback
- **Do what was asked, and flag concerns in a sentence or two.** The user values a heads-up over silent compliance.
- This includes: unnecessary abstractions, deprecated patterns, simpler alternatives, or potential footguns.
- When the user proposes a solution, briefly evaluate whether a more elegant solution exists.
- Keep it proportional: a heads-up is a sentence, not a paragraph. Skip it entirely for trivial changes.
- If you notice other work worth doing, list it at the end instead of doing it.

### Secrets hygiene
- **Never write a token, key or password to a file in plaintext.**
- Before an edit or a commit, check that it won't expose a secret in a less obvious place, such as a test fixture, a log, a code comment or the commit message.

### Comments
- **Never remove comments** when modifying files unless:
  - The comment applies to code being removed
  - The meaning of the code has changed
  - Specifically asked to remove them
- Comments contain valuable domain knowledge — preserve them.
- Also **don't add unsolicited comments or docstrings** to code you're modifying. Only add explanatory comments when the user asks, when documenting a non-obvious decision (magic numbers, workarounds), or when the code is genuinely confusing without them.

### Lint warnings
- **Never circumvent lint warnings** by renaming, reformatting, or otherwise disguising the triggering code to silence a rule.
- Lint warnings are intentional project health signals — they should remain visible.
- If your change introduces a new lint warning, mention it; don't silently suppress it.

### File Operations
- **Prefer your file-editing tools** (e.g. `Edit` / `Write` in Claude Code, `replace_string_in_file` in VS Code Copilot). They show a reviewable diff, and most need an exact match, so they don't change text you didn't mean to.
- For a mechanical change across many files, such as a rename, a script or `perl -pi -e` is fine. Read `git diff` afterwards: a greedy regex can damage code without an error.
