# Instructions for agents working on pmPLUS

Read README.md and docs/ before changing the project. Preserve the distinction between confirmed requirements and proposed defaults in docs/DECISIONS.md.

Build around a complete job workflow, rather than disconnected database screens. Do not add Salesforce integration, AI extraction, automated messaging, accounting integration, or a complex warehouse system to the trial scope.

The initial intake is a PDF attachment plus manual entry. Do not require an AI service or API key. Do not invent installer rates, acclimation durations, supplier lead times, or approval policies.

Keep work incremental and reviewable. Before implementation, record a concise architecture decision covering shared persistence, authentication, private file storage, deployment, cost, and recovery. A local-only browser demo does not satisfy the multiuser trial.

Use synthetic records in source control and tests. Keep secrets and real business documents out of commits and logs. Enforce permissions server-side, particularly installer rates and work-order editing. Preserve historical work-order values when rate defaults change.

Test business risks: reservation quantities, stock changes, work-order calculations/history, date-based attention rules, and competing edits. Check the primary workflow on desktop, tablet, and phone. Do not expand scope merely to fill out an application scaffold.

Report what changed, what was verified, and remaining limitations. Update planning documents when a deliberate decision changes them. Do not present proposed assumptions as user-approved facts.
