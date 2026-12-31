# CINLens

[Open the CIN & LLPIN Checker](https://cin-checker-sarang.surprisingfennel128.chatgpt.site/)

Check a list of Indian company and LLP identifiers, locate mistakes by line and export the results as CSV. All checks run in the browser. The app makes no registry requests and sends no pasted numbers to a server.

## Try it

Paste these three lines and choose **Check identifiers**.

```text
L17110MH1973PLC019786
AAA-1234
U62010ZZ2023OPC012345
```

| Line | Result | Interpretation |
| --- | --- | --- |
| 1 | Valid CIN | Listed public limited company, Maharashtra, 1973. Industry code 17110 and registration number 019786. |
| 2 | Valid LLPIN | Limited liability partnership. The identifier contains no state or incorporation year. |
| 3 | Invalid CIN | Positions 7–8 contain the unknown state code ZZ. |

Use **Invalid** to review mistakes, then **Edit line** to select a specific input. Editing clears the previous results. Check again with **Ctrl+Enter** or **⌘+Enter**. **Export CSV** includes all pages of the current filter. Import code columns as text in spreadsheet software to retain leading zeroes.

**Valid** means the format and supported code checks passed. Confirm existence and current details through the [Ministry of Corporate Affairs](https://www.mca.gov.in/).

## Run locally

Use Python 3 for local serving and a recent Node.js version for tests. Development checks used Node 24. No package install, database, API key or build is required.

```sh
git clone https://github.com/Sarang0045/cin-checker.git
cd cin-checker
node --test tests/*.test.mjs
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [localhost on port 8080](http://127.0.0.1:8080/). Use HTTP so browser module imports work. The Clipboard API needs a secure context such as HTTPS or localhost. Keyboard and touch paste also work.

## Project layout

| Path | Responsibility |
| --- | --- |
| [dist/index.html](dist/index.html) | Accessible form, format guide and SVG icons |
| [dist/style.css](dist/style.css) | Responsive results, focus states and dark theme |
| [dist/font.css](dist/font.css) | Locally embedded Latin subset of Inter with the SIL Open Font License |
| [dist/checker.mjs](dist/checker.mjs) | Field rules, code dictionaries, duplicates, line offsets and CSV |
| [dist/app.mjs](dist/app.mjs) | File and clipboard input, filters, 25-row pages and downloads |
| [tests](tests) | Node tests for field rules, boundary cases, scale, export and markup |
| [docs/technical-notes.md](docs/technical-notes.md) | Sources, assumptions, architecture, bug fixes and test plan |

## Limits and deployment

- Paste up to 50,000 nonblank entries and 2,000,000 UTF-16 code units. A UTF-8 TXT upload may be up to 2,000,000 bytes. Files append to existing input.
- Blank lines are skipped. Source lines, order and duplicate entries are preserved. Company and state dictionaries and limits live in the checker module. Page size lives in the UI module.
- Deploy only the **contents of dist** on any static HTTPS host that serves `.mjs` as JavaScript. Keep tests, technical notes and chat exports outside the web root.
- The hosted demo and the GitHub repository are separate. Publishing a GitHub commit alone does not update the hosted demo.
