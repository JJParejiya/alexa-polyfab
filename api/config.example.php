<?php
// Copy this file to config.php and fill in the real values.
// config.php holds a password: never commit or share it. .htaccess blocks it from the web.
return [
    'smtp_enabled'  => true,
    'smtp_host'     => 'smtp.example.com',
    'smtp_port'     => 587,
    'smtp_user'     => 'website@example.com',
    'smtp_pass'     => '',
    'smtp_secure'   => 'starttls',   // 'starttls' (587), 'ssl' (465). 'none' only works for localhost.
    'smtp_timeout'  => 15,           // seconds

    'from_email'    => 'website@example.com', // must be allowed by the SMTP account
    'from_name'     => 'Alexa Polyfab Website',
    'to'            => ['sales@example.com'],
    'cc'            => [],
    'bcc'           => [],

    'rate_limit'    => 5,            // enquiries per visitor ...
    'rate_window'   => 600,          // ... in this many seconds

    // Google reCAPTCHA. Off: the website sends nothing to Google. On: also change the
    // Content-Security-Policy line in .htaccess, or browsers will block it.
    'captcha_enabled'  => false,
    'captcha_version'  => 'v3',      // 'v3' (invisible, gives a score) or 'v2' (checkbox)
    'captcha_site_key'   => '',
    'captcha_secret_key' => '',      // never put this key into HTML or JavaScript
    'captcha_score'    => 0.5,       // v3 only: 0 is surely a robot, 1 is surely a person
    'captcha_hosts'    => ['www.alexapolyfab.in', 'alexapolyfab.in', 'www.alexapolyfab.com', 'alexapolyfab.com'],
];
