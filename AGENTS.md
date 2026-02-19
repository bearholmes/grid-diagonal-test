# Repository Guidelines

## Project Structure

- Source files are under `src/`.
- Entry list page is `src/index.html`.
- Task pages are `src/t1/index.html` and `src/t2/index.html`.
- Local dev server is configured in `gulpfile.js` and serves the `src/` directory.

## Workflows

### 1) Local Development Loop

1. Install dependencies.
2. Start the web server.
3. Open the target page in a browser.
4. Make a small change.
5. Refresh and verify behavior manually.
6. Repeat until done.

### 2) Page Update Workflow

1. Edit only the page(s) needed in `src/`.
2. Keep existing inline-script style and naming unless a change requires otherwise.
3. Verify both:
   - root list page (`/`)
   - changed task page (`/t1` or `/t2`)

### 3) Pre-PR Verification

1. Confirm server starts without errors.
2. Confirm changed page loads and basic interaction still works.
3. Confirm no unrelated file changes are included.

## Commands

- `npm install`
  - Install project dependencies.
- `npx gulp`
  - Start default task (`webserver`) with live reload.
- `npx gulp webserver`
  - Start the web server task explicitly.
- `npx gulp --tasks-simple`
  - List available gulp tasks.
- `npm test`
  - Placeholder script; currently exits with error by design.

## Notes

- There is no automated test suite in this repository yet.
- Favor small, surgical changes and manual verification for now.
