# eTaman

eTaman is a park management system for **Jabatan Landskap Negeri Johor (JLNJ)**. It brings public park records from all local authorities (PBT) in Johor into one place, where officers can update their parks, view them on a map, and produce reports.

## Group Members

- **Danish Faris**: Park Profile and Mapping
- **Edward Thian**: Data Gathering
- **Zulaikha**: Visualizations and Analytics
- **Nurin Qistina**: System Administration

## Technology

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Django
- **Database:** SQLite for local development, PostgreSQL in production
- **External services:** Google Maps, Google Gemini

## Getting Started

You need [Node.js](https://nodejs.org) 20.19+ or 22.12+, [Python](https://python.org) 3.12+, and [Git](https://git-scm.com).

### 1. Clone the project

```bash
git clone https://github.com/FleepyDean/eTaman-Park-Management-System.git
cd eTaman-Park-Management-System
```

### 2. Add environment variables

Create a file named `.env` in the project root:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_GOOGLE_MAPS_API_KEY=your-google-maps-key
GEMINI_API_KEY=your-gemini-key
GEMINI_MODEL=gemini-3.5-flash-lite

# Choose your own login passwords before running the first migrate
ETAMAN_ADMIN_PASSWORD=choose-a-password
ETAMAN_OFFICER_PASSWORD=choose-a-password
```

The Google Maps key is used by the park map, and the Gemini key by the chatbot. The rest of the system runs without them. Never commit `.env` to GitHub.

### 3. Start the backend

```bash
cd django_backend
python -m venv venv

# Windows
venv\Scripts\activate
# macOS / Linux
source venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python manage.py seed_data   # optional: adds sample parks
python manage.py runserver
```

### 4. Start the frontend

Open a second terminal in the project root:

```bash
npm install
npm run dev
```

Open <http://localhost:5173>. Keep both terminals running while you use the system.

### 5. Log in

The first `migrate` creates these accounts, using the passwords you set in `.env`:

- **JLNJ administrator:** `adminjlnj`
- **PBT officer:** `pbt` followed by the PBT code in lowercase, such as `pbtmbjb`

## Running Tests

From `django_backend`, with the virtual environment active:

```bash
python manage.py test taman
```

The login test expects the default passwords, so comment out the two `ETAMAN_` lines in `.env` while you run the tests.

## Contributing

Create a branch from the latest `main`, then open a pull request on GitHub:

```bash
git checkout main
git pull origin main
git checkout -b feature/your-feature-name

git add .
git commit -m "Describe your change"
git push -u origin feature/your-feature-name
```

## More Documentation

- [Deployment guide](DEPLOYMENT.md)
- [Park Profile and Mapping details](docs/ADP2_PARK_PROFILE_MAPPING.md)
