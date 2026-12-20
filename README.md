# Alexa Polyfab website

Website of Alexa Polyfab Pvt. Ltd., a manufacturer and exporter of PP and HDPE woven fabrics and bags in Halvad, Gujarat.

Plain HTML, CSS and JavaScript. Scroll motion uses GSAP and ScrollTrigger, which are included in `assets/js/vendor/`. The server needs Apache and PHP 8.1 or newer, for the enquiry form only.

| Path | What it is |
|---|---|
| `*.html` | All pages, in one folder |
| `assets/` | Styles, scripts, fonts, images and the requirement sheet |
| `api/` | The enquiry form: session token, rate limit, optional reCAPTCHA, SMTP |
| `.htaccess` | Security headers, caching, compression, the page for missing addresses |
| `robots.txt`, `sitemap.xml`, `llms.txt` | For search engines and AI search |

## Enquiry form

Copy `api/config.example.php` to `api/config.php` and fill in the SMTP account. `config.php` holds a password and is not tracked by Git. `.htaccess` blocks it from the web.

## Statistics and cookies

`assets/js/analytics.js` holds empty IDs for Google Tag Manager, GA4, Google Ads, Clarity and Meta Pixel. While they are empty, no cookie question appears and nothing is sent. With an ID, the tools are loaded only after the visitor agrees, and the Content-Security-Policy in `.htaccess` has to allow them.

## Preview

GitHub Pages shows the design. The form and `.htaccess` work only on PHP hosting.
