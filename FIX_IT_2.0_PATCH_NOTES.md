# FIX IT 2.0 – Patch Notes

## Changes in this update

### Registration and login
- Registration accepts the existing Student and Teacher choices.
- Teacher registrations are stored with the `user` role so they match the existing login role and `home-user.html` dashboard.
- Usernames are unique within the selected role, not globally. The same username may be used by Student and Teacher accounts separately.
- Duplicate checks are case-insensitive and preserve reserved demo accounts within their own roles.
- Login account lookup normalizes the legacy `teacher` role to `user` for compatibility.

### Admin user management
- Added Student to the role filter and role selector.
- Added Student and Teacher role labels to the user list.
- Duplicate username validation in user management now checks username + role.

### Cross-page profile and date consistency
- Added `role-profile-date.js` and loaded it on all 31 authenticated pages.
- The helper reads the active per-tab `repairUser` session and synchronizes available profile name/avatar elements.
- Date formats follow each role's dashboard convention:
  - Admin and Staff: day, full month, Buddhist Era year; no weekday.
  - Technician: weekday, day, full month, Buddhist Era year.
  - Student and Teacher/User: day, abbreviated month, Buddhist Era year.
- Updated the Staff request page avatar to expose a shared element ID so the logged-in user's initial can be displayed.
- Added a Student role badge style.

## Validation performed
- All JavaScript files passed `node --check`.
- All 31 authenticated HTML pages include the shared profile/date helper.
- All local JavaScript references in HTML resolve to files in this package.
- Username-role duplicate rules passed 5 focused logic checks.
- ZIP integrity checked after packaging.

## Validation limitation
Interactive browser testing was attempted but browser navigation was blocked by the execution environment. Therefore, this package has passed static and focused logic checks, but a complete end-to-end test of every page still needs to be performed in the user's browser.
