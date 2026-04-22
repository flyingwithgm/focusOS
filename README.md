# FocusOS — Student Operating System

Mobile-first productivity app scaffold based on agreed product architecture:

- Home today engine
- Plan tasks
- Calendar events
- Schedule blocks
- Focus session execution loop
- Analytics from real persisted data
- Smart Hub recommendations
- Profile and courses

## Run

```bash
npm install
npm run dev
```

Then open the local Vite URL.

## Build + QA

```bash
npm run lint
npm run test
npm run smoke
```

See `DEPLOY_CHECKLIST.md` for release steps.

## Data

All data is saved to browser `localStorage` key `focus-os-state-v1`.

## Quality rule

See `FEATURE_CONTRACTS.md` for no-dead-feature release criteria.
