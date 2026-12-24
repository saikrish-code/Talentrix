# Talentrix

Talentrix is a recruitment platform. Companies post jobs, candidates apply with a resume, and the hiring team reviews, interviews and decides in one place.

**Live demo:** https://talentrix-nu.vercel.app

| Demo account | Email | Password |
| :-- | :-- | :-- |
| Admin | `admin@talentrix.io` | `password123` |
| Recruiter | `recruiter@talentrix.io` | `password123` |
| Hiring manager | `manager@talentrix.io` | `password123` |
| Interviewer | `interviewer@talentrix.io` | `password123` |

Everyone shares the demo, and anyone can read or change what is in it. Please use made-up details.

## What it does

- **Career page.** Candidates see open jobs and apply with a PDF or DOCX resume of up to 4 MB.
- **Resume reading.** Talentrix pulls skills, experience and job title out of the file, and shows them next to the original.
- **Match scores.** Each application gets a score for skills, experience and seniority, with the reasons in plain words. An admin sets the weights.
- **Similar people.** Each job lists people in the database whose resume is close to it, using vector search in PostgreSQL.
- **Pipeline board.** Drag candidates between eight stages, or move several at once. Candidates who wait more than five days are flagged.
- **Interviews.** Pick a time yourself, or send the candidate a private link to choose one of the panel's free slots. Double bookings are refused.
- **Scorecards.** Interviewers get questions for the job and rate the candidate. Their scorecards become one panel summary that points out disagreements.
- **Analytics.** Time to hire, pipeline funnel, application sources and interview load, all calculated from real records.
- **Decision log and privacy.** Decisions are recorded with the person who made them. Admins can delete everything about a candidate.
- **Roles.** Admin, HR manager, recruiter, hiring manager and interviewer each see and change only what they should. The API checks every request.

A person makes every hiring decision. Scores are suggestions, and nobody is rejected automatically.

### With and without AI

Talentrix works without an AI key. It then reads resumes, scores matches and drafts text with simple rules, and the screens say so.

With a key, a model does this work, and the rules take over if a request fails. You can use OpenAI, any service with the same API (such as Groq), Google Gemini, Azure OpenAI, Anthropic or a local Ollama.

### What it does not do

Talentrix does not send emails. It fills in the text and opens it in your own email app. It also does not read outside calendars: free slots come from the interviews booked in Talentrix.

## How it is built

```mermaid
graph LR
    Browser --> Web[apps/web<br>Next.js]
    Web -->|adds the login token| API[apps/api<br>NestJS]
    API --> DB[(PostgreSQL<br>with pgvector)]
    API -.->|optional| AI[AI provider]
```

The browser only talks to the website. The website keeps the login token in a cookie that scripts cannot read, and passes requests on to the API.

| Part | Built with |
| :-- | :-- |
| Website | Next.js 15, React 18, Tailwind CSS, SWR, NextAuth.js |
| API | NestJS 10, Prisma 5, Zod, Passport JWT |
| Database | PostgreSQL with pgvector. Resumes are stored here too |
| Repository | npm workspaces, Turborepo, TypeScript |

```
apps/web                 Website
apps/api                 API
apps/api/prisma          Database schema and migrations
packages/ui              Shared components
packages/shared-types    Types, roles and permissions used by both apps
```

## Run it on your computer

You need Node.js 20 or newer, and PostgreSQL with the pgvector extension. Docker is the easiest way to get the database.

1. Get the code and install it.

   ```bash
   git clone https://github.com/saikrish-code/Talentrix.git
   cd Talentrix
   npm install
   ```

2. Start a database.

   ```bash
   docker run -d --name talentrix-postgres -e POSTGRES_USER=talentrix_user -e POSTGRES_PASSWORD=changeme -e POSTGRES_DB=talentrix -p 5432:5432 pgvector/pgvector:pg16
   ```

3. Copy `.env.example` to `.env`, and set `JWT_SECRET` to a long random text. This command prints one:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

4. Build the project, create the tables and add the demo company.

   ```bash
   npm run build
   npm run db:migrate:deploy
   npm run db:seed
   ```

5. Start the website and the API.

   ```bash
   npm run dev
   ```

Open http://localhost:3000 and sign in with a demo account. The API documentation is at http://localhost:4000/api/docs.

## Settings

All settings live in `.env`. [`.env.example`](.env.example) lists every one.

| Name | Needed | What it is |
| :-- | :-- | :-- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Yes | Signs logins. The website and the API must use the same value |
| `NEXTAUTH_URL` | Local | Address of the website. Vercel sets this by itself |
| `API_INTERNAL_URL` | No | Where the website finds the API. Default: `http://localhost:4000` |
| `TALENTRIX_AI_PROVIDER` | No | `openai`, `google`, `azure_openai`, `anthropic` or `ollama` |
| `OPENAI_API_KEY` | No | Key for OpenAI or a compatible service |
| `OPENAI_BASE_URL` | No | Address of a compatible service. For Groq: `https://api.groq.com/openai/v1` |
| `OPENAI_MODEL` | No | Model name. Set this when you use Groq |
| `SEED_DEMO_DATA` | No | `true` creates the demo company when the API container starts |

## Commands

| Command | What it does |
| :-- | :-- |
| `npm run dev` | Starts both apps and reloads them when you change code |
| `npm run build` | Builds everything |
| `npm test` | Runs the unit tests |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Checks the code style |
| `npm run db:migrate` | Creates a migration after you change the schema |
| `npm run db:migrate:deploy` | Applies the migrations |
| `npm run db:seed` | Adds the demo company, once |
| `npm run db:studio` | Opens a browser for the database |

## Put it online

The repository is ready for [Vercel Services](https://vercel.com/docs/services), which is in beta. [`vercel.json`](vercel.json) defines a public website and a private API that only the website can reach. The API runs from [`Dockerfile.vercel`](Dockerfile.vercel) and applies the migrations when it starts.

1. Create a Vercel project from this repository.
2. Add a PostgreSQL database to it. Neon works and includes pgvector. It sets `DATABASE_URL` for you.
3. Add `JWT_SECRET`, and an AI key if you want one.
4. Deploy.

Set `SEED_DEMO_DATA` to `true` only for a public demo, because the demo passwords are printed above. For your own company, run `npm run db:seed` once, sign in as the demo admin, add your own admin under **Settings > Team**, and suspend the demo accounts.

## License

No license is set. All rights reserved.
