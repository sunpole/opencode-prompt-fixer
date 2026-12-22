## Summary

<!-- What does this PR change, and why? Link related issues. -->

## Manual checks

<!-- OpenCode Desktop / server / CLI version, what you ran, what you saw. Write "not performed" if not applicable. -->

## Checklist

- [ ] `npm test` passes.
- [ ] For user-visible changes: `CHANGELOG.md` section added, version bumped in `package.json`, and `npm run version:sync` run.
- [ ] Tests added or updated for behavior changes.
- [ ] No network calls, no child processes, no `eval`, no new runtime dependencies beyond `@opencode/plugin`, `nspell`, `dictionary-ru`.
- [ ] No prompt text, API keys, tokens, or personal data are logged, stored, or pasted into tests/docs.
- [ ] Protected regions (code, URLs, paths, mentions, slash commands, emails, identifiers) are still not modified.
- [ ] Rule changes that affect punctuation remain marked `ambiguous` unless independently proven safe.
- [ ] I agree my contributions are licensed under the MIT License (data files keep their CC BY-SA 4.0 notice).
