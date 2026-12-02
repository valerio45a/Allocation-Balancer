# Allocation Architect

A streamlined full-stack FinTech web application for young retail investors (ages 18–35) to track portfolio holdings, define target asset allocation percentages, and calculate exact dollar BUY/SELL rebalancing actions—with optional new capital injection.

## Tech Stack
- **Frontend:** HTML5, CSS3 (Light/Dark theme toggle), Vanilla JavaScript
- **Backend:** Node.js, Express.js
- **Database:** File-backed SQLite (`db/allocation.db`)

## Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- npm (included with Node.js)

## Installation
1. Clone or unzip the project folder and open a terminal in the project root (`allocation-balancer`).
2. Install dependencies:
   ```bash
   npm install

## AI Usage Disclosure

Google Gemini was used as a development and documentation assistant during the construction of Allocation Architect. Specifically, AI assistance was used to:

Code Scaffolding & Iteration: Generate and refine boilerplate code for the Express.js REST API (server.js), SQLite database schema and seed script (seed.js), and frontend interface (public/index.html, public/styles.css, public/script.js), including CRUD endpoints, integer-cent rebalancing logic, new capital injection, and the light/dark mode toggle.

Debugging & Troubleshooting: Diagnose and resolve runtime issues encountered during local testing, including form submission page reloads, SQLite insert handling for zero-value boundary cases, and dynamic table updates when entering new capital.

Testing & Documentation Structure: Organize the pre-calculated test plan (T1–T7), README.md setup instructions, and final report checklist.

Verification & Author Responsibility: All architectural decisions, feature scope adjustments (such as omitting non-meaningful summed share counts and enforcing manual price entry for test reproducibility), and final code were reviewed and executed locally by the author. Every financial calculation was independently verified against manual expected results, and all seven test cases—including initial failures on T2, T5, and T7—were debugged, re-tested, and confirmed working via screenshots and a live local demonstration.