# Contributing to SimpleAPK

Thanks for your interest in contributing! Here's how to get started.

## Development Setup

```bash
git clone https://github.com/clipy-dev/simpleapk.git
cd simpleapk
npm install
npm link  # makes 'simpleapk' available globally for testing
```

## Project Structure

```
simpleapk/
├── bin/simpleapk.js      # CLI entry point
├── src/
│   ├── commands/          # CLI command handlers
│   ├── core/              # Build engine, signing, analysis
│   └── utils/             # Logger, config, environment detection
├── package.json
└── simpleapk.yaml         # Example config
```

## How to Contribute

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Make your changes
4. Test your changes: `simpleapk doctor` and try building a sample project
5. Commit: `git commit -m "feat: add my feature"`
6. Push and open a Pull Request

## Commit Convention

We use [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` new feature
- `fix:` bug fix
- `docs:` documentation changes
- `refactor:` code restructuring
- `test:` adding or fixing tests
- `chore:` maintenance tasks

## Reporting Issues

Use the GitHub issue templates. Include:

- OS and version
- Node.js version (`node -v`)
- JDK version (`java -version`)
- Android SDK location and version
- Steps to reproduce

## License

By contributing, you agree that your contributions will be licensed under the GPL-3.0 license.
