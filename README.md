# Commandary

Keep the commands you use across projects in one local JSON library. Save a
recipe with the CLI, find it by workspace or keyword on Desktop, and preview
it from the keyboard with Quick Launcher. No account or server is required.

**Early development.** The CLI can create and edit recipes. Desktop and Quick
Launcher can search and preview them. Commandary does not execute saved
commands. Planned work includes editing recipes on Desktop, copying a
reviewed command from Quick Launcher and a read-only local MCP server.

See issue #171 in this repository for the Windows pilot checklist and
planned milestones. See the [Windows measurement guide](apps/desktop/README.md#measure-startup-separately-from-the-resident-launcher).

## Try it from source

Tested with Node.js 24.24.0 and pnpm 11.3.0. From the repository root,
run the following in Bash or PowerShell. The example creates a new file
in your home directory.
If that file already exists, choose a different name throughout.

```sh
pnpm install --frozen-lockfile
pnpm --silent --filter @commandary/cli cmdry init "$HOME/commandary-demo.json"
pnpm --silent --filter @commandary/cli cmdry add "$HOME/commandary-demo.json" command:status "Git status" "git status --short"
pnpm --silent --filter @commandary/cli cmdry search "$HOME/commandary-demo.json" status
```

Look for **Git status** in the search results. The last argument to `add` is
stored as text. Keep secrets out of recipes and shell history. The library is
plain JSON, even when previews hide sensitive values.

## Open the same library on Desktop

Use a graphical session. Linux needs the Electron runtime libraries, including
NSS, NSPR and ALSA (on Ubuntu 24.04, `libnss3`, `libnspr4` and `libasound2t64`).
Build the interface and pass the same path to Electron.

```sh
pnpm --filter @commandary/desktop build
pnpm --filter @commandary/desktop window "$HOME/commandary-demo.json"
```

With Desktop open, press **Ctrl+Shift+Space**, type `status`, and press
**Enter** to preview the recipe. **Esc** hides the launcher. If the shortcut
is taken, Commandary tries **Ctrl+Alt+K**. Use **Cmd** in place of **Ctrl** on
macOS. Starting Desktop without a path creates a default library on first use.

## Support and contributions

For help with Commandary, email [support+commandary@codefusion.cl](mailto:support+commandary@codefusion.cl).

If a bug could expose a secret or compromise a command library, follow the
[private reporting instructions](SECURITY.md) before opening an issue.

For a regular bug report, include your OS, tool versions, steps, and expected and
observed results. Use fictional recipes. Keep private libraries, credentials,
and unredacted logs out of issues and pull requests.

See [local development](docs/operations/local-development.md) for CLI examples
and [the shared core boundary](docs/adr/0002-shared-core-domain-boundary.md)
before changing an adapter. Run `pnpm typecheck` and `pnpm test` for code
changes. Include the checks you ran in your pull request.

## License

[Apache License 2.0](LICENSE) · [NOTICE](NOTICE)

Commandary and Commandary by CodeFusion are product and brand names of CodeFusion.
