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
optional upload instructions use this map in both the definitions and each paper's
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

## Docker integration
This app contains a docker-compose file that allows setting up a network that includes the backend app and a MySQL database server.

Assuming you have Docker installed, you can run `docker-compose up` to build and start the network.

## Adding admins
After, you ran the app for the first time, you can use a CLI command to add new admin users.
Open a new terminal and run `npm run add-admin` and follow the steps.
If you're using Docker, run `docker-compose exec bachelor-backend bash` in order to open a new terminal session in the backend app container.
