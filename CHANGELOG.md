# Changelog

## Unreleased

## 1.3.0

### Added

- Select a transaction in Chat and review a category change before approving it. The proposal keeps the original amount and other fields intact.

### Improved

- Check for duplicates by looking up just the IDs in each CSV batch.
- Calculate seven-day reports using local dates and exact decimal totals for income, expenses and each category.

### Upgrade

- Use native presentation 4 and review grants before re-enabling upgraded bindings. The ledger schema stays at version 1. Existing records need no rewrite.

## 1.2.0

### Changed

- This development milestone introduced shared English and Simplified Chinese messages with native presentation 3. Existing data and permissions stayed the same.

## 1.1.0

### Improved

- This development milestone added a separate CSV review, inline category editing and signed amounts for income and expenses.

### Upgrade

- Paired clients needed native presentation 2. Existing data kept its format.

## 1.0.0

### Added

- Keep a local ledger, review CSV imports, check duplicate transactions and change categories.
- See weekly totals and track the ledger balance in a widget.
