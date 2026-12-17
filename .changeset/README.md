# Changesets

Each PR that changes what users get adds a changeset: run `pnpm changeset`, pick the bump and write one line for the changelog. While the package is 0.x, a breaking change is a minor bump.

On main, the release workflow gathers pending changesets into a "Version packages" PR. Merging that PR publishes the new version to npm.
