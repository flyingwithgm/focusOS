# FocusOS Deploy Checklist

## 1) Preflight
- Run `npm run lint`
- Run `npm run test`
- Run `npm run smoke`

## 2) Manual QA (Production Build)
- Run `npm run preview`
- Verify Home, Plan, Calendar, Schedule, Analytics, Smart, Profile
- Start a focus session, refresh page, confirm session is restored
- Pause/resume focus with keyboard (`Space`)
- Complete focus with keyboard (`Ctrl/Cmd+Enter`)
- Test undo flow after deleting task/block/course
- Toggle dark/light theme and confirm readability

## 3) PWA Checks
- Confirm app is installable (manifest present)
- Confirm service worker registers successfully
- Confirm cache updates after new app version deploy

## 4) Release
- Bump package version in `package.json`
- Build and deploy `dist/`
- Hard refresh once (`Ctrl+F5`) after deploy validation
