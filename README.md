# RecipeLens · Workato Recipe Analyzer

Review a Workato recipe before promoting it to another environment. RecipeLens reads one JSON file locally, lists the steps in order, and points to fields worth checking. It also exports a Markdown review for your team and a JSON report for automation.

**Start in a browser.** Download the project ZIP, extract it and open [dist/index.html](dist/index.html) in a modern browser. No Workato account, API token, package installation or web server is needed. Keep the files in the same folder.

## Try a two-minute review

1. Open **Order fulfillment**, the built-in example.
2. Choose **Step 5 · Send to warehouse**. The request contains a dummy credential and a fixed endpoint. It also runs once per item. Expand a finding for the field location and a suggested change.
3. Select **Clear filter**, then **Documentation**. The order update appears outside the monitor.
4. Select **Export report** to save the full outline and findings, even if the display is filtered.
5. Choose **Try the revised sample** below the review. The revision moves the update into the monitor, illustrates a batch request, removes the credential and maps two environment-specific settings.

| Example | Steps | High | Medium | Low | Score |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Original](examples/original.recipe.json) | 8 | 1 | 2 | 2 | 72 |
| [Revised](examples/revised.recipe.json) | 7 | 0 | 0 | 0 | 100 |

Both examples are synthetic fixtures. They illustrate the review rules and omit live connections and full connector schemas. Do not deploy them as production recipes. The revised example assumes a batch-capable endpoint.

## Review your own recipe

Choose **Import recipe**. Drop a sanitized file onto the file picker or paste the JSON. Extract a Workato export package first and select a single recipe file. Use **View JSON** to inspect or edit a local copy, then select **Analyze recipe** to rerun checks. Changes stay in that page until you load another recipe or refresh.

Supported inputs include a trigger object with a `block` array and a recipe object whose `code` is that trigger or its JSON string. A single-item `recipes` array and a `recipe` wrapper are also supported. The following example has the minimum structure for analysis.

```json
{
  "name": "Inventory check",
  "code": {
    "keyword": "trigger",
    "provider": "workato_scheduler",
    "name": "hourly",
    "block": [
      {
        "keyword": "action",
        "provider": "rest",
        "name": "send_request",
        "input": { "url": "https://inventory.example.org/stock" }
      }
    ]
  }
}
```

The example produces two medium findings. Check the fixed destination and decide how the job should respond to a failed request. See [the rule guide](RULES.md) for scoring, scope and limits.

## Run from the command line

Use Node.js 20 or newer. Run these commands from the project folder. No packages need to be installed.

```sh
node --test
node cli.cjs examples/original.recipe.json
node cli.cjs examples/revised.recipe.json --format json
node cli.cjs examples/original.recipe.json --fail-on high > recipe-review.md
node scripts/standalone.cjs
```

The fourth command intentionally exits with 1 because the demo contains a mock credential. The last command writes a portable `RecipeLens.html` for offline use. It bundles the same code used by the browser and includes a content security policy for its scripts.

| Option | Behavior |
| --- | --- |
| `--format md` | Write Markdown to standard output. This is the default. |
| `--format json` | Write the complete structured review, including a schema version. |
| `--fail-on high` | Exit 1 for high findings. |
| `--fail-on medium` | Exit 1 for medium or high findings. |
| `--fail-on low` | Exit 1 for any finding. |
| `--fail-on none` | Exit 0 on a completed review. This is the default. |

Unreadable files, unsupported shapes, limit violations and invalid arguments return exit code 2. Use the command in CI only on authorized sources. Avoid exposing private reports in logs.

## Privacy and limitations

- The app runs static checks in the browser. It has no analytics, remote dependencies, API calls, persistent recipe storage or execution engine.
- **View JSON** shows the source you loaded. Reports omit step input values and connection configuration. Reports retain recipe, app and operation names and selected field names. Review them before sharing.
- Keep company and client files outside this repository. Test with made-up data. If you find a genuine exposed credential, follow your organization’s incident process.
- The rules are heuristics. They can miss issues and flag intentional designs. A perfect score cannot establish correctness or security. Validate with your own test jobs.
- This is an independent community project. Product names and marks belong to their respective owners. No endorsement by Workato or any connector provider is implied.

## Development

The shared engine is in [dist/analyzer.js](dist/analyzer.js). [dist/app.js](dist/app.js) handles browser interactions. [dist/samples.js](dist/samples.js) defines the examples. The browser files are editable source. Run [the test suite](test/review.test.cjs) after changes.

See [Contributing](CONTRIBUTING.md) for testing and fixture guidance, and [Security](SECURITY.md) for reporting sensitive issues.

## References

- [Workato Developer API recipes](https://docs.workato.com/en/workato-api/recipes.html)
- [Workato error handling](https://docs.workato.com/en/recipes/best-practices-error-handling.html)
- [Workato developer recipe lint rule reference](https://github.com/workato-devs/recipe-lint/blob/develop/docs/rule-reference.md)

## License

[MIT](LICENSE) · [metturupesh](https://github.com/metturupesh)
