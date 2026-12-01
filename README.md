# Chung Shu Kai — cybersecurity portfolio

This portfolio uses plain HTML, CSS, and JavaScript. You do **not** need npm or Node.js to open or edit it.

## Test locally

Double-click `index.html` and it will open in your browser. Open the **Explore** dropdown, check its section links, and narrow the browser window to test the layout. Click any project, event, or certificate image to view it on the page; use the close button or Escape to dismiss it.

## Personalize before publishing

1. Edit `index.html` to update project text, links, or footer contact details.
2. To enable resume download, put your PDF at `public/resume.pdf`. In `index.html`, change `data-resume-url=""` on the `#resume` element to `data-resume-url="public/resume.pdf"`.
3. The supplied project screenshots, certificates, and team photo are already saved at these paths:

| Image | Save as |
| --- | --- |
| The Blackout screenshot | `public/assets/the-blackout.png` |
| JOMO screenshot | `public/assets/jomo.png` |
| eJPT certificate | `public/assets/ejpt.png` |
| Google Cybersecurity certificate | `public/assets/google-cybersecurity.jpg` |
| Cyber Conquest certificate | `public/assets/cyber-conquest.jpg` |
| Hack The Box result | `public/assets/htb-cyber-apocalypse.jpg` |
| DSTA BrainHack certificate | `public/assets/dsta-brainhack.jpg` |
| GovTech volunteer certificate | `public/assets/govtech-volunteer.jpg` |
| GovTech hackathon group photo | `public/assets/govtech-team.jpg` |

Add a demo link for either project when ready. The Blackout screenshot shows an early seven-minute prototype; the text describes your current five-minute target.

## GitHub Pages

The included workflow publishes the static files when changes reach `main`. In repository **Settings → Pages**, select **GitHub Actions** as the build and deployment source. The intended public URL is `https://cskaii.github.io/Personal-Portfolio/`. Verify that it opens in a private browser window before putting it on your resume.
