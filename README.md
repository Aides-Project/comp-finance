# Finance for Aides

Development version 1.2.0 requires Aides 0.7.0 on the host and a paired app with native presentation 3. The published 1.0.0 package remains available for older apps.

Review transactions, see category totals and save a batch after approval. Finance stores data locally in the selected Aides dataset. It does not require a bank login or network access.

## Start with a synthetic ledger

1. Install the verified ZIP in an isolated workspace running Aides with Component v1 support. Create a Ledger dataset for one currency. Bind the Ledger connector to it in an Area. Give it a distinctive name such as Personal. Use a second dataset and a second binding for Household.
2. Enable list, summary, weekly and preview for the read-only review flow. Enable commit only on the dataset manager to save changes. Select the matching connector for the Ledger view and Balance widget. You can add one of each per binding.
3. Choose **Import CSV**. Paste the entire sample below, including its header. Press **Review CSV**, then inspect **Proposed entries**. Check the account, IDs, amounts and proposed categories. **Save reviewed records** submits that preview for approval. Any edits to the CSV require a fresh preview.
4. Import the same text again. The duplicate count should be two and the proposal empty. If an existing ID has different data, resolve the conflicting source record before importing. To change a category, expand the relevant row, choose a category and use the **Apply category** action. A stale record or dataset revision requires a reload.
5. For a recurring report, select weekly in an automation and confirm the binding, time zone, weekday, schedule and budget. It covers seven UTC dates ending today, or ending on the supplied through date. Confirm model access independently if you want a model explanation.

~~~csv
id,date,amount,description,category
travel-01,2026-12-14,-2.50,Bus,
pay-01,2026-12-15,20.00,Sample deposit,income
~~~

Use stable IDs unique across all sources in this ledger. Include a source prefix if needed. Amounts are signed decimal strings with up to two fractional digits. Include all five columns. A blank category triggers a suggestion. Quoted commas and doubled quotes are accepted. Keep batches below 32 transactions and within the host approval payload limit. The table shows the first 500 records. Review and weekly calculations stop above 4,000 records or if the ledger changes during pagination. Balance uses the host aggregate across all records.

Aides retains the dataset after removal. Export it from the host independently of this component. A replacement manager needs explicit access and a compatible structure. Version 1 uses collection records with unique id, date, amount, description and category. Preserve IDs, revisions and amounts when testing an upgrade on a copy.

## Develop

Use Node.js 24.12+ and [the contributor checklist](AGENTS.md). Run from this repository.

~~~sh
git clone https://github.com/Aides-Project/components.git .aides-tools
git -C .aides-tools checkout --detach "$(awk -F@ '/uses: Aides-Project/{print $2}' .github/workflows/check.yml)"
node .aides-tools/cli/index.mts inspect
node .aides-tools/cli/index.mts validate
node .aides-tools/cli/index.mts test
node --test test/*.test.mjs
node .aides-tools/cli/index.mts package
node .aides-tools/cli/index.mts verify dist/finance-1.2.0.zip dist/finance-1.2.0.zip.sha256
~~~

Set AIDES_RUNNER to a trusted local AidesComponentRunner executable for optional QuickJS protocol checks. Set AIDES_DESKTOP to an isolated debug AidesDesktop executable and run node .aides-tools/cli/index.mts preview component views/ledger.json normal test/fixtures/ledger.json for the native preview. Exercise denied, error and empty states as well. The synthetic tests never update a real ledger.

## Distribution

In an Aides version with signed catalog support, open **Settings → Components** and look for this package in the current official list. Check the source and version before confirming. Enable entries separately in an Area. A local ZIP creates an independent installation.

Only a release maintainer may tag a reviewed commit on the protected default branch. Use a stable vX.Y.Z tag matching the manifest. Tag checks use read-only access. The [central publisher](https://github.com/Aides-Project/components/tree/main/registry) verifies the source identity, tag, commit and successful checks before signing a recommendation. A tag alone does not make the package available. Do not upload assets manually or move an existing tag.

Forks outside Aides-Project publish their own GitHub Release with a verified ZIP and SHA-256 file. They use no official registry credentials and inherit no user permissions.

## Component languages

Native presentation 3 requires Aides 0.7.0. Keep complete English source messages in
`component/locales/en.json`. Add a canonical language file such as `fr.json`
with the same keys. Missing translations use English. Keep IDs, option values,
paths, operation inputs, and approval details unchanged. Check coverage with
`node ../components/cli/index.mts locales component` in a sibling development checkout.
Use that checkout for all v3 commands until the reviewed workflow pin includes v3.
