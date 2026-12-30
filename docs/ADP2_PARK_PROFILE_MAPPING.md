# ADP2: Park Profile and Mapping Subsystem

Branch: `feature/park-profile-mapping`. The stack is unchanged: Django, React with Vite and Tailwind, SQLite locally and PostgreSQL in production.

## Read this first (team integration)

- **Park write APIs now need a login token.** Create, update, delete, image, facility, boundary and document calls return 401 without `Authorization: Bearer <token>`. Frontend code should call `apiFetch` or `apiJson` from `src/api.js`.
- **System Administration endpoints now need a JLNJ admin token.** Master data can still be read by anyone, but only admins can change it; the user list and audit log are admin only. `/api/admin/users/<pk>/assign/` is currently unreachable because the `<str:action>` route above it in `urls.py` matches first.
- **A Google Maps API key is required** for the map explorer, boundary drawing and profile polygons.
- **District boundary data does not exist yet**, so the "pin inside district" check is skipped until it is imported.

## 1. Summary of improvements

| ID | What was built |
|----|----------------|
| PARK-01 | 0–100% completeness score with checklist, colour indicators and "fix" links on the profile; score column, sort and filter on the management list. Visible only to officers who may manage the park. |
| PARK-02 | Facility records with type (from Master Data), quantity, condition (Baik, Perlu Dibaiki, Rosak), inspection date and internal remarks; profile summary; aggregation API for analytics. |
| PARK-03 | "Peta Taman" page: public map of Johor with clustering, combinable filters (daerah, category, PBT, facilities), count, preview card and link to the profile. |
| PARK-04 | Polygon drawing and editing with Terra Draw, geodesic area calculation, comparison with the recorded area, validation, and polygon display on the profile. |

Supporting work needed by the above:

- Server-side login with signed tokens and PBT jurisdiction checks (before this, all APIs were open).
- Official document upload, list, download and delete (private by default).
- A "view without logging in" guest mode, since the earlier UI required a login.

Existing problems fixed along the way:

- A new park saved without images was created twice.
- PBT officer ownership compared a full PBT name with a PBT code.
- Editing a park could drop select values that were not in the form's option list.
- Park images did not load on the local Vite dev server.

### Completeness weights

| Criterion | Weight | Rule |
|-----------|-------:|------|
| Required fields (nama, jenis, daerah, PBT, keluasan, lokasi, deskripsi) | 30 | All filled, otherwise 0 |
| Valid coordinates inside Johor | 20 | |
| Main cover photo | 15 | A park's only photo becomes the cover automatically. Several photos without a chosen cover earn 0 (warning) |
| Facility information | 15 | Any facility record earns 15; old yes/no flags only earn half |
| At least one official document | 10 | |
| Updated within 12 months | 10 | Evaluated at read time, so no scheduled job is needed |
| Boundary area verification | 0 | Shown as a separate warning unless given a weight |

Weights are set with `PARK_COMPLETENESS_WEIGHTS` (JSON) and must total 100. The area tolerance is `PARK_AREA_TOLERANCE_PERCENT` (default 10). Other optional settings are listed in `.env.example`.

## 2. New and modified files

**Modified**

- Backend: `config/settings.py`, `taman/models.py`, `taman/api.py`, `taman/urls.py`, `taman/views.py`, `taman/admin.py`, `taman/apps.py`, `requirements.txt`, `.dockerignore` (all under `django_backend/`)
- Frontend: `src/App.jsx`, `package.json`, `package-lock.json`, `vite.config.js`
- Config: `.env.example`, `.gitignore`, `Dockerfile`, `nginx.conf`

**New**

- `django_backend/taman/`: `auth_api.py`, `authz.py`, `constants.py`, `park_api.py`
- `django_backend/taman/services/`: `__init__.py`, `facilities.py`, `completeness.py`, `geometry.py`
- `django_backend/taman/migrations/`: `0005_park_profile_mapping.py`, `0006_park_profile_mapping_data.py`
- `django_backend/taman/management/commands/import_district_boundaries.py`
- `django_backend/taman/tests/` (replaces the empty `tests.py`)
- `src/api.js`
- `src/park/`: `constants.js`, `FacilityManager.jsx`, `FacilityOverview.jsx`, `CompletenessPanel.jsx`, `DocumentSection.jsx`
- `src/map/`: `googleMaps.js`, `filters.js`, `ParkMapExplorer.jsx`, `ParkLocationMap.jsx`, `BoundaryEditor.jsx`, `AreaVerification.jsx`
- `docs/ADP2_PARK_PROFILE_MAPPING.md`

## 3. Database changes and migration

| Table | Change |
|-------|--------|
| `Taman` | Add `boundary_geojson`, `boundary_area_m2`, `center_point`, `zoom_level` |
| `Daerah` | Add `boundary_geojson` |
| `Facility` | Add `legacy_key` (links a master type to an old yes/no flag) |
| `UserProfile` | Add `pbt_code` |
| `ParkFacility` (new) | Park, facility type (protected from hard delete), quantity (≥1), condition, last inspected, remarks, timestamps. Several rows of one type are allowed. |
| `TamanDocument` (new) | Park, title, file, original name, size, public flag, uploader, upload time |

`0006` links or creates the four old facility types and creates the 17 existing eTaman logins as Django users. It does not edit park rows and does not invent quantities or conditions.

```bash
# Back up the database first.
cd django_backend
pip install -r requirements.txt
python manage.py migrate
```

- To skip creating the built-in accounts, set `ETAMAN_SEED_DEMO_USERS=false` before migrating.
- On a public deployment, set `ETAMAN_ADMIN_PASSWORD` and `ETAMAN_OFFICER_PASSWORD` before migrating. To change one later: `python manage.py changepassword adminjlnj`.
- Rolling back with `python manage.py migrate taman 0004_merge_20260601_1729` drops the new tables and columns, including anything entered into them.

District boundaries, once an authoritative WGS84 GeoJSON file is available (for example from JUPEM or DOSM):

```bash
python manage.py import_district_boundaries districts.geojson --name-property district --dry-run
python manage.py import_district_boundaries districts.geojson --name-property district
```

## 4. API endpoints

"Manager" means a JLNJ admin, or a PBT officer whose jurisdiction covers the park.

| Method and path | Access | Purpose |
|-----------------|--------|---------|
| `POST /api/auth/login/` | Public | Returns a token and user details |
| `GET /api/auth/me/` | Logged in | Current user |
| `POST /api/auth/change-password/` | Logged in | Changes password, returns a new token |
| `GET /api/taman/` | Public | Now includes facility summary. Managers also get `quality`. |
| `GET /api/taman/?sort=completeness&order=asc\|desc&min_score=&max_score=&incomplete=1` | Logged in | Sort and filter by score; officers see only their parks |
| `GET /api/taman/<pk>/` | Public | Adds boundary fields; remarks and `quality` for managers only |
| `POST /api/taman/create/` | Logged in, within jurisdiction | Also accepts `facility_records`, `boundary_geojson`, `zoom_level` |
| `PUT /api/taman/<pk>/update/`, `DELETE /api/taman/<pk>/delete/`, image endpoints | Manager | Previously open |
| `GET, POST /api/taman/<pk>/facilities/` | GET public, POST manager | List or add facility records |
| `PUT, DELETE /api/taman/<pk>/facilities/<id>/` | Manager | Edit or remove a record |
| `GET /api/facilities/aggregate/?taman=&daerah=&pbt=&facility_type=&condition=` | Logged in (scoped) | Totals by park, district, PBT, type and condition, for VIS-02 |
| `GET /api/taman/<pk>/quality/` | Manager | Completeness report and flags |
| `GET /api/map/parks/?daerah=&jenis=&pbt=&facility=&bbox=` | Public | Lightweight GeoJSON; repeat `facility` to require several; `bbox` is `minLng,minLat,maxLng,maxLat` |
| `GET /api/map/filters/` | Public | Filter options |
| `POST /api/boundary/validate/` | Logged in | Validates and measures a polygon without saving |
| `PUT, DELETE /api/taman/<pk>/boundary/` | Manager | Save or remove a boundary |
| `GET, POST /api/taman/<pk>/documents/` | GET public (public files only), POST manager | PDF, Word or Excel, up to 10 MB |
| `DELETE /api/taman/<pk>/documents/<id>/delete/` | Manager | Delete a document |
| `GET /api/taman/<pk>/documents/<id>/download/` | Public files: anyone; private: manager | Download |

## 5. Dependencies and installation

| Package | Use |
|---------|-----|
| `shapely>=2.0,<3` | Polygon validity and containment |
| `pyproj>=3.6,<4` | Geodesic area on the WGS84 ellipsoid (PostGIS is not available) |
| `@googlemaps/js-api-loader`, `@googlemaps/markerclusterer` | Google Maps loading and clustering |
| `terra-draw`, `terra-draw-google-maps-adapter` | Boundary drawing |

```bash
pip install -r django_backend/requirements.txt
npm install
```

Create `.env` in the project root (do not commit it):

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_GOOGLE_MAPS_API_KEY=your-key
```

The key needs the Maps JavaScript API enabled with billing, and should be restricted by HTTP referrer. For Docker or Railway, set `VITE_GOOGLE_MAPS_API_KEY` as a build variable. The backend has its own `django_backend/Dockerfile` and needs a volume for uploads.

## 6. Testing

Automated (51 tests):

```bash
cd django_backend
python manage.py test taman
```

Manual, using the local demo accounts `adminjlnj / admin123` and `pbtmbjb / staff123`:

| Area | Steps | Expected |
|------|-------|----------|
| PARK-01 | As `pbtmbjb`, open an MBJB park with no photo or document. Add both and set a cover. | Score rises; those items turn green. List sorting and filtering follow the score. Other PBTs' parks show "-". |
| PARK-02 | Add Taman Permainan: 2 Baik and 1 Rosak. Save and reload. Then try quantity 0 and a future date. | Total 3, Baik 2, Rosak 1; invalid values cannot be saved. |
| PARK-03 | Log out, choose "Lihat Taman Awam", open "Peta Taman". Zoom, combine filters, reset, click a marker. | Clusters split on zoom; count follows filters; preview opens the profile. |
| PARK-04 | Edit a park, draw a polygon around the pin, drag a point, save. Repeat with crossing lines, and with the pin outside. | Area and difference update; invalid shapes show a message and are not saved; the profile shows the polygon. |
| Access | As `pbtmbjb`, call update on an MBIP park. | HTTP 403. |
| Regression | Search, add, edit, import CSV or Excel, delete one and several, view gallery, change password. | Behaves as before. |

## 7. Acceptance criteria

"Test" is an automated backend test. "Browser" is a scripted run in Microsoft Edge, with Google Maps in its keyless developer mode.

| Criterion | Verified by |
|-----------|-------------|
| Missing coordinates or cover lower the score and are identified; adding them raises it and clears flags | Test, Browser |
| Score stays within 0–100; sort and filter work | Test, Browser |
| Existing records load without errors | Upgrade of sample legacy rows on SQLite and PostgreSQL 18 (rows identical, no invented facility records) |
| Unauthorised users cannot see quality data | Test, Browser |
| Three playgrounds (2 good, 1 damaged) give total 3 and show the damaged one | Test, Browser |
| Invalid facility input rejected | Test (server), Browser (form) |
| Facility data persists, legacy availability stays visible | Browser |
| Facility data available to analytics | Test (API only; no dashboard consumes it yet) |
| Public map shows parks with valid coordinates and counts those without | Test, Browser |
| Clustering, combined filters, reset, preview card and profile navigation | Browser; filters also by Test |
| Draw, edit, redraw, remove and save boundaries | Browser |
| Area comparison, mismatch warning without overwriting, warning clears when corrected | Test, Browser |
| Configurable tolerance; missing or zero recorded area handled | Test |
| Invalid polygons and pin outside boundary rejected | Test, Browser (self-intersection, pin outside, unfinished drawing) |
| Pin inside district boundary | Test with synthetic geometry only; **not active until district data is imported** |
| Officers cannot modify parks outside their jurisdiction | Test, Browser (403 responses) |
| Phone-width layout has no sideways overflow | Browser (390 px viewport) |

## 8. Known limitations and open dependencies

**Needs action**

- Not tested with a real Google Maps API key.
- Authoritative district boundary data.
- Set `ETAMAN_ADMIN_PASSWORD` and `ETAMAN_OFFICER_PASSWORD` before the first migrate on a public deployment; the defaults are in the source code.
- Docker images and the Railway deployment were not built or tested. Attach a volume to the backend service: uploads use it automatically, and are lost on redeploy without one.

**Behaviour to know about**

- Accounts registered in the browser have no server account, so they are view-only. "Forgot password" is disabled for built-in accounts.
- Any save to a park, including by other subsystems, refreshes its "last updated" date.
- A park with one facility record earns full facility credit even if other old flags still lack quantity and condition; the profile lists those as not yet recorded.
- While editing points, a point hidden under the location pin cannot be grabbed; drag the pin aside first.
- Deactivated facility types stay on existing records. District deletion in System Administration is permanent and would remove that district's boundary.
- VIS-02 still needs to call the aggregation endpoint.

**Technical**

- `google.maps.Marker` is deprecated by Google but still supported.
- ESLint still reports errors in `src/App.jsx` (12, down from 15 before this work), one in `vite.config.js` and some in `src/SystemAdmin.jsx`; they predate this work. The new `src/park`, `src/map` and `src/api.js` files pass.
- The production build warns that the main JavaScript chunk is over 500 kB.
- The AI features (chatbot, description generator) were not tested.
