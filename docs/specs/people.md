# Spec: Sign-in and people

Part of the [Accountable spec](../spec.md), which summarizes the product and lists where every ID and design decision lives.

A small team shares one Accountable. Everyone signs in with an email and password, through Supabase Auth, and everyone can see and change everything: there are no roles or permissions. People are added, renamed and removed in Supabase's dashboard, not in Accountable, and there's no sign-up page.

## Record

A person who has signed in. Accountable keeps its own copy of each person it has seen, so it can show who added a record or changed it, including people who were later removed in Supabase (decision 20). The backend fills it in from each person's sign-in; nobody edits it in the app.

| Field | Type | Rules |
|---|---|---|
| id | text | The person's Supabase user id, from their sign-in |
| email | text, up to 254 | From their sign-in |
| display_name | text, up to 200 | The display name set for them in Supabase's dashboard, from their sign-in. Null when none is set |
| created_at, updated_at | timestamps | When the backend first saw them, and when their email or name last changed |

**The name shown** for a person, everywhere in the app, is their display name, or their email when they have none.

**Their initials**, on the menu button (MENU-1), come from the same name, up to two letters, in capitals: the first letter of the first word and of the last word ("Maria Lopez" is "ML", "Cher" is "C"). Without a display name, the part of the email before the `@` is split at dots, dashes and underscores and read the same way (`maria.lopez@` is "ML", `sam@` is "S").

## Business rules

| ID | Rule |
|---|---|
| RULE-16 | Every API route except `GET /api/health` needs a valid sign-in: a Supabase access token for this project, with a good signature and not expired, sent with the request. The backend takes the person (their id, email and name) from that token, never from the request's body, address or other headers. A request with no token, or a bad or expired one, is refused with `401` and reads or changes nothing. |
| RULE-17 | Each organization, contact, deal and activity records who added it (`created_by`) and who last changed it (`updated_by`), set by the backend from the person making the request (RULE-16). Adding a record sets both to that person. Any change to a record, including ticking a follow-up Done or moving a deal on the board, sets `updated_by` and `updated_at`. What the backend changes or writes because of that change is recorded against the same person: the `stage_change` and `status_change` entries (RULE-5, RULE-6) and a contact's status set by winning a deal (RULE-6). Other cards closing up or making room on the board (RULE-14) isn't a change to them. |

## Requirements

### Signing in

- **AUTH-1** Signed out, every address shows the sign-in screen in place of the page, including "Not found", and the address stays as it was. After signing in, the page at that address opens, so a link to a deal still leads to the deal (decision 21). Nothing from the team's data is loaded or shown before signing in.
- **AUTH-2** The sign-in screen has Email and Password fields and a "Sign in" button. Focus starts in Email, and Enter in either field signs in. While it works, the button reads "Signing in…". There's no sign-up, no password reset and no other way to sign in. Below the panel: "Need an account? Ask whoever runs Accountable for your team." Messages, in plain words:

  | When | Message |
  |---|---|
  | Email empty | Enter your email address |
  | Email doesn't look like one | Enter an email address like name@company.com |
  | Password empty | Enter your password |
  | Wrong email or password | That email and password don't match. Try again. |
  | Too many attempts | Too many attempts. Wait a minute, then try again. |
  | Supabase can't be reached, or answers with a server error | Couldn't reach the sign-in service. Check your internet connection and try again. |
  | Any other failure | Couldn't sign in. Try again. |

  The field messages show under their fields, as in [Forms](app.md#forms). The others show above the fields; after one, the password is cleared and focus goes to it. The wrong-password message never says which of the two was wrong.
- **AUTH-3** Once signed in, a person stays signed in in that browser, across refreshes, restarts and days, until they sign out or Supabase ends their session. The session renews itself while the app is open. Every tab in the browser shares it.
- **AUTH-4** Signing out (MENU-2) signs the person out in this browser: every open tab shows the sign-in screen, and the team's data held in the browser is dropped, so the next person to use it sees nothing until they sign in.
- **AUTH-5** If a session ends while the app is open (it can't renew, or the person was removed), the next request is refused and the app shows the sign-in screen at the same address, with "Your session has ended. Sign in to carry on." Changes not yet saved in an open form are lost.
- **AUTH-6** A person added in Supabase's dashboard, with an email and password, can sign in straight away. A display name set there shows from their next sign-in, or within the hour while they're signed in, when their session renews. A person removed there can't sign in again, and a session they already have stops working within the hour, when it next renews, because the backend checks tokens itself rather than asking Supabase each time.

### Who added it

- **WHO-1** Every record and activity shows who added it (RULE-17):
  - A record's page (ORG-2, CON-3, DEAL-3) shows, at the bottom of its details: "Added by Maria Lopez on 3 Dec 2026" and, when someone has changed it since, "Last changed by Sam Lee on 5 Dec 2026".
  - Each timeline entry (ACT-2) and each entry in the dashboard's recent activity (DASH-5) shows the name of the person who added it, system entries included.
- **WHO-2** The sample data has no one recorded as adding it (decision 24). Its records show "Added on 3 Dec 2026" with no name, and its timeline entries show no name, until someone changes them.
- **WHO-3** A person removed in Supabase keeps their name on everything they added or changed.

## Design decisions

**20. Accountable keeps its own list of people.** To show who added a record, the backend needs the names of people other than the one signed in. Supabase only gives other people's details to a request made with its secret key, which this change keeps out of the app's settings. So the backend keeps a `people` table and updates a person's email and name from their own token whenever they use the app. A person who has never signed in can't have added anything, so the list is always complete for what it needs to show. A name changed in Supabase shows once that person's session renews, within the hour.

**21. The sign-in screen shows at any address.** Rather than sending a signed-out person to a separate `/sign-in` address and back, each address shows the sign-in screen in place of its page. Links shared between the team, and the page a person was on when their session ended, open as soon as they sign in, with no address to carry through.

**24. The sample data has no one's name on it.** Supabase starts with the sample data, made before anyone signs in, so there's nobody to put on it. Rather than invent a person who doesn't exist in Supabase, its `created_by` and `updated_by` are empty, and the screens leave the name out.
