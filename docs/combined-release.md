# Combined frontend release

This branch combines frontend PRs #101 and #120: shipment presentation in source history, plus transcript-filled Presales/Consultation forms, original evidence, review warnings and protected partial manual saves.

Deploy after the combined LMS backend, before enabling the combined intelligence writer. No new frontend environment variable is required. Keep the existing production backend URL and rebuild:

```dotenv
REACT_APP_API_BASE_URL=https://YOUR-DEPLOYED-LMS-BACKEND
```

Never put provider, service or form-write keys in browser environment variables. Production URLs must not be localhost.

The combined intelligence PR contains the complete environment/rollout checklist in `docs/combined-release-deployment.md`. See `transcript-form-autofill.md` for form refresh, partial save and manual-confirmation behavior.
