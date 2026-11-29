# Bugbot rules for Bastion

Apply these to every pull request, whether a person or an agent opened it.

- Flag any new confirmation dialog for a reversible action. Bastion uses undo.
- Flag any input without the correct autocomplete, inputmode or label.
- Flag any animation on layout properties, any main-thread task over 50 ms, and any new dependency over 50 KB.
- Flag screen-space UI that bypasses the layout manager, and cards without a lifecycle rule. The layout manager is not built yet (`src/lib/layout` does not exist); a new positioned panel still counts.
- Flag non-deterministic code in the simulation core: unseeded `Math.random`, wall-clock time, unordered iteration where order changes results.
- Flag a hardcoded figure without provenance, an invented statistic, and any copy that claims forecasting or medical advice.
- Flag a historical or medical number that is not read from `src/lib/scenarios/sources.ts`.
- Flag every change under a protected path. Those paths are listed in `docs/automation/GUARDRAILS.md`. The pull request needs the label `needs-human` and must contain no other change.
- Flag a new dependency that nothing imports.
- Flag a workflow, script or remote command that names `origin-maritime` or `origin-icbm`.
