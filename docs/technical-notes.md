# CINLens technical notes

## What a result means

A structurally valid number can be unissued, outdated or associated with a different entity. This tool decodes the supplied string. It has no company-name lookup, status lookup or connection to the MCA database. Use the [MCA portal](https://www.mca.gov.in/) for official records.

### One example through the system

The second nonblank line might be the third physical line of a file. If it contains ` l17110mh1973plc019786 `, the parser retains line 3 and its starting offset, trims the outside spaces and converts ASCII letters to uppercase. It validates these six fields independently.

| Positions, starting at 1 | Value | Rule | Output |
| --- | --- | --- | --- |
| 1 | L | L or U | Listed |
| 2–6 | 17110 | Five digits | Industry code 17110 |
| 7–8 | MH | Supported two-letter state or UT code | Maharashtra |
| 9–12 | 1973 | Four digits inside the supported range | Incorporation year 1973 |
| 13–15 | PLC | Recognized three-letter class | Public limited |
| 16–21 | 019786 | Six digits | Registration number 019786 |

A second copy is still a row. The normalized string is the key in a map that points back to the first occurrence. The UI renders a page of records. The CSV serializer reads the entire active filter, independently of pagination.

For `AAA-1234`, only the three-letter prefix, standard hyphen and four digits are checked. The serial does not encode location or date. An LLP is a separate entity form. It receives no company class or listed/unlisted flag. The corresponding CSV cells stay empty.

## Evidence and judgement calls

| Decision | Basis and limitation |
| --- | --- |
| CIN length and positions | [MCA Corporate Data Management metadata, pp. 1–2](https://www.mcacdm.nic.in/docs/metadata.pdf) describes the six segments. Codes remain strings so leading zeroes survive. |
| Company classes | [FIU India FINGate manual, pp. 69–70](https://www.fiuindia.gov.in/pdfs/quicklinks/User_Manual_Reports_FINGate_Portal.pdf) and [Annual Survey of Industries instructions, printed p. 22](https://delhiplanning.delhi.gov.in/sites/default/files/Planning/asi_instruction_manual_2015-16.pdf) list ownership codes. The older survey uses a different expansion for FLC. The app follows the FIU description for FLC and FTC. Verify these against master data when the distinction matters. |
| OPC and NPL | [IIM Ahmedabad working paper, p. 15](https://www.iima.ac.in/sites/default/files/2026-06/WP-2026-06-01.pdf) identifies OPC in positions 13–15. [CIN code guide](https://learn.cspratik.com/docs/other-resources/state-codes-cin-format/) covers Section 8 and OPC. |
| Regional code variants | [CIN-specific code list](https://ofinlegal.com/tools-calculators/cin-llpin-lookup/) and [MCA state abbreviation table](https://www.mca.gov.in/bin/dms/getdocument?mds=ufb472J7Xw4%252BNuStNOdCTQ%253D%253D&type=open) use different conventions. Real examples include [UR in an incorporation certificate](https://cdnbbsr.s3waas.gov.in/s35679fb79d04e9ed91e292858c54df4e8/uploads/2025/07/2025081825710525.pdf) and [TG in a SEBI filing](https://www.sebi.gov.in/sebi_data/commondocs/sep-2021/SeaGoldPA_p.pdf). The dictionary is deliberately inclusive of variants such as CT/CG, OR/OD, TG/TS and UR/UT/UK. An accepted alias is not evidence of issuance. The format guide exposes the whole list. |
| Year bounds | The product uses 1850 through the current calendar year in Asia/Kolkata. A [Supreme Court discussion, paragraph 15.16](https://api.sci.gov.in/supremecourt/2020/212/212_2020_31_1503_27229_Judgement_26-Mar-2021.pdf) describes the 1850 registration legislation. The lower bound is a plausibility check chosen for this app. Historical exceptions require a registry check. |
| LLP identifiers | [MCA FiLLiP instructions](https://www.mca.gov.in/content/dam/mca-aem-forms/instructionkits/Instruction%20Kit_Form%20FiLLiP.pdf) describe incorporation. [LLPIN format reference](https://datagalactica.com/blog/llpin-number-format-check-india) explains the serial convention and the lack of encoded attributes. The project requires the printed hyphen, as in the brief. |

Industry and registration fields are checked for digit count. No allocation check, company-class versus listing compatibility rule, historical code-by-year check or special ban on all-zero serials is imposed. Rejecting those as nonexistent would require more evidence. Newly introduced codes may require dictionary updates. Invalid rows show diagnostic hints about the likely family of identifier. Their decoded fields stay empty.

## Implementation decisions

- **Static modules.** A small form does not need a backend or build chain. Two modules keep the parser independently testable and easy to change. A real registry service would need a separate data source, credentials, rate controls and a privacy review.
- **Field checks.** A single pattern loses useful details. A correctly sized CIN can produce several errors with positions in one pass. A length mismatch is diagnosed before decoding shifted fields.
- **Input handling.** One physical line is one entry. The parser skips empty lines and accepts LF, CRLF or CR. It rejects Unicode lookalikes, inner spaces and typographic hyphens. ASCII-only case folding avoids accepting a non-ASCII character through Unicode expansion.
- **Correction.** Editing invalidates the last result set. The line selection uses the original offset, independent of filters and blank lines. A revision counter prevents late clipboard or file reads from overwriting newer input.
- **Scale.** The parser scans the input and uses a map for duplicate detection. Expected work and storage grow linearly with input size. Only 25 results are built into the DOM at once. Large imports and CSV generation still run on the main thread. A worker is a reasonable extension if real users report delays.
- **Data boundaries.** Input stays in page memory. The app has no analytics, external font service, local storage or API calls. It renders user strings with text nodes. CSV quotes are escaped and common formula prefixes are guarded with an apostrophe. Review unexpected files before importing them. Downloaded CSVs remain on the user's device.

## Defects found during development

| Reproduction | Observed failure | Change and regression check |
| --- | --- | --- |
| Check `U12-1234` | The first pass saw U followed by digits and gave a 21-character CIN error. | Give short dashed input priority when selecting diagnostics. The test now requires an LLPIN prefix error. |
| Remove L from `L17110MH1973PLC019786` | A generic unknown-format message hid the missing leading character. | Recognize the remaining CIN structure, report length 20 and explain the possible L/U prefix. |
| Click Paste, or inspect the form after loading a sample | The clipboard icon and button both had the ID `paste`. The event handler attached to the SVG symbol. | Rename the symbol, enforce unique markup IDs, then paste a two-row sample in a browser. |

## Verification

Run `node --test tests/*.test.mjs` from the repository root. The 35 tests include synthetic data and public examples. No network is needed. The tests check supported code mappings, multi-field failures, rollover at midnight in India, duplicate references, output quoting, 50,000 entries and over-limit rejection. Coverage of a mapping verifies code behavior, not official assignment of each code.

### Browser checks to repeat after changes

1. Check an empty box and confirm the guidance is visible. Select **Try sample** and check again. Expect five rows, three valid and two invalid.
2. Select **Invalid**, choose **Edit line** on line 5 and change the entry to `ABC-1234`. Recheck and expect one remaining error.
3. Paste a known CIN and LLPIN twice. Confirm the duplicate rows point to the correct first lines. Filter and export the repeats. Confirm the file contains only the matching data rows.
4. Use 26 or more rows, go to the next page, then select another filter. It should start at page one.
5. Try a UTF-8 TXT upload and an empty file. Confirm that no existing entries disappear. Block clipboard access and confirm manual paste remains available.
6. At 320, 390 and 590 pixels, check for clipping and readable labels. On desktop, compare the same rows with the headings. Open the guide, try Escape, and test dark mode and keyboard focus.
