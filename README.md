# RiseIT Consulting Website

A modern, premium landing page and single-page application (SPA) built for **RiseIT Consulting** — the premier student-led IT consulting sandbox. 

This platform bridges the gap between classroom learning and real industry practice by offering specialized mentoring tracks (Advisory, Implementation, Assurance) and connecting students with top industry experts.

## 🚀 Key Features

- **Consulting Sandbox Aesthetic**: A sleek, dark-mode, glassmorphism design that establishes premium professional credibility.
- **Single-Page Architecture**: Fast, lightweight routing handled entirely client-side via Vanilla JavaScript (`showPage` logic).
- **Zero Build-Step Setup**: Built using pure HTML, Vanilla JS, and Tailwind CSS (via CDN) for instant development and easy deployment.
- **Conversion-Optimized Funnels**: Targeted user journeys for three distinct personas:
  - IT Students (Mentees & Associates)
  - Industry Professionals (Mentors)
  - Corporations & Universities (Partners)

## 📁 Project Structure

Currently, the application relies on a streamlined architecture for rapid prototyping:

```
RiseIT/
├── index.html           # Main entry point: Contains all HTML markup and structure
├── style.css            # Custom CSS styling and Tailwind integration via CDN
├── script.js            # Vanilla JavaScript for page transitions and form logic
├── server.js            # Node server: serves the site and saves form submissions
├── mailer.js            # Emails the team and the applicant for each submission
├── .env.example         # Settings template (copy to .env)
├── RiseIT_Full_Logo.png # Main brand logo
└── README.md            # Project documentation (this file)
```

Saved submissions go to `data/submissions/<form>.jsonl` (one JSON object per line). The `data/` folder holds personal data: it is never served by the server and is excluded from git.

## 🛠️ Getting Started

Since this project does not rely on Node.js build tools (like Vite or Webpack) in its current iteration, getting started is incredibly simple.

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd RiseIT
   ```

2. **Install and run (Node.js 20.12 or newer):**
   ```bash
   npm install
   npm start
   ```
   Then open your browser and navigate to **[http://localhost:3000](http://localhost:3000)**.

   Opening `index.html` directly or with another static server shows the pages, but forms can't be submitted without `server.js`.

3. **Turn on email (optional):** copy `.env.example` to `.env` and fill in the `EMAIL_*` settings. When the server starts it prints whether email is on. With email on, every submission:
   - emails the team at `NOTIFY_EMAIL` with all the answers (hitting Reply answers the applicant), and
   - sends the applicant a short "we've received it" confirmation (turn off with `SEND_CONFIRMATION_EMAILS=false`).

   Submissions are always saved first; if an email fails, the error is logged and the submission is kept. Each visitor can submit up to 5 forms per 15 minutes (`SUBMISSION_RATE_LIMIT_*`).

## 📱 Page & Navigation Flow

The site navigation has been modernized to support scalable programs:

- **Home**: Impactful hero, Trust Bar, "The Sandbox Approach" (Value Prop), Specialty Tracks, and B2B/Mentor split CTA.
- **About**: Strategic Consulting Storytelling Experience (Hero, Who We Are & Objective, Market Opportunity & Interactive Growth Trajectory, Vision, 4-Pillar Mission, and Closing Statement).
- **Programs**:
  - **Mentoring Program**: 12-week intensive curriculum covering Advisory, Implementation, and Assurance tracks.
  - **RiseTalk Events**: Industry webinars and digital transformation masterclasses.
- **For Partners**: Information on collaborating for real-world case studies and talent pipelining.
- **Apply Now / Join Us**: Recruitment funnels for Mentees (Sandbox Participants) and Internal Associates (Managing Partners, Delivery Leads, etc.).

## 🎨 Design System

- **Framework**: Tailwind CSS (loaded via CDN)
- **Typography**: Inter (Primary) and Open Sans (Secondary)
- **Color Palette**: 
  - Deep Purples (`#240046`, `#3C096C`, `#5A189A`)
  - Accent Yellow (`#EDF67D` and `#FFFF3F`)
- **UI Elements**: Glassmorphism (`backdrop-blur`), subtle gradients, and CSS micro-animations.

## 🔮 Future Roadmap

While the current architecture is a lightweight HTML file for rapid deployment, future iterations plan to migrate this codebase into a component-based structure using **React** and **Vite** for better maintainability as the platform's features (e.g., dynamic Mentor Directories and Blog platforms) expand.

## 📄 License

This project is licensed under the MIT License.