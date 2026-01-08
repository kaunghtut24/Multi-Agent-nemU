# Contributing to Agent Platform

Thank you for your interest in contributing to the Agent Platform! This document provides guidelines and instructions for contributing.

## Code of Conduct

- Be respectful and inclusive
- Focus on constructive feedback
- Follow best practices and conventions
- Test your code before submitting

## Getting Started

1. **Fork the repository**
   ```bash
   git clone https://github.com/kaunghtut24/Multi-Agent-nemU.git
   cd Multi-Agent-nemU
   ```

2. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

3. **Install dependencies**
   ```bash
   cd frontend
   npm install
   ```

4. **Set up environment**
   ```bash
   cp frontend/.env.local.example frontend/.env.local
   # Edit .env.local with your configuration
   ```

5. **Start development**
   ```bash
   docker-compose up -d
   cd frontend
   npm run dev
   ```

## Development Guidelines

### Code Style
- Use TypeScript for type safety
- Follow ESLint rules (run `npm run lint`)
- Format code with Prettier
- Use meaningful variable/function names
- Add JSDoc comments for public APIs

### Testing
- Write tests for new features
- Run tests before committing: `npm test`
- Maintain >80% code coverage
- Test error cases and edge cases

### Commits
- Use clear, descriptive commit messages
- Format: `type(scope): description`
  - `feat(auth): add JWT refresh tokens`
  - `fix(streaming): handle connection timeouts`
  - `docs(readme): update setup instructions`
- Reference issues when applicable: `fixes #123`

### Pull Requests
- Create PR against `develop` branch first
- Provide clear description of changes
- Reference related issues
- Include screenshots for UI changes
- Ensure all tests pass
- Request review from maintainers

## Feature Development

1. **Create issue** to discuss major changes
2. **Develop** on feature branch
3. **Test** thoroughly with integration tests
4. **Submit PR** with test results
5. **Address feedback** from reviewers
6. **Merge** to develop, then main

## Bug Reports

Include:
- Clear description of the bug
- Steps to reproduce
- Expected behavior
- Actual behavior
- Environment info (OS, Node version, etc.)
- Logs and error messages

## Performance Guidelines

- Profile before optimizing
- Use async operations
- Minimize bundle size
- Cache appropriately
- Monitor API response times

## Security

- Never commit secrets or credentials
- Use environment variables for config
- Validate all user inputs
- Sanitize error messages
- Report security issues privately

## Documentation

- Update README for user-facing changes
- Add API documentation for endpoints
- Include examples for new features
- Keep docs in sync with code

## Helpful Resources

- [README.md](./README.md) - Project overview
- [docs/API_REFERENCE.md](./docs/API_REFERENCE.md) - API documentation
- [docs/DEPLOYMENT_CHECKLIST.md](./docs/DEPLOYMENT_CHECKLIST.md) - Deployment guide
- [docs/TROUBLESHOOTING.md](./docs/TROUBLESHOOTING.md) - Common issues

## Questions?

- Check existing issues and PRs
- Review documentation
- Ask in discussions
- Contact maintainers

---

Thank you for helping make Agent Platform better! 🚀
