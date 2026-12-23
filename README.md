# Finance for Aides

Development version 1.3.0 requires Aides 0.8.0 on the host and a paired app with native presentation 4. The published 1.0.0 package remains available for older apps.

Review transactions, see category totals and save a batch after approval. Finance stores data locally in the selected Aides dataset. It does not require a bank login or network access.

## Start with a synthetic ledger

1. In a debug build, install the verified ZIP in an isolated workspace running Aides with Component v1 support. Create a Ledger dataset for one currency. Bind the Ledger connector to it in an Area. Give it a distinctive name such as Personal. Use a second dataset and a second binding for Household.
2. Enable list, summary, weekly and preview for the read-only review flow. Enable commit only on the dataset manager to save changes. Select the matching connector for the Ledger view and Balance widget. You can add one of each per binding.
3. Choose **Import CSV**. Paste the entire sample below, including its header. Press **Review CSV**, then inspect **Proposed entries**. Check the account, IDs, amounts and proposed categories. **Save reviewed records** submits that preview for approval. Any edits to the CSV require a fresh preview.
4. Import the same text again. The duplicate count should be two and the proposal empty. If an existing ID has different data, resolve the conflicting source record before importing. To change a category, expand the relevant row, choose a category and use the **Apply category** action. A stale record or dataset revision requires a reload.
5. For a recurring report, select weekly in an automation and confirm the binding, time zone, weekday, schedule and budget. It covers seven local dates ending today, or ending on the supplied through date. Confirm model access independently if you want a model explanation.

~~~csv
id,date,amount,description,category
travel-01,2026-12-14,-2.50,Bus,
pay-01,2026-12-15,20.00,Sample deposit,income
~~~

Use stable IDs unique across all sources in this ledger. Include a source prefix if needed. Amounts are signed decimal strings with up to two fractional digits. Include all five columns. A blank category triggers a suggestion. Quoted commas and doubled quotes are accepted. Keep batches below 32 transactions and within the host approval payload limit. The table shows the first 500 records. ID lookups and aggregates cover the entire authorized ledger. Balance uses the host aggregate across all records.

Aides retains the dataset after removal. Export it from the host independently of this component. A replacement manager needs explicit access and a compatible structure. Version 1 uses collection records with unique id, date, amount, description and category. Preserve IDs, revisions and amounts when testing an upgrade on a copy.

## Reports and category changes

The native page uses list, weekly and summary. The widget only needs summary. Preview reads the submitted IDs in one request. Commit is the only write and needs a manager grant and an approval. Weekly uses three aggregate reads for grouped totals and signed amounts, pinned to one revision. Time zones follow the selected binding for interaction and the rule for scheduled reports. Each report covers seven local dates. Keep at most 500 category groups in a report. Reload if the revision changes.

To recategorize from Chat, select a transaction reference, grant classify, list and commit, then check the old record and proposed category before approving. The proposal retains the observed ID, version, date, amount and description. No bank connection or network operation is declared. The ledger remains at schema version 1. No records are rewritten on upgrade.

按账本分别授权。周报依据本地日期，以精确小数汇总。CSV 查重只读取本次导入的交易编号。选取一笔交易作为聊天引用后，可请求更改分类，核对审批内容再保存。拒绝或冲突时原记录不变。

## Develop

Use Node.js 24.12+ and [the contributor checklist](AGENTS.md). Run from this repository.

~~~sh
git clone https://github.com/Aides-Project/components.git .aides-tools
git -C .aides-tools checkout --detach "$(awk -F@ '/uses: Aides-Project/{print $2}' .github/workflows/check.yml)"
AIDES_COMPONENT_CLI=.aides-tools/cli/index.mts node scripts/sync-date.mjs --check
node .aides-tools/cli/index.mts inspect
node .aides-tools/cli/index.mts validate
node .aides-tools/cli/index.mts test
node --test test/*.test.mjs
node .aides-tools/cli/index.mts package
node .aides-tools/cli/index.mts verify dist/finance-1.3.0.zip dist/finance-1.3.0.zip.sha256
~~~

Set AIDES_RUNNER to a trusted local AidesComponentRunner executable for optional QuickJS protocol checks. Set AIDES_DESKTOP to an isolated debug AidesDesktop executable and run node .aides-tools/cli/index.mts preview component views/ledger.json normal test/fixtures/ledger.json for the native preview. Exercise denied, error and empty states as well. The synthetic tests never update a real ledger.

The date helper is bundled at development time. Regenerate it with `node scripts/sync-date.mjs` after reviewing SDK changes. Set AIDES_COMPONENT_CLI to the tools checkout CLI entry point when it is outside the sibling components directory.

## Distribution

In an Aides version with signed catalog support, open **Components** in the main sidebar and look for this package in the current official list. Check the source and version before confirming. Enable entries separately in an Area. The release app installs only packages from the signed catalog. Use an isolated debug build for ZIP tests.

Only a release maintainer may tag a reviewed commit on the protected default branch. Use a stable vX.Y.Z tag matching the manifest. Tag checks use read-only access. The [central publisher](https://github.com/Aides-Project/components/tree/main/registry) verifies the source identity, tag, commit and successful checks before signing a recommendation. A tag alone does not make the package available. Do not upload assets manually or move an existing tag.

Forks outside Aides-Project publish their own GitHub Release with a verified ZIP and SHA-256 file. They use no official registry credentials and inherit no user permissions.

## Component languages

Native presentation 4 requires Aides 0.8.0. Keep complete English source messages in
`component/locales/en.json`. Add a canonical language file such as `fr.json`
with the same keys. Missing translations use English. Keep IDs, option values,
paths, operation inputs, and approval details unchanged. Check coverage with
`node .aides-tools/cli/index.mts locales component` with the pinned tools checkout.
Use that checkout for all v4 commands until the reviewed workflow pin includes v4.

Use a disposable debug AidesServer and the [isolated developer flow](https://github.com/Aides-Project/components/blob/e1337eb75ffa3eab055106543100abb69d5bdae2/docs/development.md#reproduce-an-isolated-installation) for ZIP checks. Production uses only the official signed catalog.
