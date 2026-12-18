// Account creation is paused while the waitlist runs (decision 18 December 2026):
// every "start" button leads to /waitlist and /signup redirects there.
// Set to true to reopen signups.
export const SIGNUPS_OPEN = false;
export const START_PATH = SIGNUPS_OPEN ? "/signup" : "/waitlist";
