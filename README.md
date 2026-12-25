# WasteMatch – B2B Circular Economy Marketplace

**Transforming Industrial Waste into Business Opportunities.**

Manufacturers often discard reusable offcuts, surplus stock and other non-hazardous materials while nearby businesses buy comparable inputs. WasteMatch is a proposed B2B marketplace that connects those businesses to reduce disposal, improve material reuse and lower procurement costs.

## Project overview

WasteMatch is an academic B2B marketplace for non-hazardous industrial surplus. Approved businesses can publish sale, exchange and donation listings, save materials, post buyer requirements, and find compatible listings. The platform supports requests and offers, inventory reservations, pickup coordination, and reviews. Administrators review businesses, moderate activity, and consult audit records in a separate portal.

- **Frontend** React, Vite, React Router, Axios, Motion, and Recharts.
- **Backend** Node.js, Express, Mongoose, and MongoDB Atlas.
- **Security** bcrypt password hashing, HttpOnly cookie sessions, role-based authorization, and trusted-origin checks on writes.
- **Media and hosting** Cloudinary for persistent uploads and a same-origin production build for Render. See [asset provenance](backend/demo/ASSETS.md) and [deployment preparation](#phase-11b--render-free-atlas-and-cloudinary).

## Setup

Use Node.js 24 LTS, npm and access to the team's Atlas project. Postman is optional for manual API checks.

1. From the repository root, run:

   ```powershell
   cd backend
   npm ci
   ```

2. Copy **backend/.env.example** to **backend/.env** and supply your authorized Atlas details. Edit the file locally. Replace the password placeholder with the URI-encoded database password. For example, a literal @ in a password becomes %40. Keep the database path set to **wastematch**.
3. Run **npm run dev** from **backend**. The successful startup messages are **MongoDB connected successfully** followed by **WasteMatch server running on port 5000**. Use **npm start** to run without automatic reload.

| Variable    | Meaning                                                                                   |
| ----------- | ----------------------------------------------------------------------------------------- |
| PORT        | HTTP port from 1 through 65535. Defaults to 5000.                                         |
| NODE_ENV    | Optional environment name. Accepted values are development, test and production.          |
| MONGODB_URI | MongoDB connection string selecting the wastematch database. Required.                    |
| JWT_SECRET  | Required. Use a strong, random secret of at least 32 characters.                          |
| CLIENT_URL  | Required browser origin for CORS, such as http://localhost:5173. Omit the trailing slash. |

### Run the frontend

Open a second terminal at the repository root.

```powershell
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173 with the backend running on port 5000. The shared Axios client in `frontend/src/api/httpClient.js` defaults to `http://localhost:5000/api`. For a different API origin, set `VITE_API_BASE_URL` in a local frontend environment file and restart Vite. This setting is public browser configuration. The backend's `CLIENT_URL` must match the frontend origin.

The landing page can render with its local sample data while the API is offline. To check the live connection from the Vite page, run this in the browser console.

```js
const { checkApiHealth } = await import("/src/api/httpClient.js");
await checkApiHealth();
```

Expect `success: true` and `database: 'connected'`.

## Health API and Postman

| Request                              | Status | Response                                                                                  |
| ------------------------------------ | ------ | ----------------------------------------------------------------------------------------- |
| GET /api/health                      | 200    | {"success":true,"message":"WasteMatch API is running","database":"connected"}             |
| GET /api/health                      | 503    | {"success":false,"message":"WasteMatch database is unavailable","database":"unavailable"} |
| GET /api/invalid-route               | 404    | {"success":false,"message":"Requested resource not found"}                                |
| POST /api/health with malformed JSON | 400    | {"success":false,"message":"Malformed request body"}                                      |

Once startup succeeds, send these requests to **http://localhost:5000** in Postman. For the malformed JSON check, set Body to raw JSON and send the literal text **{"broken":**. Express checks the body before routing, so malformed input returns 400. A well-formed POST to this GET-only endpoint returns 404. Requests over the 32 KB parser limit return 413. An unexpected server error returns a generic 500 response.

The health controller reads Mongoose's current connection state. The driver updates that state as it detects connectivity changes, so an interrupted connection may take a short time to appear as unavailable. Startup requires an initial connection. If configuration or connection fails, the process exits without opening the HTTP listener.

## Backend execution flow

Node.js runs the CommonJS entry point **backend/server.js**. It loads **.env** through dotenv before loading **app.js**. **config/environment.js** validates the port, URI, database name and browser origin. **config/db.js** awaits Mongoose with a five-second server selection timeout. Only then does the entry point open an HTTP listener. SIGINT and SIGTERM initiate shutdown, allowing active HTTP requests time to finish before disconnecting Mongoose.

Express processes each request through CORS, body parsing and the route table. **routes/healthRoutes.js** maps GET requests to **controllers/healthController.js**, which reads the connection state and returns a JSON response. Unmatched requests reach **middleware/notFound.js**. Errors from earlier middleware skip normal handlers and reach **middleware/errorHandler.js**. Its four parameters tell Express that it handles errors. Keeping the listener in **server.js** lets tests import the application without connecting to Atlas or binding the configured port.

## Project files

| Path                                                                   | Purpose                                                                                                                                                   |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| frontend/                                                              | React and Vite landing page, shared components, API client, and optimized image assets.                                                                   |
| WasteMatch-Designs/                                                    | Local Stitch design archives (excluded from Git).                                                                                                         |
| backend/app.js, backend/server.js                                      | Express configuration and process lifecycle.                                                                                                              |
| backend/config/                                                        | `environment.js`, `db.js`, and `constants.js` (roles, categories, units, statuses).                                                                       |
| backend/models/                                                        | Eight Mongoose schemas (`User`, `MaterialListing`, `BuyerRequirement`, `SavedMaterial`, `Quotation`, `Transaction`, `Review`, `AuditLog`) and `index.js`. |
| backend/routes/, backend/controllers/                                  | URL routing and HTTP controllers (`/api/health` active).                                                                                                  |
| backend/middleware/                                                    | `notFound.js` and centralized `errorHandler.js` (Express + Mongoose + `AppError`).                                                                        |
| backend/utils/                                                         | `AppError.js` for safe operational HTTP errors.                                                                                                           |
| backend/logs/                                                          | File-based logs directory (ignored by Git).                                                                                                               |
| backend/tests/                                                         | `phase-one.test.js` and `phase-two.test.js` using `node --test`.                                                                                          |
| backend/package.json, backend/package-lock.json                        | npm scripts, dependency declarations and reproducible dependency resolution.                                                                              |
| backend/eslint.config.js, backend/.prettierrc, backend/.prettierignore | JavaScript checks and formatting rules.                                                                                                                   |
| backend/.env, backend/.env.example, .gitignore                         | Local configuration, generic template and Git exclusions.                                                                                                 |

## Database models and relationships

| Model              | Purpose                                                                     | Key Relationships                                                                                                                           |
| ------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `User`             | Authentication credentials and business profile (`business` or `admin`).    | Referenced by listings, requirements, saved items, quotations, transactions, reviews, and audit logs; `reviewedBy` references admin `User`. |
| `MaterialListing`  | Non-hazardous surplus listings (`sale`, `exchange`, `donation`).            | `supplier` references `User`.                                                                                                               |
| `BuyerRequirement` | Material demand posted by a business for matching.                          | `buyer` references `User`.                                                                                                                  |
| `SavedMaterial`    | Shortlisted marketplace listings per account.                               | Unique `(user, listing)` pair referencing `User` and `MaterialListing`.                                                                     |
| `Quotation`        | Inquiry and negotiation history (`pending`, `countered`, `accepted`, etc.). | References `MaterialListing` (`listing`), buyer `User`, and supplier `User`.                                                                |
| `Transaction`      | Confirmed exchange, atomic reservation, and pickup schedule.                | Unique `quotation` reference to `Quotation`; references `MaterialListing`, `buyer`, and `supplier`.                                         |
| `Review`           | Post-completion feedback and 1–5 rating.                                    | Unique `(transaction, reviewer)` referencing `Transaction`, `reviewer` `User`, and `reviewee` `User`.                                       |
| `AuditLog`         | Append-only record of administrative and business events.                   | Optional `actor` reference to `User`; tracks `entityType` and `entityId`.                                                                   |

### Important validation rules

- **Accounts & roles:** Only `business` and `admin` roles exist. A single `business` account supports `supplying`, `sourcing`, or `both` via `businessPreference` (business types like `recycler` or `manufacturer` are profile attributes, not roles). `passwordHash` uses `select: false` and is stripped in `toJSON`/`toObject`.
- **Business review disclaimer:** `reviewStatus` (`pending`, `approved`, `changes_requested`, `rejected`) tracks administrative profile review only and does not imply government certification, GST verification, or independent material safety testing.
- **Non-hazardous policy:** `MaterialListing` requires `isNonHazardousConfirmed === true` across six supported categories (`Metals and alloys`, `Plastics and polymers`, `Wood and pallets`, `Paper and cardboard`, `Textiles`, `Other safe materials`). Hazardous waste is rejected.
- **Quantities & pricing:** `totalQuantity` and `minOrderQuantity` must be positive; `availableQuantity` cannot exceed `totalQuantity`; `sale` listings require a positive `pricePerUnit`; `donation` listings automatically normalize `pricePerUnit` to `0`.
- **Quotations & reservations:** `Quotation` enforces `reservesInventory === false` and rejects self-quotations (`buyer === supplier`). `Transaction` enforces a unique `quotation` reference to prevent duplicate confirmation and support atomic inventory reservation.

Empty source directories contain a Git placeholder so they survive a checkout.

| Package      | Role                                                           |
| ------------ | -------------------------------------------------------------- |
| express      | Routing, middleware and HTTP responses.                        |
| mongoose     | MongoDB connection management and future models and queries.   |
| dotenv       | Loads settings from the local environment file.                |
| cors         | Sets headers for the configured browser origin.                |
| bcrypt       | Password hashing dependency for Phase 4.                       |
| jsonwebtoken | Token signing and verification dependency for Phase 4.         |
| nodemon      | Restarts the server when source files change.                  |
| eslint       | Detects issues such as undefined and unused variables.         |
| prettier     | Applies consistent layout, quotes, indentation and semicolons. |

## Development checks

Run **npm run lint**, **npm run format:check**, and **npm test** from **backend**. Use **npm run format** to rewrite files to match the formatter. The automated HTTP tests bind an ephemeral loopback port and use no Atlas credentials. The startup failure test uses an intentionally unreachable loopback port. Verify the healthy 200 response separately with your configured Atlas connection.

From **frontend**, run `npm run lint`, `npm run format:check`, and `npm run build`. The build goes to `frontend/dist/`. For browser verification, check the landing page at 1440 px and 390 px, open and close FAQ entries and the mobile navigation, scroll through all sections to load lazy images, and check the console and horizontal scrolling. The local Stitch desktop and mobile archives in `WasteMatch-Designs/` provide the comparison references.

## Phase 4 account workflows

WasteMatch now supports business registration, password-based login, profile editing and deactivation, and administrator review. Registration creates a business account with pending status. It returns the customer profile and takes the user to sign-in. The workspace shows the profile and current review status. Core changes such as business name, type, industry, GSTIN or address send the profile back to pending. Contact preferences and descriptive edits preserve the current decision. Sign-in email is fixed in this phase.

### Authentication and authorization

Registration hashes each password with bcrypt at cost 12. Login compares the supplied password with the stored hash. The API uses a one-hour signed JWT with an account ID, issuer, audience and expiration. The JWT stays in an HttpOnly, SameSite=Lax cookie that is Secure in production. Authenticated middleware verifies the token, looks up the account, and checks activation on every protected request. Role middleware then checks business or administrator permissions. Commercial routes can additionally require an approved profile.

Cookie writes require an exact Origin matching `CLIENT_URL`. The Axios client includes credentials and the API allows that configured origin. Local URLs should use the same host, such as `localhost` for both ports. In production use HTTPS and serve the UI and API on the same site so the Lax cookie can accompany API calls. JWT logout clears the browser's cookie. A copy of the token can remain valid until expiration while the account is active. Deactivation blocks access immediately through the account lookup. Authentication rate limits apply per IP and per running server process. Configure proxy trust and a shared limiter if deploying multiple instances behind a reverse proxy.

### Customer CRUD and authentication API

| Method and path                 | Operation                                                 | Access         |
| ------------------------------- | --------------------------------------------------------- | -------------- |
| POST /api/auth/register         | **Create** a pending business customer                    | Public         |
| POST /api/auth/login            | Validate credentials and set session cookie               | Public         |
| POST /api/auth/logout           | Clear the session cookie                                  | Public         |
| GET /api/auth/me                | Restore the signed-in account                             | Active account |
| GET /api/customers/me           | **Read** own business details                             | Business       |
| PATCH /api/customers/me         | **Update** allowed profile fields                         | Business       |
| DELETE /api/customers/me        | **Deactivate** own account with password and confirmation | Business       |
| GET /api/customers?page=1       | List customer summaries, 25 per page                      | Administrator  |
| GET /api/customers/:id          | Read one customer profile                                 | Administrator  |
| PATCH /api/customers/:id/review | Record a review outcome                                   | Administrator  |

### Administrator review

From the backend directory, run `./create-admin.ps1` in PowerShell to provision the first administrator. It asks for the name, email, phone and a masked password. It creates a new account and leaves any existing account with that email in place. Then sign in through the normal login page and open the customer directory.

Pending profiles can be approved, returned for changes or rejected. Approved profiles can be returned for changes or rejected. A profile marked changes requested can be approved or rejected. A rejected profile can be returned for changes. A substantive business edit resubmits a profile as pending. To review through the API, send `status`, `notes` and the `profileUpdatedAt` value from the customer detail response. Notes are required when requesting changes or rejecting. If the profile changed after it was read, reload before submitting a decision. MongoDB records the reviewer, timestamp and audit entry together in a transaction. An approval is an administrative profile decision and carries no government, GST or material safety certification.

### Testing Phase 4

1. Set `JWT_SECRET` locally to a randomly generated secret of at least 32 characters, then run `npm run dev` from both backend and frontend. Keep `CLIENT_URL=http://localhost:5173` for local Vite.
2. Open `http://localhost:5173/register`, complete all four steps with a test business email and sign in. The workspace should show **Pending review**. Edit the business profile, save, reload and check the updated details. Sign out and try opening the protected profile again.
3. In Postman keep the cookie jar enabled, set `Origin: http://localhost:5173` on POST, PATCH and DELETE requests, and send JSON. Login expects `email` and `password`. Deactivation expects the current `password` and `confirmation: "DEACTIVATE"`. Perform deactivation only on a test account.
4. From `backend`, run `npm test`. Phase 4 tests exercise real HTTP handlers, Mongoose validation, bcrypt and JWT with isolated in-memory model persistence.

### Account file locations

| Path                                                             | Responsibility                                                              |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `backend/config/auth.js`                                         | Cookie settings, token policy, startup checks and trusted origin middleware |
| `backend/routes/authRoutes.js`, `customerRoutes.js`              | Authentication and customer routes                                          |
| `backend/controllers/authController.js`, `customerController.js` | Account, customer profile and review actions                                |
| `backend/middleware/authenticate.js`, `authRateLimit.js`         | Session verification, permissions and request limits                        |
| `backend/utils/accountInput.js`                                  | Input normalization and approved field lists                                |
| `backend/create-admin.ps1`, `create-admin.js`                    | Local administrator provisioning                                            |
| `frontend/src/api/AuthProvider.jsx`, `useAuth.js`                | Cookie-backed React session state                                           |
| `frontend/src/pages/public/`                                     | Login, onboarding, workspace, profile and administrator review screens      |

## Phase 5 marketplace and material management

The marketplace at `/marketplace` and detail pages at `/materials/:id` show eligible Atlas listings. Business accounts can privately save listings at `/saved-materials`. An active, approved supplier can publish at `/list-material` and edit or withdraw its listings from `/inventory`. A pending business can browse and save publicly available material while its profile is reviewed.

### Phase 5 API

| Method and path                             | Purpose                                                 | Access                 |
| ------------------------------------------- | ------------------------------------------------------- | ---------------------- |
| GET /api/materials                          | Search, filter, sort and paginate available listings    | Public                 |
| GET /api/materials/:id                      | Read one public listing with supplier business name     | Public                 |
| GET /api/materials/mine                     | Search and paginate owned inventory by title and status | Approved business      |
| GET /api/materials/mine/:id                 | Read one owned listing, including private pickup fields | Approved listing owner |
| POST /api/materials                         | Publish an active or paused listing                     | Approved business      |
| PATCH /api/materials/:id                    | Edit an active or paused owned listing                  | Approved listing owner |
| DELETE /api/materials/:id                   | Withdraw an owned listing and retain its record         | Approved listing owner |
| GET /api/saved-materials                    | Page through a business's private saved list            | Active business        |
| GET /api/saved-materials/:id                | Read whether a listing is saved by this account         | Active business        |
| GET /api/saved-materials/status?ids=id1,id2 | Batch saved-state lookup for displayed cards            | Active business        |
| PUT /api/saved-materials/:id                | Save an eligible listing idempotently                   | Active business        |
| DELETE /api/saved-materials/:id             | Remove this account's saved entry                       | Active business        |

Write requests use the existing authenticated HttpOnly cookie and exact trusted `Origin` check. For local API testing in Postman, sign in and retain the browser-equivalent cookie in the cookie jar. Use `Origin: http://localhost:5173` on writes.

### Material data and search

`MaterialListing` links to a supplier account and stores category, condition, transaction mode, grade, specifications, total and available stock, minimum order, unit, pickup location, photos, timestamps and the supplier's non-hazardous declaration. Sales require a positive price. Exchange and donation have no sale price. Units and rolls use whole quantities. The owner can pause or withdraw a listing. Availability requires active status, stock covering the minimum order and an active, approved supplier. Public responses expose the supplier's business name and pickup city, state and PIN, while the exact address and loading notes stay private.

The first aggregation stage applies the material filters and indexed MongoDB text search across title, description, grade and subcategory. The supplier join checks eligibility. The query then returns the result page and matching count. Supported parameters include `q`, `category`, `mode`, `location`, `condition`, `unit`, `minPrice`, `maxPrice`, `minQuantity`, `availability`, `sort`, `page` and `limit`. The default page size is 12 and the API caps it at 48. Price and quantity comparisons require a single `unit`; price comparisons are restricted to sales. `availability=limited` means available stock covers at most two minimum orders. Public discovery does not include unavailable lots. Inventory filters use the owner ID and can include withdrawn and paused listings.

### Image setup

Send either listing JSON or multipart form data with a JSON string in `data` and up to six `images` file parts. For edits, `keepImages` lists URLs already attached to the owned listing. Omit it to keep all current images. The server decodes the actual JPEG, PNG or WebP content, limits each file to 4 MB and 16 megapixels, and re-encodes still images to WebP at up to 1600 px with randomized filenames. Failed saves remove files created by the failed request. Replacing images removes the old files after a successful save. Withdrawal preserves historical photos.

Local uploads are stored under `backend/uploads/materials/`. Set `MATERIAL_UPLOAD_DIR` to a persistent directory for deployment and back it up with the database. Images use public URLs and may remain accessible by URL after withdrawal. Avoid uploading private information or sensitive site details. An interrupted process can leave unreferenced files, so production storage should be monitored and reconciled against listing records.

### Test locally

1. Run `npm ci` where dependencies are missing. Restart the backend with `npm run dev` from `backend` so the newly registered routes are loaded. Run `npm run dev` from `frontend`.
2. Sign in as an approved business and use **My inventory** to publish a clearly labeled test material. Check the public marketplace, open the detail page, then save, edit and withdraw that listing. Sign in with a pending business to check the approval message.
3. Run `npm test` from the backend for local tests. To include the Atlas integration suite, run `$env:WASTEMATCH_TEST_ATLAS = '1'; npm test` in PowerShell. This mode uses the local Atlas configuration and creates a uniquely named `wastematch_qa_p5_*` database with isolated fixtures. It keeps the QA database for inspection and does not write to the application database.
4. Run `npm run lint` and `npm run format:check` in each package and `npm run build` in the frontend.

Quotation requests, negotiation, transactions and pickup scheduling remain future work. Business approval concerns the supplier profile. Material safety information is the supplier's own declaration.

### Optional demonstration data

Use this only with the WasteMatch development Atlas database and `NODE_ENV=development`. From `backend`, run:

```powershell
npm run demo:seed -- --development
```

The script creates 20 fictional businesses, 120 material listings and 40 private saved entries in a transaction. It uses a hidden, versioned demo marker and unique indexes. Running it again fills missing seeded records without overwriting stored rows or taking over an existing account. Accounts use reserved `example.test` email addresses, non-dialable phone values and blank GSTINs. Prices, availability and photos are illustrative. The seed creates no review audit actions or transactions.

To sign in locally as the first approved demo supplier, set its password with the masked prompt from `backend` in Windows PowerShell:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\demo\access.ps1" -Slug avenpact
```

Sign in at `http://localhost:5173/login` using `avenpact@example.test` and the password you chose. Use `orbinest` for a pending example. The access script only changes the password of an active, explicitly marked demo business. The generated accounts otherwise have individual random passwords that are discarded after hashing.

The 42 demo WebP photos are bundled under `backend/demo/assets/` and served through the same restricted image route as uploads. Deploy this directory with the backend. The existing persistent upload directory still serves user-uploaded images. See [asset provenance](backend/demo/ASSETS.md).

To remove seeded records, stop concurrent demo activity and run:

```powershell
npm run demo:cleanup -- --development --confirm
```

Cleanup uses the versioned marker and keeps seeded listings and accounts that are referenced by unrelated records. User-created saves, listings, accounts, audit records and uploads are preserved. The packaged photos remain available for a later reseed.

## Phase 6 business workspace

Open `/dashboard` after signing in as a business. Overview, My Inventory, Saved Materials, Business Profile, and Settings share a collapsible desktop sidebar and keyboard-accessible mobile drawer. Settings links to the existing profile and password-confirmed deactivation flow. Buyer Requirements, Quotations, and Transactions are marked upcoming.

| Method and path            | Purpose                                                                                                                 | Access                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| GET /api/dashboard/summary | Owned listing counts, category and type distributions, listing creation activity, recent inventory and account activity | Active business session |

The summary filters listings by the authenticated supplier ID before using a MongoDB facet to compute totals and distributions. It counts listings instead of combining incompatible units. Saved counts come from private saved records. Activity uses listing timestamps and the dates of stored profile reviews. It cannot reconstruct every listing edit or withdrawal. The API excludes review notes, auditor identities, and other private fields.

All active businesses can read their own summary. Publishing and editing continue to require business approval. The public marketplace ignores recognized tracking parameters while validating actual API filters.

### Verify Phase 6

- With the Atlas backend and frontend running, sign in as an approved business at `/login` and open `/dashboard`. Compare the counts to My Inventory and Saved Materials. Try the sidebar, charts and quick actions at desktop and mobile widths.
- An empty approved account shows first-listing guidance. A pending account shows review guidance and cannot publish.
- Try `/marketplace?q=steel&utm_source=demo&gclid=example`. The keyword filter should still apply.
- From `backend`, run `npm test`. Set `$env:WASTEMATCH_TEST_ATLAS = '1'` to include the isolated Atlas suites. Tests run serially to prevent concurrent Node startup from exhausting the Windows subprocess timeout. Run lint and formatting checks in both packages and the production build in `frontend`.

### Phase 6.1 demo inventory and sorting

From `backend`, run `npm run demo:seed-deccan -- --development` to seed only the explicitly authorized, active and approved designated business account. The command requires the exact account ID and name. It creates 18 tagged listings and 10 private saves pointing to eligible stock from other suppliers. It never changes the account or reassigns existing listings. Reruns fill missing demo slots without overwriting rows. Demo lot dates are illustrative and create no audit events. To remove only this batch, stop concurrent demo activity and run `npm run demo:cleanup-deccan -- --development --confirm`. Linked listings are preserved by the existing cleanup safeguards.

The marketplace offers Newest, Oldest, Recently Updated, and ascending or descending price and quantity. Select a comparison unit beside **Sort by** for numeric sorts, then select **Apply sort**. Price sorting uses sale listings only. Quantity sorting keeps the selected listing type. The API orders the whole filtered result set before pagination and uses the listing ID to break ties. Tracking tags such as `utm_source` and `gclid` do not affect the search.

The Atlas driver uses the normal resolver by default. If Node's default SRV resolver refuses the connection on a development machine, set `MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8` (or your trusted DNS resolver IPs) in `backend/.env`. Run `npm run dev` as usual. The setting applies only to the Node process, supports one to four comma-separated IP addresses, and is available in development and test only. Keep the existing URI and credentials. The isolated Atlas test fixture honors the same option.

To verify, sign in with the designated business credentials and open `/dashboard`, then compare the charts and counts to My Inventory and Saved Materials. Try the seven ordering choices with a keyword, category and pickup location, and move to the next results page. Set `WASTEMATCH_TEST_ATLAS=1` when running `npm test` to exercise order, pagination, idempotency and cleanup in a separate QA database.

## Phase 7 buyer requirements and material matching

Active businesses can view their own requirements. Approved businesses can publish and manage their requirements and browse demand deliberately shared by other approved accounts. Business preferences are profile attributes. Publishing is gated by business approval. Shared responses include material demand, pickup city and state, and dates. They exclude buyer identity, addresses and contact details. Keep sensitive information out of the shared description.

| Method and path                            | Purpose                                               |
| ------------------------------------------ | ----------------------------------------------------- |
| POST /api/requirements                     | Create a requirement as an approved business          |
| GET /api/requirements                      | Browse shared open demand as an approved business     |
| GET /api/requirements/mine                 | Browse your requirements, including historical states |
| GET /api/requirements/:id                  | Read your requirement or eligible shared demand       |
| PATCH /api/requirements/:id                | Edit or change the status of your requirement         |
| DELETE /api/requirements/:id               | Cancel your requirement and preserve its record       |
| GET /api/requirements/:id/matches          | Get ranked matches for your open requirement          |
| GET /api/requirements/:id/supplier-matches | Check your own available stock against shared demand  |

List routes support `q`, `category`, `location`, `mode`, `sort`, `page`, and `limit`. The mine route also supports `status`. Writes require the existing trusted Origin and session cookie. The `BuyerRequirement.buyer` ObjectId references a business user. Matching uses the existing `MaterialListing.supplier` relation. Neither discovering a match nor saving a material reserves inventory. Required-by dates expire at the end of the selected UTC day. An open requirement can be closed, manually fulfilled, or cancelled. Closed and expired items can be reopened with a valid deadline or without a deadline. Fulfilled and cancelled items are final.

### How matching works

MongoDB filters candidates by category, accepted mode, compatible units, optional required condition, public stock eligibility and supplier approval. The owner's own listings are excluded. The supplier route limits the candidates to that supplier's stock. The service rejects rows that fail quantity, minimum order, mandatory grade tokens, a strict pickup location, or an applicable sale budget. The service requires full quantity. It uses lowercase Unicode tokens and a small alias list for material names rather than user-defined regular expressions.

| Factor    | Maximum points | Rule                                                                                                                                |
| --------- | -------------: | ----------------------------------------------------------------------------------------------------------------------------------- |
| Material  |             35 | 20 for category plus up to 15 for the proportion of requested name tokens present, rounded to the nearest integer                   |
| Quantity  |             25 | Full requirement is available and meets the seller's minimum order                                                                  |
| Budget    |             20 | Sale price is within the configured maximum; omitted when inapplicable                                                              |
| Location  |             15 | 15 for the preferred location, 10 for another city in the preferred state if allowed, otherwise 0 for an accepted alternative state |
| Condition |              5 | Required condition matches; omitted when unspecified                                                                                |

The final percentage is the rounded earned points divided by the available points times 100. A missing legacy material name gives full category compatibility. Kilograms and metric tonnes convert by a factor of 1,000. For example, 0.5 MT is 500 kg and ₹80,000/MT is ₹80/kg. A buyer seeking 200 kg of copper strip at ₹100/kg can match a copper sheet listing when all mandatory checks pass. With one of two material tokens, an allowed alternative city in the same state, and matching condition, the score is **28 + 25 + 20 + 10 + 5 = 88%**. Compatibility is a rule-based ranking, and supplier declarations provide the material safety information.

MongoDB filters before scoring. For N eligible candidates, the service uses O(N log N) time for a stable descending sort and O(N) memory, then slices the globally ranked page. Ties use listing creation time and ID. The dashboard checks up to three recent open requirements for matching opportunities. The current approach fits the demo dataset. A bigger deployment would benefit from indexed normalized attributes or precomputed matching results.

### Demo and verification

From `backend`, run `npm run demo:seed-requirements -- --development` to create the marked requirement dataset. Run `npm run demo:cleanup-requirements -- --development --confirm` to remove only that batch. The seed preserves the designated business account, inventory, saves and audit history.

Sign in as an approved business, open Buyer Requirements, create a requirement and open Matching Materials. Try a sale budget, a strict pickup location, then allow alternatives and compare the score breakdown. An approved supplier can open a deliberately shared request and check its own inventory. Pending businesses can view their own requirements and review status. Set `WASTEMATCH_TEST_ATLAS=1` before `npm test` to include isolated integration tests.

**Viva questions**

- **Why use both MongoDB and JavaScript?** MongoDB narrows the candidate set and joins eligible suppliers. JavaScript performs the unit conversion and calculates an explainable score.
- **Why rank before pagination?** Paging candidates first could hide the highest score on a later page. Sorting all eligible results gives a consistent ranking.
- **What happens if a buyer or supplier loses approval?** The feed and marketplace eligibility joins exclude that account's shared records, and the write routes also check approval.
- **What happens after a match is found?** The buyer can view or save it. A match does not change either record or create a quotation.

## Security and collaboration

Keep passwords and connection strings in local environment files. Share **.env.example** in Git and keep the lockfile under version control. Give each team member their own authorized Atlas credentials for the same database. Use separate branches for development and review changes before merging. CORS limits browser access to the configured origin. Authentication and role-based account authorization are active. Marketplace authorization will be applied as commercial endpoints are introduced. The startup and HTTP error handlers use sanitized messages.

## Roadmap

1. **Phase 1 (Complete):** Initialize the API, establish MongoDB Atlas connectivity, health endpoint, and test/lint tooling.
2. **Phase 2 (Complete):** Configure Git hygiene, centralized domain constants, extended error handling, and the eight core MongoDB schemas.
3. **Phase 3 (Complete):** React and Vite frontend foundation, shared CSS design tokens, and animated landing page based on the approved Stitch references.
4. **Phase 4 (Complete):** JWT authentication, bcrypt password hashing, role checks, customer CRUD, and administrator review.
5. **Phase 5 (Complete):** Marketplace discovery, material details, listing management, image uploads and private saved materials.
6. **Phase 6:** Business workspace, listing analytics, recent inventory and account activity.
7. **Phase 7:** Buyer requirements and explainable, rule-based material matching.
8. **Phase 8:** Implement Admin moderation, AuditLog viewer, streamed CSV exports, and Business/Admin dashboards.
9. **Phase 9:** Inventory reservations, pickups, deals, and reviews.
10. **Phase 9.1:** Simpler marketplace requests and business portal workflows.

## Viva questions

- **Why does startup wait for MongoDB?** The connection is a prerequisite for serving the API. Read the call to connectDB before app.listen in **backend/server.js**.
- **Why can the tests import Express without opening port 5000?** **backend/app.js** exports the configured application. The entry point owns the listening socket.
- **How does a health request reach the controller?** **app.js** mounts the router at /api/health. **healthRoutes.js** sends GET / to getHealth, which reads mongoose.connection.readyState.
- **Why does bad JSON return 400 even at an unmatched route?** Express runs the body parser first and sends its error directly to the final four-argument middleware.
- **What protects the MongoDB password?** dotenv loads it into the process environment, Git ignores the local settings file, and the database connection wrapper substitutes a sanitized error if connection fails.
- **Why use two roles (`business` and `admin`) instead of separate buyer and supplier roles?** Industrial companies often both supply offcuts and buy recycled inputs; a single `business` account with `businessPreference` (`supplying`, `sourcing`, or `both`) avoids duplicate accounts.
- **How does WasteMatch prevent exposing password hashes?** `passwordHash` sets `select: false` in the `User` schema and is also deleted inside `toJSON` and `toObject` transforms.
- **Why does `Quotation` enforce `reservesInventory: false` while `Transaction` has a unique `quotation` index?** A quotation inquiry is only a negotiation; locking stock too early would block genuine buyers. Reserving stock only when creating a `Transaction` (with a unique `quotation` index) prevents duplicate confirmation and overselling.

- **What is the difference between authentication and authorization?** Authentication identifies the signed-in account. Authorization checks whether that account is allowed to take an action.
- **Why use bcrypt before writing a password to MongoDB?** bcrypt salts and hashes the password. Login compares against the hash, so a plaintext password is unnecessary in the database.
- **What happens after a protected request arrives?** The middleware verifies the cookie's signature and expiry, fetches the active account, then checks role and review permissions for the route.
- **What does customer deletion mean here?** The business record stays in MongoDB with an inactive flag. Existing sessions stop working because middleware checks that flag on each request.

## Phase 8 — Quotations and negotiations

Approved businesses can request eligible sale, exchange and donation material from the marketplace or their own smart matching results. Each quotation links two business accounts to one material listing and optionally the buyer’s open requirement. The workspace and dashboard use account-scoped Atlas queries.

| Method | Endpoint                         | Purpose                                                                                                               |
| ------ | -------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| POST   | /api/quotations                  | Create with `listingId`, optional `requirementId` and offer fields                                                    |
| GET    | /api/quotations                  | Filter by `direction` (all, sent, received), `status`, `type`, `q`, `sort` (newest, oldest, updated), `page`, `limit` |
| GET    | /api/quotations/summary          | Account counts and five recent quotations                                                                             |
| GET    | /api/quotations/:id              | Participant-only terms and timeline                                                                                   |
| POST   | /api/quotations/:id/counteroffer | Submit offer fields with the current `revision`                                                                       |
| POST   | /api/quotations/:id/accept       | Accept with the current `revision`                                                                                    |
| POST   | /api/quotations/:id/reject       | Reject with the current `revision`                                                                                    |
| POST   | /api/quotations/:id/cancel       | Buyer cancels with the current `revision`                                                                             |

Offer fields include `quantity`, `unit`, `validDays` (1–30, default 7), `note`, and `collectionTerms`. A sale requires `pricePerUnit` in INR for the selected unit. Exchanges require `exchangeTerms` and can include an owned `offeredListingId` and `offeredQuantity` in that listing’s unit. Only sales carry a price. Mass offers convert kilograms and metric tonnes for stock validation.

HttpOnly session cookies identify the business, and mutations require the trusted frontend origin. Only active, approved participants can access the module. Administrators use their existing customer portal and have no quotation access. Participants receive the counterparty’s business name and identifier. The directory escapes literal keyword search before MongoDB applies participant and status filters, sorts with an ID tie-breaker and paginates. Separate buyer and supplier indexes support the two directions.

```mermaid
stateDiagram-v2
    [*] --> Pending: Buyer requests
    Pending --> Countered: Recipient counters
    Countered --> Countered: New recipient counters
    Pending --> Accepted
    Countered --> Accepted
    Pending --> Rejected
    Countered --> Rejected
    Pending --> Cancelled
    Countered --> Cancelled
    Pending --> Expired
    Countered --> Expired
```

Only the current recipient can counter, accept or reject. The buyer can cancel any live offer. Cancelled is stored as `withdrawn` and active negotiation as `countered`. Expiry is materialized when the account accesses quotations. The timeline appends server-timestamped actions and retains terms from prior offers. A unique active key prevents duplicate live requests for the same buyer and listing. Acceptance checks current eligibility and quantity, and a conditional update checks the revision, open state and expiry. Terminal user actions and their audit entries commit together.

Example. A buyer proposes 125 kg at ₹80.10/kg. The server stores 8,010 paise per kg and computes ₹10,012.50 by multiplying scaled integers and rounding to the nearest paise. The supplier counters at ₹81/kg, creating a new revision. The buyer accepts that revision to record ₹10,125 in the agreed terms snapshot. The old ₹80.10 offer remains visible in the timeline.

From `backend`, use the existing development environment to run:

```powershell
npm.cmd run demo:seed-quotations -- --development
npm.cmd run demo:cleanup-quotations -- --development --confirm
$env:WASTEMATCH_TEST_ATLAS = '1'
npm.cmd test
```

Quotation cleanup uses the quotation demo marker and preserves records referenced by transactions or live audit events. No audit history is generated by the demo seed. For manual QA, sign in with two approved test businesses. Request one business’s listing from the other, open the received offer as the supplier and submit a counteroffer, then sign back in as the buyer and accept it. Check the timeline, dashboard and final amount. Repeat with exchange and donation using rejection and cancellation.

**Viva questions**

- **Why use paise?** Integer arithmetic avoids binary floating-point errors when calculating currency.
- **Why send the revision?** The browser may show an older offer. MongoDB only updates the record if its current revision still matches the submitted one.
- **Why save an accepted snapshot?** The agreement must remain readable if a listing or its price changes later.
- **Does acceptance reserve stock?** Acceptance records agreed terms only. Phase 9 will recheck availability and atomically reserve stock when creating a transaction. Requirements remain open after acceptance.

## Phase 9 — Transactions, pickups and reviews

The buyer starts a transaction from an accepted quotation. A unique index on the quotation reference makes repeat requests return the same transaction. The agreed terms and reservation commitments stay with the transaction, including integer paise for sale terms. A transaction references the buyer, supplier, original listing, quotation and optional buyer requirement. Reviews reference a completed transaction and its two participants.

| Method    | Endpoint                             | Purpose                                                                            |
| --------- | ------------------------------------ | ---------------------------------------------------------------------------------- |
| POST      | /api/transactions                    | Reserve stock from `quotationId`                                                   |
| GET       | /api/transactions                    | List by `direction`, `status`, `type`, `q`, `sort`, `upcoming`, `page` and `limit` |
| GET       | /api/transactions/summary            | Dashboard totals, recent activity and held stock grouped by unit                   |
| GET       | /api/transactions/quotation/:id      | Look up the transaction tied to a participant’s quotation                          |
| GET       | /api/transactions/:id                | Private transaction, history and allowed actions                                   |
| GET       | /api/transactions/:id/summary        | Private printable summary data                                                     |
| POST      | /api/transactions/:id/propose-pickup | Submit `revision` and `pickup`                                                     |
| POST      | /api/transactions/:id/confirm-pickup | Confirm the other party’s current proposal                                         |
| POST      | /api/transactions/:id/ready          | Supplier confirms readiness                                                        |
| POST      | /api/transactions/:id/collect        | Supplier confirms physical handover and reciprocal receipt for tracked exchanges   |
| POST      | /api/transactions/:id/complete       | Buyer confirms receipt and reciprocal handover for tracked exchanges               |
| POST      | /api/transactions/:id/cancel         | Send the current `revision` and a meaningful `reason`                              |
| POST, GET | /api/transactions/:id/reviews        | Submit or read completed transaction feedback                                      |
| GET       | /api/materials/:id/reviews           | Public supplier ratings and paginated feedback with private fields excluded        |

The transaction directory uses `all`, `purchases` and `supplies` directions, and `newest`, `oldest` and `updated` ordering. Mutations require an HttpOnly session and the trusted frontend origin. Exact addresses and contact numbers are only available to participating approved businesses. Pickups use `date`, `start` and `end` in IST with `address`, `phone` and optional `instructions`. Either party can propose or reschedule before handover. The other party must confirm the new revision. Either eligible party may cancel unilaterally before handover, including if the counterparty has lost approval. After handover, unresolved or inactive-account cases require support and manual investigation. There is no automatic cancellation or completion.

```mermaid
stateDiagram-v2
    [*] --> Reserved
    Reserved --> PickupProposed
    PickupProposed --> PickupProposed: Reschedule
    PickupProposed --> PickupScheduled: Other participant confirms
    PickupScheduled --> PickupProposed: Reschedule
    PickupScheduled --> Ready: Supplier
    Ready --> PickupProposed: Reschedule
    Ready --> AwaitingReceipt: Supplier confirms handover
    AwaitingReceipt --> Completed: Buyer confirms receipt
    Reserved --> Cancelled
    PickupProposed --> Cancelled
    PickupScheduled --> Cancelled
    Ready --> Cancelled
```

### Stock accounting example

Physical stock is `totalQuantity`. `availableQuantity` is unreserved stock listed for marketplace use. `reservedQuantity` is held by active transactions. Any difference between physical and available plus reserved stock is stock the supplier has withheld from availability. `transferredQuantity` is cumulative completed stock in the listing unit. All are nonnegative. Availability plus reservations never exceeds physical stock.

| Event                                 | Physical | Available | Reserved | Transferred |
| ------------------------------------- | -------: | --------: | -------: | ----------: |
| Before reservation                    | 1,000 kg |  1,000 kg |     0 kg |        0 kg |
| Reserve 300 kg                        | 1,000 kg |    700 kg |   300 kg |        0 kg |
| Complete that reservation             |   700 kg |    700 kg |     0 kg |      300 kg |
| Alternatively, cancel before handover | 1,000 kg |  1,000 kg |     0 kg |        0 kg |

Reservation uses the listing’s unit, current availability and minimum order. Tracked exchange reserves the buyer’s separate offered listing in the same MongoDB transaction. Updates check the version of each listing, and MongoDB retries concurrent writes as appropriate. Any failure rolls back the stock, transaction and audit changes. Suppliers must settle reservations before editing or withdrawing the listing. A cancelled transaction keeps its quotation reference, so another transaction requires a new quotation.

Reviews are permanent and limited to one per participant after completion. Public feedback omits transaction IDs, participant references, and pickup data. Demonstration ratings are labelled and excluded from genuine averages. The print view is a transaction summary. Private addresses remain visible to participants who choose to print it.

From `backend` run:

```powershell
npm.cmd run demo:seed-transactions -- --development
npm.cmd run demo:cleanup-transactions -- --development --confirm
$env:WASTEMATCH_TEST_ATLAS = '1'
npm.cmd test
```

The demo seed uses marked inventory and retains stock for marketplace browsing. Cleanup releases active demo reservations or reverses synthetic completed transfers, preserving demo transactions with real actions or feedback. Run handover verification only with isolated approved test accounts. Start a transaction from an accepted quotation, propose and confirm an IST window with different accounts, mark ready and hand over as supplier, then confirm receipt as buyer. Use a second transaction to verify cancellation restores availability. Open the summary and submit a review after completion.

**Viva questions**

- **Why does completion leave availability at 700 kg?** The earlier reservation already removed the 300 kg from availability. Completion reduces physical and reserved quantities.
- **What prevents overselling?** Both requests must update the same stock record using a version check inside MongoDB transactions. A retried request sees the updated availability.
- **Why are reviews tied to completion?** Completion provides an auditable interaction between the two businesses and the compound unique index prevents duplicate feedback.
- **What does WasteMatch certify?** It records participant confirmations and terms. Payment is arranged externally, and participants are responsible for inspecting material quality.
- **What remains manual?** Post-handover disputes, inactive participants with no eligible counterparty, payment, and buyer requirement fulfillment remain outside this workflow.

## Phase 9.1 — A simpler business portal

WasteMatch has two account types. Administrators sign in through the shared login and land in the Admin Portal to review applications. A business signs in once to buy, sell, exchange, donate, save materials and manage requests and deals. Sourcing and supplying preferences are optional profile information. Participants must be active and approved before sending requests or using deals.

| User action                           | Existing route                                 |
| ------------------------------------- | ---------------------------------------------- |
| Business Home                         | /dashboard                                     |
| Buy or browse donations and exchanges | /marketplace?mode=sale, exchange or donation   |
| Publish a sale, exchange or donation  | /list-material?mode=sale, exchange or donation |
| My Listings and Saved Materials       | /inventory and /saved-materials                |
| Find Materials                        | /requirements                                  |
| Requests & Offers                     | /quotations                                    |
| My Deals                              | /transactions                                  |
| My Profile                            | /account/profile                               |
| Admin Portal                          | /admin/customers                               |

### Request and contact rules

- A purchase uses the current database listing price and the listing unit. The buyer chooses Cash on Delivery (`cod`) or Online Payment (`online`). WasteMatch stores the preference in the offer history and the accepted terms, and copies the snapshot into the deal. Payment is arranged directly between the businesses. WasteMatch does not process payments. Old records with no preference display **Not specified**.
- An exchange selects a buyer-owned listing, checks quantities on both sides and shows both materials in the request. A counteroffer can alter quantities while retaining the referenced buyer listing. Deal creation reserves both tracked listings atomically.
- A donation has a quantity and optional message. It disallows payment fields and displays as Free.
- A deal starts when the buyer confirms an accepted request. Acceptance records the terms. Deal creation rechecks the stock before reserving it.
- `User.showBusinessPhone` defaults to false. Approved businesses can retrieve a listed owner's number only if that owner opted in. Participants can view the other business's number once their request is accepted. Visibility changes leave business approval intact. Anonymous marketplace payloads never include phone numbers.
- The navigation indicator counts live requests awaiting the current account. Dashboard activity uses recent request and deal records and upcoming pickup counts. Direct phone contact is available via Call and Copy. Review and payment arrangements remain between the businesses.

### API additions

| Route                          | Change                                                                                                                                                                                                                                                       |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| POST /api/quotations           | Optional `simple: true` enables the streamlined flow. Send `listingId`, `quantity`, `unit`, optional `note` or `requirementId`, and the mode-specific fields. Sale requires `paymentPreference`. Exchange requires `offeredListingId` and `offeredQuantity`. |
| GET /api/quotations/summary    | Adds `newReceived` and `pendingSent` counts.                                                                                                                                                                                                                 |
| GET /api/quotations/:id        | Adds participant contact after acceptance.                                                                                                                                                                                                                   |
| GET /api/materials/:id/contact | Returns the opted-in owner contact to an approved business.                                                                                                                                                                                                  |
| PATCH /api/customers/me        | Accepts boolean `showBusinessPhone`.                                                                                                                                                                                                                         |
| GET /api/transactions/:id      | Includes the other participant's business number and retains the stored agreed terms.                                                                                                                                                                        |

The public material projection includes an opaque `ownerId` to display Manage Listing for the owner. Backend authorization still checks ownership on every mutation.

### Viva guide

- **Where does Node.js run?** `backend/server.js` starts Express. `backend/config/db.js` connects Mongoose to Atlas using environment variables.
- **How do routes work?** `backend/routes` matches a URL and HTTP method. Middleware checks permissions before a controller reads or writes a Mongoose model. Errors go through the centralized error handler.
- **How do login and approval work?** `authController.js` uses bcrypt to hash passwords and issues a JWT in an HttpOnly cookie. `authenticate.js` loads the user, checks their current role and can require business approval. `customerController.js` records authorized admin decisions and audit history.
- **Where is CRUD?** `materialController.js` creates, reads and edits listings and supports withdrawal. `quotationController.js` reads requests and changes their states. The frontend sends JSON or form data through `frontend/src/api/httpClient.js`.
- **Where are the request rules?** `quotationOffer.js` validates quantities and calculates prices in paise. The controller chooses the listing price for simple purchases. Payment preference is stored as text. Exchanges reference buyer-owned material, and donations reject payment data.
- **Why use database transactions?** `transactionController.js` and `transactionStock.js` commit the deal, inventory changes and audit together. A concurrent request must still see enough available stock. Completion settles reservations once, and an eligible cancellation releases them.
- **How do we test?** From `backend`, set `$env:WASTEMATCH_TEST_ATLAS = '1'` and run `npm.cmd test`. The Phase 9.1 regression covers listed prices, contact opt-in, accepted contact privacy, donation restrictions and both stock commitments after an exchange counteroffer. Run lint and formatting checks in both folders and `npm.cmd run build` in `frontend`.

Payment gateways, logistics tracking, real-time chat and the full administrative portal remain outside Phase 9.1.

### Verification results

All 56 backend tests passed with Atlas enabled. Frontend and backend ESLint and Prettier checks passed, and Vite produced a production build. The complete deal regression passed in Chrome at 1440, 1024, 768 and 390 px, including pickup, handover, receipt, cancellation, a printable PDF and reviews. Verification created no additional demo records in the main database.

## Phase 10 — Admin Portal

Administrators land at `/admin` after sign-in. Business accounts continue to use `/dashboard`. The admin Overview shows live platform counts, active material categories, and business registrations and deals created within the last six calendar months. It includes no estimated environmental impact.

| Admin page          | Local path            | Purpose                                                                        |
| ------------------- | --------------------- | ------------------------------------------------------------------------------ |
| Overview            | `/admin`              | Business approvals, listings, requests, deals and activity charts              |
| Business Management | `/admin/customers`    | Find businesses, review applications, suspend and reactivate                   |
| Material Management | `/admin/materials`    | Filter listings, view stock and withdraw with a reason                         |
| Buyer Requirements  | `/admin/requirements` | Monitor shared and private records, withdraw inappropriate shared requirements |
| Requests & Offers   | `/admin/requests`     | Read-only offer terms and party information                                    |
| Deal Monitoring     | `/admin/deals`        | Read-only commitments, payment preferences and pickup milestones               |
| Reviews             | `/admin/reviews`      | Hide and restore feedback without changing its text or rating                  |
| Reports & Analytics | `/admin/reports`      | View charts and download CSV reports                                           |
| Audit Logs          | `/admin/audit`        | Search append-only action history                                              |
| My Profile          | `/admin/profile`      | View the signed-in administrator's profile                                     |

### API and data rules

The Express router in `backend/routes/adminRoutes.js` runs `authenticate` and `requireRole('admin')` before every endpoint. Moderation mutations also run `requireTrustedOrigin`. Existing customer details and review endpoints stay under `/api/customers/:id` and `/api/customers/:id/review`.

- `GET /api/admin/overview` returns counts and chart series.
- `GET /api/admin/:directory` lists records with `q`, `page`, `limit`, and directory-specific filters such as `status`, `type`, `category`, `access` or `visibility`. `GET /api/admin/:directory/:id` returns selected details. Directory keys are `businesses`, `materials`, `requirements`, `requests`, `deals`, `reviews` and `audit`.
- `PATCH /api/admin/:directory/:id/moderation` accepts `action`, `reason` and the displayed record's `updatedAt`. Actions are `suspend`, `reactivate`, `withdraw`, `hide` and `restore`, as appropriate. A stale or ineligible change returns 409. Moderation and its audit record are written in one MongoDB transaction.
- `GET /api/admin/reports/:directory.csv` streams a report for `businesses`, `materials`, `requests` or `deals`. The report applies the same search and directory filters when supplied in the URL.

The optional `User.suspendedAt` field distinguishes an admin suspension from self-deactivation. Suspended accounts cannot use existing sessions to act. Only accounts suspended by an administrator can be reactivated here. Moderation updates listing or requirement status or review visibility without deleting the original record. Listing moderation preserves committed inventory. An eligible participant can cancel before handover to release reservations, and an eligible buyer can record receipt after an already confirmed handover. If the buyer is suspended after handover, their eligibility must be restored or the case investigated manually.

Directory and export projections select allowed fields explicitly. Private requirements contribute monitoring metadata without their titles, material names or quantities. Admin deal views share pickup milestones without exact addresses or phone numbers. Audit views expose action summaries and responsible parties without arbitrary metadata. The portal does not verify or process payments.

### Streams and viva notes

- **Why a Mongoose cursor?** A full report could have many rows. A cursor fetches batches as needed. `backend/controllers/adminExport.js` converts each record into a CSV line and yields it to a Node.js readable stream. `pipeline` handles backpressure and closes the cursor when iteration completes or the download disconnects.
- **How is CSV kept safe?** Every cell is quoted and inner quotes are doubled. Text that could start a spreadsheet formula is prefixed with an apostrophe. Export columns omit contact details, credentials, private notes and addresses.
- **How is an admin mutation authorized?** The HttpOnly JWT identifies a user. The Express middleware loads their current account and checks activity and role. The controller validates the action and version before updating the record and appending an audit event together.
- **Why preserve withdrawn listings?** Existing offers and deals reference the original listing. Reservation finalization or release must still find that listing, even after it is removed from the marketplace.
- **How are reviews moderated?** The original record and rating are kept. Public listings and aggregates exclude a review while its visibility flag is hidden.
- **How do we verify changes?** Run `npm.cmd run lint` and `npm.cmd run format:check` in both apps and `npm.cmd run build` in `frontend`. From `backend`, set `$env:WASTEMATCH_TEST_ATLAS = '1'` and run `npm.cmd test`. Integration tests use disposable databases.

## Phase 11A — Final QA and deployment preparation

### Backend and academic inventory

| Folder                                     | Responsibility                                                                                      |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `backend/config`                           | Environment validation, Atlas connection, cookie settings and domain constants                      |
| `backend/routes`                           | Express route definitions and permission checks, including the production SPA fallback              |
| `backend/controllers`                      | Account, listing, request, deal and administration workflows                                        |
| `backend/middleware`                       | JWT session verification, role and approval checks, error mapping, rate limiting and upload parsing |
| `backend/models`                           | Mongoose schemas, references, constraints and indexes                                               |
| `backend/utils`                            | Input validation, matching, offer pricing, stock updates, image files and projections               |
| `backend/demo`                             | Labelled demo data, bundled WebP assets and scoped cleanup tools                                    |
| `backend/tests` and `backend/test-support` | Node test runner and temporary isolated database fixtures                                           |

`User` represents the two account roles. A business owns `MaterialListing` and `BuyerRequirement` records. A `SavedMaterial` links one account to one listing. A `Quotation` links the buyer, supplier and material and can reference a buyer requirement. A `Transaction` is unique per quotation and stores one or two inventory commitments. A `Review` links participants of a completed deal. An `AuditLog` records significant actions with an actor and affected record.

The primary API groups are `/api/auth`, `/api/customers`, `/api/materials`, `/api/saved-materials`, `/api/requirements`, `/api/quotations`, `/api/transactions`, `/api/dashboard`, `/api/admin` and `/api/health`. The preceding phase notes document their workflows. Key Node concepts to explain are CommonJS modules, Express middleware, async/await, validation, REST status codes, environment variables, Mongoose transactions, multipart uploads, file paths and stream backpressure in CSV exports.

In the core workflow, businesses register, an administrator reviews the application, and approved participants can publish a listing or start a request. The recipient can accept, reject or counter. Confirming an agreed deal atomically reserves available stock. Pickup, handover and receipt progress under participant authorization. Completion transfers the committed stock and enables reviews. Pre-handover cancellation releases stock.

### Same-origin production setup

Use one HTTPS Node web service for Express, the Vite build, the APIs and material uploads, with MongoDB Atlas for records. The browser production build defaults to `/api`. Express serves `frontend/dist` in production and returns the React entry point for browser refreshes of client routes. Missing API routes, images and JavaScript files retain HTTP 404. Local development continues to use ports 5173 and 5000.

- **Accounts.** A hosting account and a MongoDB Atlas account or access to the existing project. A repository hosting account is needed if the chosen host pulls from a private Git repository. Configure an Atlas application database user scoped to `wastematch` and allow the service’s verified outbound access through the Atlas network configuration. Use separate credentials for fixture database testing.
- **Build from the repository root.** `npm --prefix backend ci --omit=dev && npm --prefix frontend ci --include=dev && npm --prefix frontend run build` on Node 24.
- **Start.** `npm --prefix backend start`. Configure the host health check to `/api/health`. Keep `backend/demo/assets` in the build.
- **Runtime settings.** Configure `NODE_ENV=production`, host-managed `PORT`, `CLIENT_URL` equal to the public HTTPS origin without a trailing slash, `MONGODB_URI` selecting the existing `wastematch` database, and a strong random `JWT_SECRET`. Use host secret settings. Keep `MONGODB_DNS_SERVERS` unset in production. Set `VITE_API_BASE_URL=/api` in the hosting build environment. An explicit build value takes precedence over a local frontend environment file. For a PowerShell smoke build, run `$env:VITE_API_BASE_URL = '/api'` before the frontend build. Set `TRUST_PROXY_HOPS=1` only after confirming that direct access is blocked and exactly one trusted reverse proxy supplies the client address.
- **Uploads.** Use the Cloudinary configuration below for persistent user uploads.
- **HTTPS and cookies.** Production authentication sends a Secure, HttpOnly, SameSite=Lax host cookie. Mutations verify the configured request Origin. Same-origin deployment avoids cross-site cookie restrictions and credentialed cross-origin configuration. Run actual login, refresh, sign-out and upload checks against the public HTTPS domain before launch. [MDN cookie guidance](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies)

### Security review and known limitations

Passwords use bcrypt and responses exclude the hash. Sessions use signed, expiring JWTs and load the current account on protected requests. Unapproved and suspended accounts are restricted at the API. The app validates input and projects fields for public, participant and administrative views. File uploads enforce count and size limits, decode bounded raster images and store generated WebP names. MongoDB transactions and conditional updates protect stock. CSV cells are escaped and formula-like text is prefixed defensively. Both lockfiles were checked with `npm audit`.

The built-in rate limiter is per process. Use one instance for this release and validate the hosting proxy behavior before serving public traffic. Production HTTPS, network allowlisting, durable storage, backups and operator wording for public policies need host-side confirmation. WasteMatch records payment preferences and deal milestones and leaves payment arrangements and dispute handling to the participants and platform operator. Phase 11A prepares and verifies the project locally.

### Verification results

The full Atlas-enabled suite passed 59 tests, including the existing 58 and the new production routing regression. Frontend and backend ESLint and Prettier passed. The same-origin Vite production build passed an Express smoke test for nested page refresh, JavaScript delivery, JSON 404 and protected API 401. Both npm audits reported zero known advisories. A read-only audit of existing demo data found 276 image references with present files and zero missing targets among the model references checked. Test registrations and workflow mutations were made in dedicated fixtures.

## Phase 11B — Render Free, Atlas and Cloudinary

Run Express and the Vite build in one HTTPS Render Free web service. Atlas keeps the existing application records. New user-uploaded photos are stored in Cloudinary through signed server-side uploads, while bundled demo WebP files are served by Express directly from the repository.

### Exact Render settings

| Setting           | Value                                                                                                                                    |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Service type      | Web Service, Node runtime, Free instance                                                                                                 |
| Root Directory    | Leave blank (repository root)                                                                                                            |
| Build Command     | `npm --prefix backend ci --omit=dev && npm --prefix frontend ci --include=dev && VITE_API_BASE_URL=/api npm --prefix frontend run build` |
| Start Command     | `npm --prefix backend start`                                                                                                             |
| Health Check Path | `/api/health`                                                                                                                            |
| Auto-Deploy       | Off until a deployment is approved                                                                                                       |

| Environment variable                         | Value or purpose                                                                                          |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `NODE_VERSION`                               | `24.16.0`                                                                                                 |
| `NODE_ENV`                                   | `production`                                                                                              |
| `SKIP_INSTALL_DEPS`                          | `true`, because the build command installs both lockfiles                                                 |
| `VITE_API_BASE_URL`                          | `/api`, also set explicitly by the build command                                                          |
| `CLIENT_URL`                                 | Exact public HTTPS origin of this Render service, without trailing slash                                  |
| `MONGODB_URI`                                | Existing Atlas connection for the `wastematch` database                                                   |
| `JWT_SECRET`                                 | Strong random secret managed in host settings                                                             |
| `CLOUDINARY_CLOUD_NAME`                      | Cloudinary product environment name                                                                       |
| `CLOUDINARY_API_KEY`                         | Cloudinary server API key                                                                                 |
| `CLOUDINARY_API_SECRET`                      | Cloudinary server API secret                                                                              |
| `PORT`                                       | Render supplies this automatically, normally `10000`                                                      |
| `MATERIAL_UPLOAD_DIR`, `MONGODB_DNS_SERVERS` | Leave unset on Render for this deployment                                                                 |
| `TRUST_PROXY_HOPS`                           | Leave unset initially. Set `1` only after verifying one trusted forwarding hop and blocked direct access. |

Configure the Atlas Network Access list with the Render service’s verified outbound ranges and scope the application's database user to the required database. Keep credentials in Render’s secret settings and keep local environment files out of the repository. Both Express and Vite use the same public site origin. In production, the session uses a Secure, HttpOnly, SameSite=Lax `__Host-` cookie. Vite build settings are public, so put Cloudinary and Atlas secrets only in the backend runtime environment.

Render Free can sleep after 15 minutes of inactivity and its local filesystem is ephemeral. Cold starts, outbound bandwidth and build-hour limits apply. Cloudinary Free has 25 monthly credits across eligible storage, delivery and transformation usage. Atlas Free has storage and collection limits. Keep the bundled demo image files in Git, retain independent backups as needed, and monitor service usage. [Render Free limits](https://render.com/docs/free) · [Render outbound IP ranges](https://render.com/docs/outbound-ip-addresses) · [Cloudinary pricing](https://cloudinary.com/pricing) · [Atlas Free limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)

### Upload lifecycle and migration

The existing Express authorization and upload limits run first. Sharp checks the input type and pixel count and converts it to bounded WebP. The backend streams that WebP to Cloudinary with a server-generated public ID and stores only the delivery URL in the existing listing image field. The frontend accepts exact managed HTTPS Cloudinary URL patterns and the existing bundled image paths. Production requires all three Cloudinary settings. Local development can use its filesystem when none of those settings are present.

Removing a cloud image from a listing keeps the CDN file available to older request and deal snapshots. If a listing write fails, the backend attempts to remove only freshly generated assets from that failed request. Retained cloud files count toward storage usage.

From `backend`, run `node migrate-material-images.js` to inventory listing, quotation and deal images without writes. Bundled photos stay in place. If the inventory finds unique local photos to migrate, review the result and then use `node migrate-material-images.js --apply --confirm`. The migration backs up affected image fields under ignored `tmp/cloudinary-migration/`, uses stable public IDs with overwrite disabled, checks CDN delivery, and updates only records whose source image fields still match. It preserves the original photos. Missing, ambiguous, or unsupported references stop application. Reruns skip records already pointing at Cloudinary. Keep this local backup outside Git.

The current inventory found 276 bundled demo listing references and 107 bundled historical references. There were zero local uploads, missing sources or affected records, so this release needs no existing image migration or backup.

### Release verification

Run `npm.cmd run lint` and `npm.cmd run format:check` in both packages. Build the frontend with `$env:VITE_API_BASE_URL='/api'; npm.cmd run build` in PowerShell. From `backend`, set `$env:WASTEMATCH_TEST_ATLAS='1'` for the full Atlas suite. Set `$env:WASTEMATCH_TEST_CLOUDINARY='1'` to include the signed upload and HTTPS CDN delivery test using disposable fixture data. The provider test uses configured local credentials without displaying them.

Before the eventual launch, verify `/api/health`, first-load and refreshed SPA routes, a login and sign-out over actual hosted HTTPS, a Cloudinary upload after a cold start, and a bundled demo image. Keep `.env`, uploads, `node_modules`, build output and temporary QA or migration files out of Git. Commit the package lockfiles, application source and bundled demo assets when repository publication is authorized.

### Administrator credential rotation

Run this from the project root in Windows PowerShell when ready to replace the current administrator login with `admin@wastematch.example`:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\backend\rotate-admin.ps1
```

Enter the existing administrator email and password, then confirm a new password in the masked prompts. The script verifies the active administrator and the existing password, rejects a conflicting email, keeps the account ID and role, and records one audit event without credentials. A per-account session version revokes previous administrator sessions without affecting business sessions. Sign in with the new identifier after rotation. This application does not require mailbox verification for login.

Account-specific demo seeds require `DEMO_BUSINESS_ID` and `DEMO_BUSINESS_NAME` in the ignored backend environment file. Use only a business explicitly authorized for that seed. Independent registrations continue through the existing approval workflow. This repository uses environment templates and needs separately configured Atlas and Cloudinary access.

### Local administrator recovery

If the original administrator password is unavailable, use the existing authorized Atlas connection in the ignored backend environment file. From the project root in Windows PowerShell, run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\backend\recover-admin.ps1
```

Select an active administrator by email, retype the email to confirm, and enter and confirm a new password at the masked prompts. The existing administrator receives the email `admin@wastematch.example`. Recovery preserves the account ID and history, adds an audit event, and revokes its previous sessions. If the destination email belongs to another account, recovery stops. This command requires authorized database access and runs locally.

After recovery, sign in through the existing login page with the new credentials and open the administrator overview. A previously open administrator session should require a fresh sign-in.
