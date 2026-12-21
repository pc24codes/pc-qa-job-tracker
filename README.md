# QA Job Tracker

A static, browser-local application tracker for QA job searches. Built with HTML, CSS and vanilla JavaScript. No backend, API keys, dependencies or paid hosting needed.

## GitHub Pages

1. Create a **new public** GitHub repository named `pc-qa-job-tracker`.
2. Upload the contents of this folder (including `index.html`, `styles.css`, and `app.js`) to the repository root, or commit and push from VS Code.
3. In the repository, go to **Settings → Pages → Build and deployment**. Choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
4. Open the URL that GitHub Pages publishes, usually `https://<username>.github.io/pc-qa-job-tracker/`.

## Daily workflow

1. Run the PC QA Job Scout skill in ChatGPT. Ask it: "Return the shortlist as a JSON file matching the QA Job Tracker schema below."
2. Import the JSON with **Import JSON**. Entries start as New, and existing records with the same listing URL or ID are kept. If a listing lacks a URL, duplicates are also checked against company, role and location.
3. Open a listing, apply yourself, then edit its status to Applied. Track interview, offer, rejection, and follow-up dates.
4. Use Export backup regularly. Import a backup into an empty tracker to restore records. Import merges only new records, preserving existing records and their statuses. It does not overwrite existing records.

## Import format

Accepts a JSON array or an object with a `jobs` array. Company and title are required. Dates are YYYY-MM-DD. Use actual application dates and verified posting dates only; leave unknown fields blank. Fit is an integer from 1 to 5. Supported statuses: New, Shortlisted, Applied, Interview, Offer, Rejected, Withdrawn.

```json
{
  "jobs": [
    {
      "company": "Example employer",
      "title": "QA Automation Engineer",
      "location": "Hyderabad",
      "workMode": "Hybrid",
      "status": "New",
      "fit": 4,
      "postedDate": "",
      "url": "https://example.com/careers/example",
      "matchedSkills": "Playwright, JavaScript, Postman",
      "gaps": "TypeScript preferred; payroll unverified",
      "notes": "",
      "compensation": "",
      "appliedDate": "",
      "followUpDate": ""
    }
  ]
}
```

The example above is fictitious, not an actual job.

## Privacy and limitations

GitHub Pages site code is public. The actual tracker data lives only in your browser's localStorage; it is not automatically committed, uploaded, or transmitted. Do not upload exported backups or personal data into the public repository. Local data is browser/profile/origin specific, is not encrypted, and may be cleared by browser resets or site-data deletion. Export a backup before switching devices or changing site origins. Anyone using the same browser profile can access the tracker. The dashboard does not scrape websites, notify automatically, send applications or sync between devices. Follow-ups are shown when you open the tracker.

## Run locally

Open a terminal in this extracted folder and run `python -m http.server 8000`, then visit `http://localhost:8000`. Browser storage is separate for localhost and GitHub Pages; export and import if moving between them.
