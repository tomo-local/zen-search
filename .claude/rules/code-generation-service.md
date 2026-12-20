# Service Rules

## Creating a New Service

When creating a new service, always use the code generation script instead of creating files manually.

```bash
# Generate a new service (outputs to src/services/<name>/ by default)
mise run service -- --name <ServiceName>

# Generate a new service at a custom path (relative to the repository root)
mise run service -- --name <ServiceName> --path <output-path>

# Same without mise
cd scripts && go run . gen service --name <ServiceName>
```

`--path` is resolved from the repository root, not from the current directory, so files always land under `src/` even when run from `scripts/`.

After generation, edit the generated files to implement the actual logic.

@.claude/rules/service-architecture.md
