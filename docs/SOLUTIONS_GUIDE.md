# Solution writing guide — Bangla, Physics / Chemistry / Math

Start each session with something like:
"Follow docs/SOLUTIONS_GUIDE.md and do the next 3 Physics batches."

## Scope
- Write a new solution for **every** Physics, Chemistry and Math question.
- Bangla (`bn`) only, for now.
- Go one subject at a time: Physics, then Chemistry, then Math. The user may change this order.

| Subject | Questions | Batches |
|---|---|---|
| Physics | 836 | 88 |
| Chemistry | 836 | 88 |
| Math | 608 | 64 |

## Where things are
- **`content/solutions/bn/<subject>.json`**: the new solutions. Each entry looks like `{ "<key>": { "s": "...", "flag": "..." } }`.
  - The key is `set|type|exam|n`. Examples: `F1|MCQ|Physics · Paper Final I|7` and `1|Written|03|2`.
  - `flag` is optional.
- **`content/solutions/PROGRESS.md`**: one line for each finished batch.
- **`tools/solgen.py`**: lists batches, prints a batch and checks the files.
- **`build_data.py`**: merges the solutions into `content/qdata.json` as field `x`. The app shows the new solution ("সমাধান"). An "Old solution" button on the right of the solution header swaps in the original solution with its marks distribution, and a "New solution" button swaps back. The original `s` is never changed or removed.

## Batches
- **MCQ:** 15 questions per batch. **Written:** 4 per batch.
- **Batch id format:** `<SUBJ>-<SOURCE>-<TYPE>-<NN>`. For example, `PHY-F1PF1-MCQ-01` is Physics, Final Set 1, Paper Final I, MCQ, batch 1. `CHE-W2W07-WR-01` is Chemistry, Weekly Set 2, Week 07, Written.
- **Order within a subject:**
  1. Final MCQ: Paper Final I, then Paper Final II, then Subject Final. Set 1, then Set 2. Math has the attempted set `FA` only.
  2. Final Written, same order.
  3. Weekly MCQ: Set 1 W01 to W10, then Set 2.
  4. Weekly Written, same order.
- `solgen.py next` always gives the first batch that is not complete.

## Per-session workflow
1. Run `python3 tools/solgen.py status <subject>`.
2. Run `python3 tools/solgen.py next <subject>`, or `show <BATCH-ID>`. It prints, for each question:
   - the key
   - the Bangla question and options
   - the answer key
   - the old solution
   - the full paths of every image
3. **Open every listed image with the Read tool** before solving.
4. Solve and verify each question by the accuracy rules below, then write the solution.
5. Write the batch file in the session scratchpad, named `<BATCH-ID>.json`. It holds `{key: {"s": ..., "flag"?: ...}}`.
   - `python3 tools/solgen.py verify <subject> <file>` checks it without saving.
6. Save it with `python3 tools/solgen.py add <subject> <file>`.
   - `add` validates again, merges into the subject file and keeps existing entries.
   - It logs each finished batch in `content/solutions/PROGRESS.md` automatically.
   - It is safe to run from several agents at once (it uses a lock).
7. Run `python3 tools/solgen.py check <subject>`, fix every error, and tell the user about any flags (`solgen.py flags <subject>`).
8. Commit only when the user asks, e.g. `Solutions: MAT-FAPF1-MCQ-01..04`.
9. To publish, run `python3 build_data.py`, then rebuild the api container: `docker compose up -d --build api`.

## Running batches with parallel agents
The main session acts as coordinator. Agents never pick their own batch.
1. **Coordinator:** run `python3 tools/solgen.py pending <subject> N` to get N batch ids. 4 agents at a time is a good number.
2. **Coordinator:** start one agent per batch id, all in one message so they run in parallel. Each agent gets:
   - its exact batch id;
   - the instruction to read this guide fully first;
   - the scratchpad path for its file (`<scratchpad>/<BATCH-ID>.json`) and for the SymPy venv. Create the venv once, before starting the agents.
3. **Each agent:**
   1. Runs `solgen.py show <BATCH-ID>`, never `next`.
   2. Reads every image, solves, verifies and writes the file.
   3. Runs `verify` until it passes, then `add`.
   4. Reports back the batch id, the count, and every flag with its reason.
   Agents do not edit anything else, do not run `build_data.py`, do not commit and do not touch other batches.
4. **Coordinator, after all agents finish:**
   1. Run `check <subject>` and `status <subject>`.
   2. Read 2–3 solutions from each batch to spot-check the style (one statement per line, `\dfrac`, Bangla).
   3. Redo any batch that failed.
   4. Run `build_data.py`, rebuild the api container, and report to the user.

## Format rules

### One statement per line, never a paragraph
This is the main rule for readability.
- Every sentence, step, equation or fact starts on a **new line**.
- Never join two steps or two ideas on one line.
- No line should be longer than one idea. If a line needs "এবং / তাই / অতএব" to join two thoughts, split it into two lines.
- Put a blank line between big sections and between sub-parts (ক, খ, …). Do not put blank lines inside one section.
- Long equation chains: put each `=` step on its own line when it helps reading.

### Language and markup
- Write in **Bangla**, in simple student language.
  - Keep textbook terms.
  - An English term may be added in brackets the first time, e.g. "ভরবেগ (momentum)".
- Use **plain text only**. Markdown does not render, so there are no `**`, `#`, `-` or `*` bullets and no tables.
- Section labels such as `মূল ধারণা:` and `ধাপ ১:` are plain text.
- Put all math inside `\( ... \)`. Use `\[ ... \]` only for a long display equation.
  - Every opening delimiter must close.
  - Use LaTeX the way the existing data does: `\times`, `{10}^{-3}`, `\sqrt{}`, `\text{}`.
  - **Fractions: always use `\dfrac{}{}`, never `\frac`.** Inline `\frac` renders too small to read on a phone. `solgen.py check` rejects `\frac`.
- Write units on every value, e.g. `\(20\ \text{m s}^{-1}\)`.
- Use the option letters **A / B / C / D**, as the app shows them.
- Never include "নম্বর বণ্টন" or marks. Never mention AI.

### MCQ template
```
সঠিক উত্তর: B) <option text>

মূল ধারণা: <the law, formula or concept used>
<why it applies here, on its own line>

সমাধান:
দেওয়া আছে, ...
ধাপ ১: ...
ধাপ ২: ...
সুতরাং, ... = ...

অন্য অপশন কেন ভুল:
A) ...
C) ...
D) ...

টিপস: <a shortcut, a time-saver or a common mistake>
```
- The first line must be exactly `সঠিক উত্তর: X) ...`. The checker reads it.
- `অন্য অপশন কেন ভুল` is only for theory or concept questions. Skip it for pure numericals.
- `টিপস` is optional, one or two lines.
- Length: about 6–14 short lines.

### Written template
```
মূল ধারণা: ...
...

দেওয়া আছে,
...
নির্ণেয়: ...

সমাধান:
ধাপ ১: ...
ধাপ ২: ...

উত্তর: ...

বিকল্প পদ্ধতি:   (optional, short)
...

টিপস: ... (optional)
```
- **Questions with sub-parts (ক/খ/গ):** repeat the block for each part. Start each part with `(ক) <what is asked>` and put a blank line between parts.
- **Proof questions ("দেখাও যে"):** end with `সুতরাং, ... (দেখানো হলো)`.
- Explain every step the old solution skipped. Add no filler.

### Example (MCQ, numerical)
```
সঠিক উত্তর: C) \(0.02\ \text{mm}\)

মূল ধারণা: কোনো যন্ত্র দিয়ে তার লঘিষ্ঠ গণনার চেয়ে ছোট মান নির্ভুলভাবে মাপা যায় না।
মাপা যায় শুধু লঘিষ্ঠ গণনার পূর্ণ গুণিতক মান।

সমাধান:
দেওয়া আছে, লঘিষ্ঠ ধ্রুবক \(= 0.01\ \text{mm}\)
A) \(0.005\ \text{mm} < 0.01\ \text{mm}\), তাই মাপা যাবে না।
B) \(0.001\ \text{mm} < 0.01\ \text{mm}\), তাই মাপা যাবে না।
D) \(0.002\ \text{mm} < 0.01\ \text{mm}\), তাই মাপা যাবে না।
C) \(0.02\ \text{mm} = 2 \times 0.01\ \text{mm}\), তাই নির্ভুলভাবে মাপা যাবে।

টিপস: যে মান লঘিষ্ঠ গণনার পূর্ণ গুণিতক, শুধু সেটিই নির্ভুলভাবে মাপা যায়।
```

## Accuracy rules (the most important)
1. **Solve the question yourself first**, then compare with the key.
   - **MCQ:** compare with the answer letter `a`.
   - **Written:** compare with the final answer in the old solution.
2. **Read every image** that the question, its options or its old solution use. Never guess a figure.
3. **Check every non-trivial calculation with Python** in the scratchpad, not in the repo.
4. **If your answer differs from the key,** recheck once.
   - If it still differs, write the solution for the answer you believe is correct.
   - Set `"flag": "key-mismatch: key=C, mine=B, <reason>"`.
   - Never bend a solution to fit a wrong key.
5. **If the question is broken** (missing text, unreadable figure or a wrong value), solve what can be solved and set `"flag": "question-issue: <what>"`.
6. **Chemistry:** write balanced equations and IUPAC names. Show state symbols only when they matter.
7. **Math:** show every algebra step a student cannot do mentally.
8. **Math specifics** (Higher Math has three papers: Paper Final I, Paper Final II and Subject Final; there is only one set, `FA`):
   - **Verify with SymPy:** derivatives, integrals, limits, determinants, roots, complex numbers and trigonometric identities. Install it once per session in a scratchpad venv: `python3 -m venv <scratchpad>/venv && <scratchpad>/venv/bin/pip install sympy`. Never install into the project.
   - **Calculus:** name the rule used (chain rule, by-parts, substitution) on its own line before applying it. For definite integrals, show the limits being substituted.
   - **Coordinate geometry and conics:** write the standard form first, then read off centre, radius, focus, eccentricity and so on, one per line.
   - **Statics and dynamics** (Lami's theorem, resultant forces, projectiles): read the figure, write the force components or the Lami ratio, then solve.
   - **Combinatorics and probability:** say in words what is being chosen or arranged before writing \(^{n}P_{r}\) or \(^{n}C_{r}\).
   - **Proofs and "show that" questions:** start from one side and reach the other, one transformation per line. End with "(দেখানো হলো)" or "(প্রমাণিত)".
   - **MCQ shortcuts:** when a quick method exists (putting a value in the options, eliminating options by symmetry or dimension), give the full method first, then the shortcut under `টিপস:`.
9. **Physics:** use SI units, and use the value of g the question gives. If it gives none, use \(9.8\ \text{m s}^{-2}\) and say so.
