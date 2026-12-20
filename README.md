# Bachelor backend

This is my bachelor project, a web platform made specially for the Faculty of Mathematics and Computer Science of the University of Bucharest. It features a way for students to find the coordinating teachers that will help them write the end of study paper. It also allows students and teachers to upload the sign up documents, including the generation of some of these documents. Evaluation committees can then grade the papers and generate the committee catalogs.

This is the backend app, made with Node.js, written in TypeScript. It uses Express to expose an HTTP API that's used to communicate with the frontend app.

[Check out the frontend app here](https://github.com/haginus/bachelor)

## Configuration

Clone this project, then then copy the `.env` file into `.env.local`:
```
cp .env .env.local
```
After this, open the `.env.local` file and edit the environment variables to match the database you're connecting to and the mail server. Also, change the secret key.

### Warning!

Adding students and teachers won't work unless you have a mail server set up. If you don't have a mail server or simply don't want to configure one for this app, consider using [mailhog](https://github.com/mailhog/MailHog), a mail catcher/testing tool.

## Running the app

Run `npm run start:dev` to run the app in development mode.

## Build the app

Run `npm run build` to build the app. Then, you can run it in production by exporting the `NODE_ENV=production`
environment variable in your bash and running `npm run start`.

## Examination sessions

Each examination session is a row in `exam_session`, which also holds its settings. Only one
is active (`closedAt` is null). Submissions, offers, committees and logs refer to their
session, and papers and documents refer to a submission.

`SessionSettingsService.getSettings()` returns the current session. Everything that belongs to
a session has to be searched only in that one, including when searching by ID, so that the data
of closed sessions cannot be changed by mistake.

Administrators and secretaries can look at a closed session by sending its ID in the
`X-Exam-Session` header. `SessionSelectionGuard` refuses any request that could change something,
unless the handler has `@AllowInClosedSession()`. Handlers that have `@SessionIndependent()`, such
as signing in, ignore the header. Students only see their own results, and graduates can still
sign in for that.

A submission is a student's registration for a session. It holds their documents and whether
they were accepted. It is kept if the student changes their paper, so they do not have to upload
the same documents again.

The papers page only shows which student works with which teacher. Staff check the documents and see
the grades in submissions (`GET /submissions/overviews`). `SubmissionOverviewsService` calculates the
grades in SQL, so that they can be filtered and sorted. It has to follow the same rules as
`getExamResult`, which is used for catalogs and for the saved results.

Starting a new session closes the active one without deleting anything:

- the grades and the result of each student that took part are saved in `submission_result`;
- students that passed are marked as graduates, the others take a copy of their paper to the new session;
- the final report is saved in `storage/session-reports`, without the uploaded documents, which stay
  in `storage/documents`. It is generated in the background and, if that fails, again when the app starts.

### Equivalation

For domains with a written exam, a student that passed only one part can ask to use its grade in
a later session. Students whose average was too low may have passed both, but they can only keep
one. Administrators and secretaries review the requests in `equivalation_request`, and can add
grades from sessions that are not in the platform.

An approved grade is copied to `equivalatedPart` and `equivalatedGrade` of the submission:

- `getExamResult` uses it instead of the grade of that part, so the catalogs and the closing of the
  session do too. Catalogs mark it;
- students with an equivalated written exam are left out of grading and its catalog;
- an equivalated paper is the one from the session in which it was graded. It cannot be changed or
  assigned to a committee, and its files are not required again.

The grade is only valid for that session. If the student fails again, they can send another request,
for the session in which the grade was given.

The `ExamSessions1797770000000` migration turns the existing settings into the first session. It
cannot be reverted, so back up the database first.

## Internationalisation

The API uses the same `nestjs-i18n` setup as FMI Identity. Romanian (`ro`) is the
default; British English translations use `en`. The `Accept-Language` header selects
the request language, including regional tags such as `en-GB` and `ro-RO` and weighted
preferences. Missing or unsupported languages fall back to Romanian.

Translation resources live in `src/i18n/resources` and are compiled with the app.
Both catalogues must have matching keys and interpolation placeholders. Use the typed
`translate` helper from `src/i18n/translate.ts` to resolve a message in the current
request context. Calls outside a request use Romanian:

```ts
translate('common.validation.minLength', { property: 'Parolă', constraints: [8] });
```

`AppI18nModule` registers the global validation pipe and exception filter. Validation
keeps transformation, whitelisting and the existing user-role groups. Default validator
messages, nested field names, CSV row validation and standard HTTP/parse-pipe errors
are translated. Error responses retain their status codes and payload shape, include
`Content-Language`, and unexpected exceptions continue to be reported to Sentry.
Service errors use the domain-specific keys under `errors` in both catalogues. Their
HTTP status codes, authentication error codes and structured response details are
preserved. Dynamic values (IDs, topic names, MIME types and CSV column names) are
passed as interpolation arguments. Missing-document errors resolve document titles
in the request language.

For explicit validator messages, use a callback so the language is resolved when
validation runs, rather than at application startup:

```ts
@Max(10, { message: () => translate('common.validation.initialGradeRange') })
```

`src/i18n/types.ts` defines `AppLocaleId`, language normalisation and the
`TranslatableString` map (`{ ro: string; en: string }`). Required document titles and
optional upload instructions use this map in both the definitions and each submission's
stored `requiredDocuments` snapshot. The API always returns both languages; the frontend
selects the display text with its `translate` pipe. Archive and download filenames,
official reports and document titles in Romanian emails explicitly use `ro`.

The `TranslateRequiredDocuments1795197815973` data migration updates existing snapshots
by document name, including soft-deleted papers. It distinguishes the `paper` title by
paper type and liquidation-form instructions by the stored copy requirement. All rows
are checked before any updates; an unknown document name or paper variant aborts with
the affected paper ID. Other requirement fields are preserved. The migration contains
a frozen translation snapshot, and reverting it restores Romanian strings. Run the
migration with the backend/frontend update before serving the new document contract.

`nestjs-i18n` is pinned to `10.6.0`. The patch in `patches/` adds resource typing through
module augmentation, matching FMI Identity. `postinstall` applies it with
`patch-package --error-on-fail`; installations that disable scripts must run
`npm run postinstall` before building. Docker copies the patch before installing packages.

## Users and enrollments

The model follows FMI Identity. A row in `users` is a person, identified by a unique email
address, with any number of `roles`. Each former student row is now a row in `enrollments`, which
holds the academic data; papers, submissions and applications belong to an enrollment.
`identityId` links users, enrollments, study programs and domains to FMI Identity and stays empty
until they are linked.

A session acts in one *area*: a staff role, or one enrollment. The access token carries it as
`type` and `enrollmentId`. Everyone can sign in: users with a single area enter it directly, the
others start without one (`type` is `null`). `GET /auth/areas` lists the available areas and
`POST /auth/switch` (`{ type, enrollmentId }`) enters one. Without an area, every endpoint is
refused unless it is public or marked with `@AllowWithoutArea()`.

`/users` manages everyone. Administrators have full access. Secretaries manage students only: they
list them with `?role=student`, and they cannot edit the personal details of staff members, even if
these are also students. Teachers can search for students during the allocation period.

| Endpoint | |
| --- | --- |
| `GET /users` | Paginated list with the active enrollments of each user. `role` and enrollment filters. |
| `GET /users/lookup?role=teacher` | IDs and names only, to pick a teacher. |
| `GET /users/:id` | All enrollments and, for teachers, their counters. |
| `POST /users` | Adds a user with personal details, `roles` and `enrollments`. |
| `PUT /users/:id` | Saves the same data in one step. `enrollments` is the complete list: those with an `id` are updated, those without one are added and the missing ones are removed. Without `roles` or `enrollments`, these stay the same. |
| `DELETE /users/:id` | Blocks and hides a user (see below). |
| `POST /users/import`, `GET /users/import/specification` | CSV import for `role` `student` or `teacher`. |

Users linked to FMI Identity (`identityId` is set) are managed there. They can only be viewed here:
their details, roles and enrollments cannot be edited, they cannot be deleted, and CSV imports
report an error for them. The overall average, which FMI Identity does not store, is set when the paper is validated.

A user with the `student` role must have at least one enrollment. Removing the role also removes the
enrollments (they are archived with `deletedAt`). An enrollment that has a paper cannot be removed. Secretaries only add students, and
do not choose roles.

Deleting a user sets `disabledAt`, clears the `roles` and archives the enrollments. The record is
kept, and adding a user with the same email address restores it. Users that have papers or are part
of committees cannot be deleted, and neither can one's own account. Secretaries cannot delete
students that also have other roles. When a new session begins, the enrollments of the students that
passed get a `graduatedAt` date instead of being deleted.

Users cannot edit their own personal details. `POST /papers/:id/generate-documents` creates the
registration documents from them and reports the ones that are missing.

### Sudo mode

Endpoints marked with `@Sudo()` need a recent confirmation from the administrator, and answer with
`403 SUDO_REQUIRED` without one. Adding, editing and deleting administrators and secretaries needs it too.

Administrators linked to FMI Identity confirm there: `max_age` makes it ask for the password if it was
entered more than 5 minutes ago, and `POST /auth/sudo` checks the account and the time returned with
the code. The others confirm with their password from this app. Sudo mode then lasts 15 minutes and is
stored in the session (`refresh_token.sudoExpiresAt`), so it ends when signing out, changing the area
or impersonating someone.

This needs a version of FMI Identity that supports `max_age`, and version 0.0.7 of its SDK.

### Migrating to this model

`IdentityUsers1797700000000` merges the users that share an email address and starts a fresh
session: it **deletes** offers, applications, documents, submissions, grades, committees, logs and
additional student details, as well as the papers of the students that passed. It cannot be
reverted.

1. Stop the app and back up the database and the `storage` directory.
2. Run `npm run migration:run`. The data is checked first; if some users have to be corrected, the
   migration lists their IDs and changes nothing.
3. Delete the files in `storage/documents`. They are not referenced anymore and contain personal
   data, such as copies of identity cards. Keep `storage/signature-samples`.

Everyone has to sign in again afterwards.

## FMI Identity

Users can sign in with FMI Identity, and their data is copied from there. This uses the
`@fmi-identity/sdk` package and is turned off until it is configured; signing in with a password
works either way.

### Setting it up

1. In FMI Identity, add an OAuth client:
   - **Redirect URI:** `<FRONTEND_URL>/callbacks/fmi-identity`
   - **Delegated scopes:** `openid`, `profile.basic.read`
   - **Application scopes:** `domains.read`, `users.basic.read`, `users.contact.read`,
     `users.legal.read`, `users.enrollments.read`
   - **Confidential**, with PKCE required
   - **Webhook:** every `user.*` and `domain.*` event, sent to `/webhooks/fmi-identity` of this API. Behind the
     frontend's proxy, that is `<FRONTEND_URL>/api/webhooks/fmi-identity`.
2. Set `FMI_IDENTITY_CLIENT_ID`, `FMI_IDENTITY_CLIENT_SECRET` and `FMI_IDENTITY_WEBHOOK_SECRET`
   (the `whsec_...` value) in `.env.local`. To use a local server, also set
   `FMI_IDENTITY_AUTHORITY=http://localhost:4201`, and `WEBHOOK_ALLOW_PRIVATE_NETWORK=true` in the
   FMI Identity API.
3. Run `npm run sync-identity -- --dry-run` to see what would be linked, without saving anything.
   If a domain or study program is listed as added and a similar one as only existing here, rename the one
   here to match. Otherwise, it would be added as a duplicate. A dry run
   blocks other changes to the same records until it finishes, so run it when the app is not busy.
4. Run `npm run sync-identity`, then choose the paper type of the new domains in the app.

### How data is kept up to date

- **Sign-in:** the user is read again and receives their FMI Identity roles. This is the only time
  when the administrator and secretary roles are granted.
- **Webhooks:** a message only announces a change. The current data is then read from FMI Identity,
  so messages can be repeated, delayed or incomplete.
- **Every night at 03:00:** everything is synchronized. FMI Identity does not announce study group
  changes, so these arrive here. `npm run sync-identity` does the same at any time.

One change is read and saved at a time (`IdentityLockService`), so older data never replaces newer data.

### Rules

- **Linking:** an existing account is linked if it has the same email address, or else the same CNP.
  If the details match different people, nothing is linked and the conflict is reported. Domains and
  study programs are linked by name, ignoring case and diacritics. Enrollments are linked by study
  program and enrollment number, or to the only active enrollment in the study program.
- **Missing details:** an empty field in FMI Identity does not erase the value stored here. This includes the
  funding type of enrollments.
- **Roles:** none is removed automatically, and the roles of linked users cannot be edited here.
- **Removed enrollments** are archived, unless they have a paper.
- **Deleted users** are disabled and keep their data. A synchronization that would disable more than
  20% of the linked users stops instead.
- **Documents** are not generated again when details change. Students and the secretary's office can
  do that from the app.
- **Linked domains** can only have their paper type, written exam, catalog names and secretaries
  changed here.

## Docker integration
This app contains a docker-compose file that allows setting up a network that includes the backend app and a MySQL database server.

Assuming you have Docker installed, you can run `docker-compose up` to build and start the network.

## Adding admins
After, you ran the app for the first time, you can use a CLI command to add new admin users.
Open a new terminal and run `npm run add-admin` and follow the steps.
If you're using Docker, run `docker-compose exec bachelor-backend bash` in order to open a new terminal session in the backend app container.
