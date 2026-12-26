# Changelog

## 2.0.1

No code changes.

- The npm homepage now links to the playground.
- The migration guide names the right version for staying on version 1. `@1` installs 1.1.22, which is older than 1.1.4.

## 2.0.0

A redesign. See [MIGRATION.md](MIGRATION.md) for how to upgrade from 1.x.

### Added

- Conditional fields, groups and repeatable lists, all described as plain data.
- `validateForm()` in `dynamic-form-component/core`, to run the same checks on a server without React.
- `parseFields()`, to load forms from JSON with precise error messages.
- `createDynamicForm()`, to use your own controls and markup and to add field types.
- Submit data typed from your fields.
- `schema`, for Zod, Valibot and any other Standard Schema.
- Field types `url`, `tel`, `search`, `date`, `time`, `datetime-local` and `checkboxes`.
- An optional stylesheet, `dynamic-form-component/styles.css`.
- Errors returned from `onSubmit` appear on their fields.

### Changed

- `react-hook-form` is now a peer dependency.
- React 18 or 19 is required.

### Removed

- The `react-icons` dependency.

### Fixed since 1.1.4

- Number fields submitted text, `required: true` did nothing, and an untouched checkbox group could submit text instead of an array.
- A reset button cleared the inputs but not the submitted data.
