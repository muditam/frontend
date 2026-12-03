# Transcript-filled forms

Presales and Consultation display the same saved fields as before. An added banner identifies AI-filled values, shows original call evidence, and highlights fields that need checking. **Mark checked** confirms the current value as manually owned.

Untouched fields refresh every 30 seconds while the page is visible and on window focus. An agent's in-progress edits are preserved. Manual autosaves send changed fields only and run sequentially, avoiding stale whole-form writes erasing AI answers. Backend lock contention retries briefly; a persistent save failure is shown.

The frontend does not call a model or hold an AI/write secret. The companion LMS backend and intelligence worker changes perform extraction and persistence. Viewing a saved brief alone does not generate data. Prepare/refresh requests can asynchronously save answers from the latest available transcript.

Verification:

```sh
CI=true npm test -- --watchAll=false --runInBand --runTestsByPath src/LeadConsultation/ProcessTracker/useLiveCallForm.test.js
```

The tests cover partial saves, refresh protection, customer switching, save ordering, safe source rendering and confirmation.
