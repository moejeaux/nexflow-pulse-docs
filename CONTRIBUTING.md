# Contributing to NexFlow Pulse Documentation

Thank you for your interest in improving the NexFlow Pulse documentation! This guide will help you get started.

## Ways to Contribute

### 📝 Documentation Improvements

- Fix typos, grammar, or unclear explanations
- Add missing information
- Improve code examples
- Translate documentation

### 🐛 Bug Reports

If you find errors in the documentation or examples:

1. Check existing [issues](https://github.com/nexflow/pulse-docs/issues) to avoid duplicates
2. Open a new issue with:
   - Clear description of the problem
   - Steps to reproduce (if applicable)
   - Expected vs actual behavior

### 💡 Feature Requests

Have ideas for new documentation or examples?

1. Open an issue describing your idea
2. Explain why it would be helpful
3. Include any relevant use cases

## Making Changes

### Prerequisites

- Git installed
- Node.js 18+ (for running examples)
- Familiarity with Markdown

### Workflow

1. **Fork** the repository
2. **Clone** your fork:
   ```bash
   git clone https://github.com/YOUR_USERNAME/pulse-docs.git
   cd pulse-docs
   ```
3. **Create a branch**:
   ```bash
   git checkout -b fix/typo-in-readme
   ```
4. **Make your changes**
5. **Test** any code changes:
   ```bash
   cd examples
   npm install
   npm run typecheck
   ```
6. **Commit** with a clear message:
   ```bash
   git commit -m "docs: fix typo in API reference"
   ```
7. **Push** and create a Pull Request

### Commit Message Format

We follow [Conventional Commits](https://www.conventionalcommits.org/):

- `docs:` – Documentation changes
- `fix:` – Bug fixes in examples
- `feat:` – New examples or documentation sections
- `chore:` – Maintenance tasks

Examples:
```
docs: add Python example for job creation
fix: correct endpoint URL in http-examples
feat: add webhook verification guide
```

## Style Guide

### Markdown

- Use ATX-style headers (`#`, `##`, etc.)
- Use fenced code blocks with language hints
- Keep line length reasonable (~100 chars)
- Use tables for structured data

### Code Examples

- Include clear comments
- Use realistic but safe example data
- Never include real API keys or secrets
- Test all code before submitting

### API Documentation

- Keep request/response examples up to date
- Document all fields with descriptions
- Include common error scenarios

## Questions?

- Open an issue for questions
- Join our [Discord](https://discord.gg/nexflow) for real-time help
- Email: docs@nexflowapp.app

---

Thank you for contributing! 🙏
