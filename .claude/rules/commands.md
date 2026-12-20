# Commands

```bash
pnpm dev               # Start dev server (Chrome)
pnpm build             # Build for Chrome
pnpm zip               # Build + zip for Chrome release
pnpm compile           # TypeScript type check only
pnpm check             # Biome lint + format (auto-fix)
pnpm ci:check          # Biome check (no auto-fix, for CI)
pnpm storybook         # Run Storybook on port 6006
pnpm test              # Run Vitest
```

## Code generation

Go CLI in `scripts/`. Relative paths are resolved from the repository root.

```bash
mise run service -- --name <ServiceName>                  # -> src/services/<ServiceName>/
mise run component -- --name <name> --path <base-path>    # -> <base-path>/<PascalName>/
# e.g. mise run component -- --name result-item --path src/features/search/components
```

`mise run component` without both `--name` and `--path` starts an interactive prompt.
