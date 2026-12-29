# Working on The Fifth Postulate

- The four `20261226-fifth-*` directories are independent projects. See [CONTRIBUTING.md](CONTRIBUTING.md) for their build commands. Keep the Chinese in-game copy and existing module boundaries intact when making unrelated changes.
- Use Node.js 24. From the repository root run `node tools/check.mjs`, or append the affected modules, for example `node tools/check.mjs game world`. The regular suite uses Node built-ins. There is no root npm install step.
- For a local game preview run `node 20261226-fifth-game/tools/serve.cjs` and open `http://127.0.0.1:8617/`. Test the standalone `play.html` separately when changing the offline build.
- Edit sources before rebuilding generated files. The game pins snapshots under `vendor/`. A change in a sibling project does not update those snapshots automatically. The world atlas embeds its README and manuals. Rebuild it after editing those documents.
- Browser, GPU and math handbook checks are separate from the regular suite. Specify which checks you ran. Keep personal saves, raw browser profiles, machine paths, credentials and unredacted captures out of commits and public reports.
