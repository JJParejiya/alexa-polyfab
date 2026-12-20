<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';
start_session();
$_SESSION['token'] = bin2hex(random_bytes(32));
$_SESSION['token_at'] = microtime(true);
$out = ['token' => $_SESSION['token']];

// Only the public key leaves the server, and only when reCAPTCHA is switched on.
$c = is_file(__DIR__ . '/config.php') ? require __DIR__ . '/config.php' : null;
if (is_array($c) && !empty($c['captcha_enabled'])) {
    $out['captcha'] = ['key' => (string) ($c['captcha_site_key'] ?? ''), 'version' => ($c['captcha_version'] ?? 'v3') === 'v2' ? 'v2' : 'v3'];
}
reply(200, $out);
