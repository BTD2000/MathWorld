# MathWorld Neon migration — security test checklist

Target: GitHub branch `neon-migration-test` and Neon branch `mathworld-test` only.

## Browser checks
1. Pull the latest `neon-migration-test` branch.
2. Start the site locally with Live Server (recommended), or use the test branch's preview if it is configured.
3. Log in using a test account whose role is `member`.
4. Open `security-test.html`.
5. Confirm it identifies the signed-in member, then click **Run security checks**.
6. Send back the pass/fail results.

The page performs only SELECT queries. It does not insert, update, or delete records.

## Separate UI checks
While still logged in as a member:
- Open `add-problem.html`: the form should be denied/hidden.
- Open `suggestions.html`: it should redirect away / deny access.
- Open `suggest-problem.html`: the member should be allowed to submit a suggestion (use a clearly marked test suggestion only if you are comfortable leaving it in the test database).

Do not test role escalation by manually changing your role to admin in the browser. That is intentionally excluded from this automated page because a broken protection could actually grant privileges. We can verify the role guard with a controlled rollback-based database test separately.

## Expected
- Own profile is readable.
- Other users' private solutions are not returned.
- Other users' pending suggestions are not returned.
- Public problems and news can be queried.
- Member cannot access problem-creation or suggestion-review screens.
