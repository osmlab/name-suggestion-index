---
name: reflect
description: Reflect on recent work and bring the documentation it affected up to date. Use after landing a chunk of work, or when asked to update docs, agent instructions, or project knowledge.
argument-hint: additional optional context
---

Update the documentation that the recent work affected, so it matches the current state of the code. Fix gaps, stale content, spelling mistakes, and anything unclear in the parts you're updating. Don't survey unrelated docs unless the user asks (e.g. "all docs"); if you notice a problem in one, list it at the end. Make the edits — do not just list findings. Do not commit; the user will review first.

If the user provided additional context with the prompt, treat it as a focus area (e.g. "only README", "check AGENTS.md is accurate").

## Steps

1. Read `AGENTS.md` to understand the project structure.
2. Review the current chat session history — primary source of context for what changed.
3. Run `git log --oneline -20` to confirm what was actually landed.
4. Search the codebase as needed to verify current state.

## What to update

- Inline documentation (JSDoc, comments) that no longer matches the code. Correct it, but don't add new comments.
- Markdown files (`README`, design docs, contributing guides)
- Agent instructions and skills (`AGENTS.md`, `.claude/skills/`, `copilot-instructions`, etc.)
- Project knowledge in `knowledge/` (or whatever convention this project uses, see `AGENTS.md`)
- Design docs in `design/`, if the project has them
- The project's GitHub wiki, if it has one (see below)

## Project wiki

Some projects also keep docs in a GitHub wiki. Its pages go stale when commands, file paths, scripts or behavior change, and nothing in the repo points out that they need updating.

- Check whether the project has one: `GIT_TERMINAL_PROMPT=0 git ls-remote https://github.com/OWNER/REPO.wiki.git` succeeds only if the wiki has pages. If it fails, skip this section.
- The wiki is its own git repo, and `gh` has no commands for it. Clone it into a scratch directory, outside the project.
- Grep the pages for whatever this work changed (commands, paths, script names, removed files), then read the pages that cover the changed systems. `AGENTS.md` may say which pages are the most likely to go stale.
- Check every claim against the code before changing it. Keep each page's voice: wikis are often written for contributors who don't code.
- Wiki links look like `[[label|Page Name#anchor]]`, and `_Sidebar.md` is the navigation.
- Edit the clone, but don't commit or push. Show the user `git diff --stat` and the path to the clone, and push only once they approve. A push publishes immediately, with no review step. If pushing over HTTPS asks for credentials, push to the SSH URL (`git@github.com:OWNER/REPO.wiki.git`) instead.

## Pruning project knowledge

This covers the whole `knowledge/` folder, not just the notes about recent work. Follow the conventions in `knowledge/README.md`. In particular:
- Move finished work out of `current.md`: a summary to `completed.md`, the "why" to `decisions.md`, anything learned to `lessons.md`. Delete the rest.
- Remove entries about code or files that no longer exist.
- Check sizes with `wc -c knowledge/*.md`. Condense files that are over the size budgets, oldest entries first, and split a file by topic once pruning isn't enough.
- Keep it public: never move anything from a `PRIVATE.*` file into `knowledge/` without asking.

## Shared playbooks and lessons

agent-practices keeps playbooks and lessons that apply across projects (see `AGENTS.md`). Don't edit them from here. Instead, if this work turned up something general (a tool gotcha, an upgrade step, a playbook or lesson that was wrong or out of date), end with a short list of suggested additions or fixes, drafted in the format the folder's `README.md` describes. Open an issue or PR on agent-practices only if the user agrees. Leave out anything specific to this project, and anything private.
