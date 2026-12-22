# Git Workflow, Sequential Commit Plan & PR Guide

Goal: a **public** repository whose history shows incremental work by every member, merged into
`main` through Pull Requests - not one "final upload" commit.

> **Honesty note:** each member should run *their own* commands from *their own* machine/GitHub
> account so the history shows real authorship. Do not backdate commits. If one person has to push
> everything, still keep the commits separate and describe who did what in the PR.

## 0. Branching model

```
main      protected - only changes via PR (reviewed by the Leader)
 └─ dev   integration branch
     ├─ feature/database   (Asis)
     ├─ feature/backend    (De Osio)
     ├─ feature/frontend   (Maranan)
     └─ feature/tests-docs (Santiago)
```

Merge order (because later branches need earlier files):
`feature/database` -> `feature/backend` -> `feature/frontend` -> `feature/tests-docs` -> **`dev` -> `main`**

## 1. Leader: create the public repo and protect `main`

1. GitHub -> **New repository** -> name `Group1_FP_PettyCashLiquidationSystem` -> **Public** -> do *not* add README.
2. **Settings -> Collaborators**: add Asis, De Osio, Maranan, Santiago (Write access).
3. After the first push (step 2 below): **Settings -> Branches -> Add branch ruleset / protection rule** for `main`:
   require a pull request before merging, require 1 approval, block force pushes.

## 2. Leader: initial commits on `main` and `dev`

Set `SRC` to the folder containing the finished project files (the unzipped package).

```bash
export SRC=~/Downloads/Group1_FP_PettyCashLiquidationSystem   # <-- adjust
mkdir Group1_FP_PettyCashLiquidationSystem-repo && cd Group1_FP_PettyCashLiquidationSystem-repo
git init -b main
git config user.name "Reinwald Marone Valeza"; git config user.email "<leader-github-email>"
git remote add origin https://github.com/<org-or-user>/Group1_FP_PettyCashLiquidationSystem.git

# Commit 1 - repository foundation
cp "$SRC/.gitignore" .
printf '# Departmental Petty Cash & Expense Liquidation System\n\nGroup 1 final project (work in progress).\n' > README.md
git add .gitignore README.md
git commit -m "chore: initialize repository with .gitignore and README stub"
git push -u origin main

# Create the integration branch
git switch -c dev
git push -u origin dev
```

Then apply the protection rule from step 1.3. Every member now clones:

```bash
git clone https://github.com/<org-or-user>/Group1_FP_PettyCashLiquidationSystem.git
cd Group1_FP_PettyCashLiquidationSystem
git config user.name "<Your Name>"; git config user.email "<your-github-email>"
export SRC=<path to the finished project folder>
```

## 3. Member 1 - Asis: `feature/database`

```bash
git switch dev && git pull origin dev
git switch -c feature/database
add() { for f in "$@"; do mkdir -p "$(dirname "$f")"; cp "$SRC/$f" "$f"; done; }   # helper: copy a file from SRC

add db/schema.sql
git add db/schema.sql && git commit -m "feat(db): add schema for departments, categories, cash advances and liquidations"

add db/seed.sql
git add db/seed.sql && git commit -m "feat(db): add seed data for departments, categories and sample advances"

add package.json .env.example
git add package.json .env.example && git commit -m "chore: add package.json and .env.example"

add src/config.js src/errors.js src/db.js
git add src && git commit -m "feat(db): add config loader and database connection with 503 error handling"

add db/init.js
git add db/init.js && git commit -m "feat(db): add db:init / db:reset setup script with seeded admin user"

git push -u origin feature/database
```
Open PR: `feature/database` -> `dev` (title: *"Database schema, seed data and setup script"*). Leader reviews and merges.

## 4. Member 2 - De Osio: `feature/backend`

```bash
git switch dev && git pull origin dev        # now includes the database work
git switch -c feature/backend
add() { for f in "$@"; do mkdir -p "$(dirname "$f")"; cp "$SRC/$f" "$f"; done; }

add src/validate.js src/middleware.js
git add src && git commit -m "feat(api): add input validation helpers and central error handler"

add src/services/advanceService.js
git add src && git commit -m "feat(api): add balance and status business rules for cash advances"

add src/routes/advances.js
git add src && git commit -m "feat(api): add cash advance CRUD and status transition endpoints"

add src/routes/liquidations.js
git add src && git commit -m "feat(api): add liquidation CRUD with over-liquidation and date checks"

add src/routes/lookups.js
git add src && git commit -m "feat(api): add department and category CRUD with in-use protection"

add src/routes/auth.js src/routes/dashboard.js src/app.js server.js
git add src server.js && git commit -m "feat(api): add login/session auth, dashboard totals and server entry point"

git push -u origin feature/backend
```
Open PR: `feature/backend` -> `dev`.

## 5. Member 3 - Maranan: `feature/frontend`

```bash
git switch dev && git pull origin dev
git switch -c feature/frontend
add() { for f in "$@"; do mkdir -p "$(dirname "$f")"; cp "$SRC/$f" "$f"; done; }

add public/index.html public/css/styles.css
git add public && git commit -m "feat(ui): add page shell, login screen and stylesheet"

add public/js/app.js
git add public && git commit -m "feat(ui): add dashboard and CRUD screens with search, filters, modals and live table refresh"

git push -u origin feature/frontend
```
Open PR: `feature/frontend` -> `dev`.
*(Tip: if you actually build the UI in stages, commit after each screen instead - more commits is better.)*

## 6. Member 4 - Santiago: `feature/tests-docs`

```bash
git switch dev && git pull origin dev
git switch -c feature/tests-docs
add() { for f in "$@"; do mkdir -p "$(dirname "$f")"; cp "$SRC/$f" "$f"; done; }

add tests/api.test.js
git add tests && git commit -m "test: add integration tests for validation, lifecycle, lookups and DB errors"

add README.md docs/GIT_WORKFLOW.md
git add README.md docs && git commit -m "docs: add full README and Git workflow guide"

# After taking real screenshots (see the user manual placeholders), save them as docs/screenshots/fig-01-login.png ... fig-12-*.png
git add docs/screenshots && git commit -m "docs: add user manual screenshots"
add docs/Group1_FP_PettyCashLiquidationSystem.docx
git add docs && git commit -m "docs: add project documentation (DOCX)"

git push -u origin feature/tests-docs
```
Open PR: `feature/tests-docs` -> `dev`.

## 7. Opening PRs (GitHub UI or CLI)

```bash
# GitHub CLI (optional)
gh pr create --base dev --head feature/database \
  --title "Database schema, seed data and setup script" \
  --body "Adds schema.sql, seed.sql, db/init.js and connection handling. Tested with npm run db:init."
```
UI route: push the branch -> click **Compare & pull request** -> base `dev` -> add description -> request the Leader as reviewer.

Leader: review, then **Squash/Merge** is *not* recommended (it collapses the commit history) -
use **"Create a merge commit"** or **"Rebase and merge"** to preserve each member's commits.

## 8. Final release: `dev` -> `main`

```bash
git switch dev && git pull origin dev
npm install && npm run db:reset && npm test      # sanity check before release
gh pr create --base main --head dev --title "Release v1.0 - Petty Cash & Liquidation System" \
  --body "Merges all feature branches: database, backend, frontend, tests and docs."
```
Leader approves and merges with **"Create a merge commit"**. Then:

```bash
git switch main && git pull origin main
git tag -a v1.0 -m "Final project submission" && git push origin v1.0
git log --oneline --graph --decorate -20      # screenshot this for the documentation
```

## 9. Evidence to screenshot for the documentation

- GitHub **Branches** page showing `main`, `dev` and the 4 feature branches
- **Commits** page (many separate commits from different authors)
- Each merged **Pull Request** (Conversation tab) and the final `dev -> main` PR
- Branch protection rule on `main`
