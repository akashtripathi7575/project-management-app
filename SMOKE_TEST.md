# Post-deployment smoke test

Use two disposable accounts with inboxes you control (A: owner, B: teammate), two
browser profiles, and a temporary workspace named `Launch smoke YYYY-MM-DD`.
Use real HTTPS URLs. Never paste tokens/passwords into tickets or screenshots.

## Before creating data

1. On the backend host run `npm run check:config`, then `npm run check:startup`.
   The second command connects to MongoDB, checks replica-set support/indexes,
   disconnects and exits; it does not send email or start a listener.
2. Run `npm run smoke:deployment -- https://YOUR_APP https://YOUR_API/api-v1`
   from `backend`. It checks health, direct frontend routes, security headers,
   unauthenticated API denials and CORS without creating data or sending email.
3. Confirm HTTPS certificates, production URLs and the configured email sender.

## User workflow (perform in order)

1. **Signup:** Register account A; confirm the success state and a single account.
2. **Email verification:** Login must be blocked until verification. Open the email
   link, then try it again: the second attempt must fail. Test resend with B and
   ensure the old link fails and the replacement succeeds.
3. **Login/session:** Login A in two tabs; refresh both and confirm session restoration.
4. **Profile:** Open account menu → **My Account**, update the name, refresh, and
   confirm it persists. Email must remain read-only.
5. **Password reset:** Request a reset, follow the inbox link, set a new password,
   and confirm old sessions are rejected on their next request. Reuse must fail.
6. **Password change:** Login again; reject an incorrect current password and
   mismatched confirmation. Change successfully; old password and sessions fail.
7. **Workspaces:** Create the smoke workspace and a second temporary workspace.
   Switch between them; refresh and verify selection/content isolation.
8. **Invitation:** Invite B as member. In B's browser, accept the email link; reuse
   and acceptance with a different email must fail. Also create/revoke a spare
   invitation and confirm that its link cannot be accepted.
9. **Projects:** In the smoke workspace create a project with a deadline. It must
   not appear in the second workspace.
10. **Tasks:** Create a task, assign B, set priority/labels and a due date one hour
    ahead. Edit it and verify the saved values after refresh.
11. **Kanban:** Drag between columns, reorder within a column, refresh to verify
    persistence, and test keyboard movement. Check an empty target column too.
12. **Collaboration:** As B add/edit a comment and checklist item. As A verify
    both and the activity timeline. Completing checklist items must persist.
13. **Notifications:** B sees assignment; A/B see relevant comments/status events
    excluding their own actions. Test read, read-all, deletion and unread counts.
14. **Role permissions:** As A change B to viewer. B can read but cannot create,
    edit, restore or delete content, including old comments. Confirm direct API
    mutations return 403 (not merely hidden buttons). Promote back to member;
    B may edit/restore but may not delete projects or manage members. A separate
    non-member must be denied project/task/workspace IDs.
15. **Archive:** Archive the project in settings; it leaves normal project lists
    and dashboard counts and appears in Archived with accurate task progress.
16. **Restore:** Restore from Archived; status becomes active, and it reappears
    in normal project views. Viewer restore must fail.
17. **Reminders:** While the test task is incomplete, run
    `npm run notifications:due -- --dry-run` on the backend host. It reports
    candidates without writes. Run `npm run notifications:due` twice; B should
    receive one due-soon notification. Delete that notification and run again:
    it must not reappear. Archived projects should produce no reminders.
18. **Scheduler:** Activate the platform job/timer and inspect the next scheduled
    run's aggregate logs and exit code. Confirm failure alerts are configured.
19. **Permanent deletion:** Archive again; cancel deletion once and verify the
    project remains. Then confirm deletion as A. Project/task URLs must be
    unavailable and child tasks/comments/activity/notifications removed.
20. **Removal:** Remove B; new task/comment notifications must not reach B and
    direct workspace URLs/API calls must deny access immediately.
21. **Logout:** Log out A. Other tabs must update, copied old bearer tokens must
    fail, and refreshing/back navigation must not reveal authenticated content.
    Logout intentionally revokes all sessions. Check the explicit error message
    when the network is offline (only local logout can succeed then).
22. **Responsive UI:** At 390px and desktop widths inspect dashboard, settings,
    archive, menus and forms. On desktop expand/collapse the sidebar; the round
    button must remain visible and clickable. Keyboard tab order/names must work.
23. **Cleanup:** Delete both temporary workspaces and dispose of test accounts
    through an authorized database/operator procedure. Check there are no child
    records left. Preserve only pass/fail results, versions and timestamps.

Repository integration tests use an isolated temporary MongoDB replica set and
test identities. They do not verify Resend DNS, inbox delivery, your hosting,
your production Atlas network permissions, or your scheduler activation.
