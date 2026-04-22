# Focus OS Feature Contracts

This project follows a strict no-dead-feature policy: if a feature is visible, it must be functional.

## Global Contract

- Data wired: Feature reads and writes real state.
- Action wired: At least one real user action changes persisted state.
- Feedback wired: User sees updated UI on success/failure.
- Cross-screen wired: Related screens update from the same data source.
- Tested: Happy path and one failure path are verified.
- Observable: Action contributes to analytics inputs.

## Screen Contracts

### Home

- Shows today summary from `tasks`, `focusSessions`, and profile target.
- Focus session can be started from Home and writes a `focusSession` on completion.
- Session outcomes (`done`, `partial`, `reschedule`) update linked task/schedule data.

### Plan

- Creating a task writes a persisted `task`.
- Task actions (`start`, `schedule`, `mark done`, `delete`) are functional.
- Task completion status updates Home, Analytics, and Smart Hub.

### Calendar

- Creating an event writes a persisted `event`.
- Upcoming event list is sorted by date and reflects saved state.

### Schedule

- Creating a block writes a persisted `scheduleBlock`.
- Starting a block launches a focus session tied to block task.
- Completing a focus session can mark matching block as done.

### Analytics

- Metrics derive only from persisted entities.
- No hardcoded summary values.
- Completion, adherence, and risk values update after state changes.

### Smart Hub

- Recommendations derive from current state (overdue, pace, streak risk, urgent deadlines).
- Every recommendation maps to an actionable next user step.

### Profile

- Name and weekly target are persisted and reflected in Home/Analytics.
- Courses can be added and removed.
- Course deletions clear course references from tasks.

## Release Gate

A feature is releasable only when all contract points are satisfied.
