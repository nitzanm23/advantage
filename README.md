<a id="top"></a>

<div align="center">

  <img src="./assets/logos/logo.svg" alt="AdVantage logo" width="420" />

  <h1>📣 AdVantage</h1>

  <h3>A campaign workspace for landing pages, newsletters, and banners, built with vanilla JavaScript.</h3>

  <p>
    <a href="https://nitzanm23.github.io/advantage/">
      <img src="https://img.shields.io/badge/🌐_Live_Demo-Visit-4CAF50?style=for-the-badge" alt="Open the live demo" />
    </a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white" alt="HTML5" />
    <img src="https://img.shields.io/badge/CSS3-1572B6?logo=css&logoColor=white" alt="CSS3" />
    <img src="https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript" />
    <img src="https://img.shields.io/badge/Tests-node%3Atest-339933?logo=nodedotjs&logoColor=white" alt="Tested with node:test" />
    <a href="https://github.com/nitzanm23/advantage/actions/workflows/ci.yml">
      <img src="https://github.com/nitzanm23/advantage/actions/workflows/ci.yml/badge.svg" alt="CI status" />
    </a>
  </p>

</div>

<p align="center">
  <img src="./docs/demo.gif" alt="AdVantage demo on desktop: the home page showcase, opening the sample workspace, the campaign workflow, and editing a landing page headline with a live preview" width="100%" />
</p>

---

## 🎯 Overview

**AdVantage** is a campaign workspace in the browser. One campaign holds a landing page, a newsletter, and a banner that tell the same story: you edit each one with a live preview, link them together, review them, and export the campaign as a standalone HTML file.

It is the largest of my projects so far: 25 pages, accounts, a full create-edit-preview workflow, and 37 automated tests. There is no framework and no build step; every page is plain HTML, CSS, and ES modules.

> **Scope:** A frontend demo with no server. Accounts, campaigns, and images are saved in your own browser (`localStorage`), nothing is sent anywhere, and the password reset is a local demonstration without email. AdVantage is a fictional brand, so its pricing, roadmap, AI safety page, and team are product concepts.

---

## 🧭 How It Works

1. Press **Explore the sample workspace** on the login page for a ready-made demo, or create a local account.
2. Start from one of three **templates** (product launch, seasonal offer, event invitation) or an empty campaign.
3. Edit the **landing page**, **newsletter**, and **banner**, each with a live preview at desktop, tablet, and mobile widths.
4. Link them: the newsletter button can open the landing page, and the landing page can show the banner.
5. Choose **Save & mark ready** on each asset, then **Download HTML** to export the whole campaign as one file.

---

## ✨ Features

- **Three linked asset editors:** Text, images, colors, and layout, each with a live preview and a warning when the text and background colors have low contrast.
- **Templates:** Three designed starting points that create a complete draft campaign in one click.
- **Campaign management:** Search, status filters (active, upcoming, ended, drafts), scheduled dates, duplicate, and renew.
- **A guided workflow:** Every campaign shows its next step: plan, build, review, export.
- **Backup and export:** Download your workspace as JSON and restore it later, or export a campaign as standalone HTML.
- **Safe editing:** A saved or unsaved status, a warning before leaving with unsaved changes, and Enter in a field saves a draft.
- **Light and dark themes** with one forest-green palette, a responsive layout from 390 px up, keyboard-accessible controls, and a custom 404 page.

---

## 🧠 Technical Highlights

- **Local accounts with real hashing:** Passwords are hashed with SHA-256 and a random 16-byte salt from the Web Crypto API; only the salt and hash are saved. Sessions expire after 24 hours, and an auth guard checks the session before a workspace page renders. The Security page explains why a real product would verify passwords on a server instead.
- **Linked data that stays linked:** Duplicating a campaign, restoring a backup, or using a template gives every asset a new id, and one helper (`remapAssetLinks`) repoints the newsletter button and the landing page banner to the new copies.
- **Defensive storage:** One module owns `localStorage`. Corrupt or tampered data throws a clear error instead of being overwritten, a full quota says that nothing was saved, and keys follow the `advantage:<name>:v1` convention because my projects share one GitHub Pages origin. Clearing data removes only AdVantage's own keys.
- **User content is never trusted:** The DOM is built with text, not HTML. Every saved URL passes `safeUrl` (no `javascript:` or SVG data URLs), metadata is copied without `__proto__` keys, uploaded images are checked and resized to 1280 px WebP, and the HTML export escapes every value.
- **Accessible by default:** One `<h1>` per page, labelled landmarks, a skip link, native dialogs with focus handling, and `inert` content while the opening loader shows. The public pages score 100 in Lighthouse Accessibility.
- **Self-hosted, small assets:** Fonts come from `vendor/fonts` (74 KB), and the 67 icons in use are one SVG sprite (9 KB gzipped) instead of a whole icon font from a CDN.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    pages["scripts/pages/*<br/>one script per page"] --> state["core/app-state.js<br/>signed-in user, services"]
    pages --> features["features/*<br/>templates, export, backup"]
    pages --> components["components/*<br/>navbar, footer, shell"]
    state --> users["core/user-service.js<br/>accounts, sessions"]
    state --> campaigns["core/campaign-service.js<br/>campaigns, assets"]
    users --> models["core/models.js<br/>pure data rules"]
    campaigns --> models
    models --> storage["core/storage.js<br/>localStorage"]
    features --> state
```

| Layer               | Responsibility                                                              | Touches the DOM |
| ------------------- | --------------------------------------------------------------------------- | :-------------: |
| `core/models.js`    | Users, sessions, campaigns, and assets: hashing, dates, names, link mapping |       No        |
| `core/storage.js`   | The only reader and writer of browser storage                               |       No        |
| `core/*-service.js` | Account and campaign operations, validated and saved in one write           |       No        |
| `features/*`        | Templates, backup and restore, HTML export, workflow progress               |     Partly      |
| `components/*`      | Shared navbar, footer, loader, notifications, and the workspace shell       |       Yes       |
| `pages/*`           | One script per page: rendering, forms, and events                           |       Yes       |

---

## 🧪 Testing

The project has **37 tests** written with Node's built-in test runner, so there is nothing to install:

```bash
npm test
```

| File                      | What it checks                                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `tests/accounts.test.js`  | Salted hashes, field validation, duplicates, login, session expiry and tampering, password reset                                   |
| `tests/storage.test.js`   | Key convention, corrupt data, a full quota, clearing only AdVantage's keys                                                         |
| `tests/campaigns.test.js` | Campaign dates, per-user isolation, asset names and slugs, duplicate, delete, workflow steps                                       |
| `tests/backup.test.js`    | Template campaigns, backup and restore with new ids and intact links, malicious backup files                                       |
| `tests/safety.test.js`    | URL filtering, metadata cleaning, escaping in the HTML export, WCAG contrast math                                                  |
| `tests/site.test.js`      | Missing files, remote requests, icons, page metadata, one `<h1>`, unique ids, ARIA references, editor preview styles, README links |

The tests run the real modules in Node with an in-memory `localStorage` (`tests/helpers/browser.js`). The pages themselves were checked in Chrome at 390 px and 1440 px in both themes, with Lighthouse and `html-validate`.

---

## 🧰 Tech Stack

- **HTML5 & CSS3:** custom properties, BEM, Grid, Flexbox, native `<dialog>`, `inert`
- **Vanilla JavaScript (ES modules):** no framework, no bundler
- **Web APIs:** Web Crypto (SHA-256, random salts, UUIDs), `localStorage`, Canvas for image resizing
- **Node.js 22 `node:test`:** unit and site tests, no dependencies
- **Poppins and Roboto Slab:** self-hosted fonts in `vendor/fonts/`
- **Boxicons 2.1.4:** 67 icons in one SVG sprite (`assets/icons/icons.svg`)
- **GitHub Actions:** tests, HTML validation, Lighthouse CI, and GitHub Pages deployment

---

## 📁 Project Structure

```text
advantage/
├── *.html                # 25 pages: public site, login, workspace, editors, previews, 404
├── manifest.webmanifest  # home screen name, colors, and icons (install as an app)
├── sitemap.xml           # page list for search engines, linked from the root robots.txt
├── package.json          # "npm test" script and Node version; no dependencies
├── components/           # navbar and footer markup, loaded into every page
├── assets/
│   ├── icons/            # favicon, home screen icons, icon sprite
│   ├── images/           # template artwork, team avatars, AI safety diagram, social preview
│   └── logos/
├── styles/               # the same layers as scripts/
│   ├── base/             # design tokens, reset, base elements, layout
│   ├── components/       # navbar, footer, opening loader
│   ├── shared/           # workspace, editor, and editorial layers used by many pages
│   └── pages/            # one stylesheet per page
├── scripts/
│   ├── core/             # config, storage, models, services, auth guard, theme
│   ├── features/         # templates, backup, export, editor tools, workflow progress
│   ├── components/       # navbar, footer, loader, UI helpers, workspace shell
│   ├── pages/            # one script per page
│   └── utils/            # DOM, icons, colors, images and URLs, animations
├── tests/                # node:test suites and the in-memory storage helper
├── vendor/               # self-hosted fonts and license files
├── docs/                 # README screenshots, demo GIF, signatures
└── .github/              # CI workflow, Dependabot, html-validate and Lighthouse settings
```

---

## 🚀 Getting Started

### Run locally

The pages use ES modules and load the shared navbar and footer with `fetch`, which browsers do not allow from `file://`. Start any static server in the project folder:

```bash
npx http-server -c-1
```

Then open the address it prints (usually `http://localhost:8080`).

### Run the tests

Requires Node.js 22 or newer:

```bash
npm test
```

### CI & deployment

Every push and pull request runs [`ci.yml`](.github/workflows/ci.yml): the test suite, `html-validate` on every page, and Lighthouse CI on the home, templates, login, and security pages, which fails the run if Accessibility, Best Practices, or SEO drop below 95. Pushes to `main` that pass are deployed to GitHub Pages, publishing only the files the browser needs (no tests or docs). Dependabot opens one grouped update a month for the workflow's actions.

---

## 📸 Screenshots

<table>
  <tr>
    <td width="64%" valign="top"><img src="./docs/screenshots/desktop.png" alt="AdVantage home page on desktop: the campaign studio hero with a live sample of a template" width="100%" /></td>
    <td width="18%" valign="top"><img src="./docs/screenshots/mobile.png" alt="AdVantage home page on mobile" width="100%" /></td>
    <td width="18%" valign="top"><img src="./docs/screenshots/mobile-campaign.png" alt="Campaign page on mobile with its assets summary" width="100%" /></td>
  </tr>
</table>

<details>
  <summary>More pages (editor, dashboard, campaign, templates, login, 404)</summary>
  <br />
  <img src="./docs/screenshots/page-editor.jpg" alt="Landing page editor with settings tabs and a live preview" width="49%" />
  <img src="./docs/screenshots/page-dashboard.jpg" alt="Dashboard with the campaign to continue, key numbers, and an asset overview" width="49%" />
  <img src="./docs/screenshots/page-campaign.jpg" alt="Campaign page with the four workflow steps" width="49%" />
  <img src="./docs/screenshots/page-templates.jpg" alt="Templates page with the showcase and the three templates" width="49%" />
  <img src="./docs/screenshots/page-login.jpg" alt="Login page with the sample workspace button" width="49%" />
  <img src="./docs/screenshots/page-404.jpg" alt="Page not found" width="49%" />
</details>

<details>
  <summary>Dark theme (desktop, mobile)</summary>
  <br />
  <img src="./docs/screenshots/dark-home.jpg" alt="Home page in the dark theme" width="49%" />
  <img src="./docs/screenshots/dark-campaign.jpg" alt="Campaign page in the dark theme" width="49%" />
  <img src="./docs/screenshots/mobile-newsletter.png" alt="Newsletter preview on a phone in the dark theme" width="24%" />
</details>

---

## 🔭 Possible Improvements

- Add a real backend: server-side accounts with a slow password hash (Argon2 or bcrypt) and a database, so a workspace follows you across devices.
- Store uploaded images in IndexedDB instead of `localStorage`, which allows larger and more images.
- Add browser end-to-end tests (for example Playwright) for the editor and workspace flows in CI.

---

## 🙏 Credits & License

- **Artwork:** The logo is my own design. The three template artworks and the AI safety diagram were generated with AI for this project.
- **Team avatars:** [Notionists](https://www.dicebear.com/styles/notionists/) by Zoish, released under CC0 1.0 and generated with DiceBear. The team they illustrate is fictional.
- **Fonts & icons:** Poppins (OFL 1.1), Roboto Slab (Apache 2.0), and Boxicons (MIT). License files, including the Notionists license, are in `vendor/`.
- **License:** My own code is released under the [MIT License](LICENSE). Third-party assets above keep their own terms.

---

## 👤 About Me

<div align="center">

  <h3>NM Dev · Nitzan Mizrachi</h3>

  <p>
    <a href="https://nm-dev.com">
      <img src="https://img.shields.io/badge/Portfolio-Visit-FF5722?style=for-the-badge&logo=google-chrome&logoColor=white" alt="Visit my portfolio" />
    </a>
    <a href="https://www.linkedin.com/in/nitzan-mizrachi/">
      <img src="https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white" alt="Connect on LinkedIn" />
    </a>
    <a href="mailto:nitzanm23@gmail.com">
      <img src="https://img.shields.io/badge/Email-Contact-D14836?style=for-the-badge&logo=gmail&logoColor=white" alt="Contact by email" />
    </a>
    <a href="https://github.com/nitzanm23">
      <img src="https://img.shields.io/badge/GitHub-Profile-181717?style=for-the-badge&logo=github&logoColor=white" alt="View my GitHub profile" />
    </a>
  </p>

  <table align="center">
    <tr>
      <td align="center">
        <img src="./docs/branding/ascii-signature.png" alt="NM Dev ASCII signature" width="250" />
      </td>
      <td align="center">
        <img src="./docs/branding/handwritten-signature.png" alt="Nitzan Mizrachi handwritten signature" width="250" />
      </td>
    </tr>
  </table>

  <p><a href="#top">⬆ Back to top</a></p>

</div>
