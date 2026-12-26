# Finance for Aides

## Overview

Use Finance to keep a ledger in your Aides workspace. Review transactions before saving them, track income and expenses by category, and see how your balance changes over seven days. Use a separate ledger for each currency.

## Features

- Paste CSV transactions into **Ledger**. Check category suggestions, skipped duplicates and conflicting IDs before saving.
- Change a category in the transaction table or ask in Chat to recategorize a selected record. You can review each change before it takes effect.
- See the net amount and transaction count for the entire ledger in the **Balance** widget. The table shows the first 500 records.
- Run a seven-day report for one ledger. Use **Weekly review** to explain the results in Chat or schedule a recurring report.
- Read a weekly chart or a compact net total in Chat. Open the same Ledger view to inspect individual transactions.

## Getting started

1. Open **Components** in the main sidebar. Find **Finance** in the signed official catalog, check the source and version, and confirm installation.
2. Add Finance to an Area. Create a **Ledger** dataset and bind the Ledger connector to it. Name the binding **Personal**, for example. For a separate **Household** ledger, create another dataset and binding.
3. Enable `list`, `summary`, `weekly` and `preview`. Select the matching binding for the Ledger view and optional Balance widget. You can add one of each per binding.
4. In Ledger, choose **Import CSV**. Replace the sample header with the entire example below, including its header. Choose **Review CSV** and confirm the ledger. Check IDs, amounts and categories under **Proposed entries**.
5. To keep the entries, enable `commit` for the dataset manager and choose **Save reviewed records**. Check the approval request before confirming. Review the CSV again after any edit.

## Examples

Try these two transactions in an empty test ledger.

~~~csv
id,date,amount,description,category
travel-01,2026-12-14,-2.50,Bus,
pay-01,2026-12-15,20.00,Sample deposit,income
~~~

The preview suggests `transport` for the bus fare. After saving, the balance is 17.50. Preview the same text again to see two skipped duplicates and no proposed entries. If an ID matches a different transaction, resolve the conflict in the source data and review the whole batch again.

Keep the five columns in this order. Use stable IDs unique across all sources in the ledger, adding a source prefix if needed. Use decimal amounts with up to two fractional digits and a minus sign for expenses. Quoted commas and doubled quotes are accepted. Leave the category blank for a suggestion. Use 1–32 transactions per batch, up to 8,192 characters in total, within the host approval size limit.

To change a category, expand a row, choose **New category** and select **Apply category**. You can also reference the bus fare in Chat and ask “Change this transaction’s category to other.” Check the original record and proposed category before approving. If the record or ledger changed, reload it first.

For a recurring report, choose `weekly` in an automation. Confirm the binding, time zone, weekday, schedule and budget. The report covers seven local dates ending today or on the supplied `through` date. For example, a report ending on 2026-12-15 includes the sample transactions and shows a net gain of 17.50. The binding sets the time zone for interactive reports and the rule sets it for scheduled reports. Keep reports to 500 category groups or fewer.

### Read a report in Chat

With **Weekly review** enabled, ask “Show income and expenses in Personal for the seven days ending December 15, 2026.” Check the selected ledger, inclusive dates and time zone. For the example above, the daily net changes are −2.50 on December 14, +20.00 on December 15 and zero on the other five dates. The category bars show each category’s net change across the week. Check the count to tell an empty week from offsetting transactions.

For a different period, name both dates and ask for a total. The summary card shows the count and net amount of matching transactions. It does not label them as a weekly report. A partial chart can omit categories. Use **Open in component** to inspect the authorized ledger. The view shows current data and may differ from a past report.

The cards use a completed read and contain no transaction IDs or descriptions. Expanding a chart does not query the ledger again. If access expires or the binding changes, check the original ledger before requesting another report. To attach or edit a transaction, select it separately.

聊天周报按所选账本的本地日期列出连续七天的净额、收入、支出和分类净额。请核对起止日期、时区和交易笔数。其他时段的汇总卡只显示匹配笔数与净额。点按「在组件中打开」查看当前明细。授权失效时，请先核对原账本。

## Requirements

The Finance 1.4.0 development version requires Aides 0.8.3 or later, native presentation 4 and Chat summary support. The signed 1.3.0 release works with Aides 0.8.0 and does not include Chat cards. The signed catalog also lists Finance 1.0.0 for older apps. That version uses UTC dates for weekly reports. Its CSV review and weekly calculations stop above 4,000 records.

The ledger needs no bank login or external service. Configure a Chat model only if you want to use Chat features.

## Permissions

Grant access separately for each ledger.

- The Ledger view uses `list` for transactions, `summary` for the balance and `weekly` for reports. The widget needs only `summary`. A weekly report uses four aggregate reads at one ledger revision for category totals, daily totals, income and expenses. Cards add no grants or write actions.
- Enable `preview` and `list` to check only the IDs in the pasted CSV. ID checks and totals cover the authorized ledger even when records fall outside the table.
- Only `commit` writes records. It requires a dataset manager grant and approval. To change a category through Chat, enable `classify`, `list` and `commit`. The proposal preserves the observed ID, version, date, amount and description.
- Finance declares no network operations. Confirm model access separately for explanations. Removing Finance leaves the dataset in Aides. You can export it from the host. A replacement manager needs explicit access and a compatible schema.

按账本分别授权。周报依据本地日期，以精确小数汇总。CSV 查重只读取本次导入的交易编号。选取一笔交易作为聊天引用后，可请求更改分类，核对审批内容再保存。拒绝或冲突时原记录不变。

## Development

Use Node.js 24.12+ and [the contributor checklist](AGENTS.md). Run from this repository.

~~~sh
git clone https://github.com/Aides-Project/components.git .aides-tools
git -C .aides-tools checkout --detach "$(awk -F@ '/uses: Aides-Project/{print $2}' .github/workflows/check.yml)"
export AIDES_COMPONENT_CLI="$PWD/.aides-tools/cli/index.mts"
node scripts/sync-date.mjs --check
node .aides-tools/cli/index.mts inspect
node .aides-tools/cli/index.mts locales component
node .aides-tools/cli/index.mts validate
node .aides-tools/cli/index.mts test
node .aides-tools/cli/index.mts test component test/fixtures/contracts-chat.json
node --test test/*.test.mjs
node .aides-tools/cli/index.mts package
node .aides-tools/cli/index.mts verify dist/finance-1.4.0.zip dist/finance-1.4.0.zip.sha256
~~~

The pinned release tools predate Chat summaries. To test this development version, use a reviewed local tools checkout with `chatSummary` version 1 for all commands above. Keep the workflow references pinned until that revision is available upstream.

For an isolated read, set `AIDES_DEBUG_SERVER` to an absolute debug server executable and run `node .aides-tools/cli/isolated.mts dist/finance-1.4.0.zip test/fixtures/host-chat.json`. Repeat with `host-summary.json`. The helper creates a disposable ledger, opens the requested source and checks data retention after uninstall.

Set `AIDES_RUNNER` to a trusted local AidesComponentRunner executable for optional QuickJS protocol checks. Set `AIDES_DESKTOP` to an isolated debug AidesDesktop executable and run `node .aides-tools/cli/index.mts preview component views/ledger.json normal test/fixtures/ledger.json` for the native preview. Exercise denied, error and empty states as well. The synthetic tests never update a real ledger.

The date helper is bundled at development time. Regenerate it with `node scripts/sync-date.mjs` after reviewing SDK changes. Set `AIDES_COMPONENT_CLI` to the tools checkout CLI entry point when it is outside the sibling components directory.

Keep the complete English source in `component/locales/en.json`. Add a canonical language file such as `fr.json` with the same keys. Missing translations use English. Keep IDs, option values, paths, operation inputs and approval details unchanged.

Use a disposable debug AidesServer and the [isolated developer flow](https://github.com/Aides-Project/components/blob/828107a216a45b46ed651277db66817246dd186d/docs/development.md#reproduce-an-isolated-installation) for archive checks. Test upgrades on a copy. Ledger schema 1 stores records with a unique ID, date, amount, description and category. Check that IDs, revisions and amounts survive the upgrade without a rewrite.

## Contributing

Read the [contribution guide](CONTRIBUTING.md) and [development checklist](AGENTS.md). Include synthetic regression tests, document permission changes and update the [changelog](CHANGELOG.md). Keep generated archives out of Git.

Only a release maintainer may tag a reviewed commit on the protected default branch. Use a stable `vX.Y.Z` tag matching the manifest. Tag checks use read-only access. The [central publisher](https://github.com/Aides-Project/components/tree/main/registry) verifies the source identity, tag, commit and successful checks before signing a recommendation. Aides installs official components only through the signed catalog. Official GitHub Releases are for announcements and subscriptions. Never move an existing tag or upload official package assets manually.

Independent forks outside Aides-Project publish their own GitHub Releases with a verified ZIP and SHA-256 file. They use no official registry credentials and inherit no user permissions.

## License

[MIT](LICENSE). Keep the copyright and permission notices with copies.
