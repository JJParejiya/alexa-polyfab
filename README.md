# Alexa Polyfab website

Home page of Alexa Polyfab Pvt. Ltd., a manufacturer and exporter of PP and HDPE woven fabrics and bags in Halvad, Gujarat.

Plain HTML, CSS and JavaScript. Scroll motion uses GSAP and ScrollTrigger, which are included in `assets/js/vendor/`. There is no build step: edit `index.html` and the files in `assets/` directly.

| Path | What it is |
|---|---|
| `index.html` | The page |
| `assets/` | Styles, scripts, fonts, images and the requirement sheet |
| `api/` | The enquiry form (PHP 8, SMTP) |
| `.htaccess` | Security headers, caching and compression for Apache |

## Enquiry form

Copy `api/config.example.php` to `api/config.php` and fill in the SMTP account. `config.php` holds a password and is not tracked by Git.

The form needs PHP hosting. A static preview such as GitHub Pages shows the page, but cannot send enquiries and does not apply `.htaccess`.
