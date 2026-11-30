# Pending CI workflow

`ci.yml` in this folder is the project's GitHub Actions workflow (lint, typecheck, unit tests,
content validation, build). It runs on every push to `main` and on every pull request.

It is parked here because the integration that published this repository cannot write files
under `.github/workflows/` (GitHub requires a special `workflows` permission for that).

## Activate it (one step, in the GitHub web UI)

1. Open this pull request's branch (`chore/repo-setup`) on GitHub and open `.github/workflows-pending/ci.yml`.
2. Click the pencil (Edit) icon. In the file name box, change the path to `.github/workflows/ci.yml`.
3. Commit to the `chore/repo-setup` branch (not to `main`).

CI then runs on the pull request. Delete this README in the same or a later commit.
