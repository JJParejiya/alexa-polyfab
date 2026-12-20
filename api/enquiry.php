<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    reply(405, ['ok' => false, 'message' => 'Send this form from the website.']);
}
const CALL = 'Please call +91 98257 91745 or email alexapolyfab2021@gmail.com.';

$config = is_file(__DIR__ . '/config.php') ? require __DIR__ . '/config.php' : null;
if (!is_array($config) || empty($config['smtp_enabled'])) {
    reply(503, ['ok' => false, 'message' => 'Online enquiries are not available right now. ' . CALL]);
}

// Session token: single use, and too fast a submission means a script.
start_session();
$known = (string) ($_SESSION['token'] ?? '');
$age = microtime(true) - (float) ($_SESSION['token_at'] ?? 0);
$given = is_string($_POST['token'] ?? null) ? $_POST['token'] : '';
unset($_SESSION['token'], $_SESSION['token_at']);
if ($known === '' || !hash_equals($known, $given) || $age > 7200) {
    reply(403, ['ok' => false, 'message' => 'This form has expired. Press Request a Quote again.']);
}
if (clean($_POST['website'] ?? '', 10) !== '' || $age < 2) {
    reply(422, ['ok' => false, 'message' => 'Your enquiry was not sent. ' . CALL]);
}

$limits = ['name' => 120, 'phone' => 24, 'email' => 160, 'product' => 60, 'source' => 200, 'utm' => 600];
$in = [];
foreach ($limits as $k => $max) {
    $in[$k] = clean($_POST[$k] ?? '', $max);
}
$in['message'] = clean_text($_POST['message'] ?? '', 2000);

$bad = [];
if (mb_strlen($in['name']) < 2) $bad[] = 'name';
if (!filter_var($in['email'], FILTER_VALIDATE_EMAIL)) $bad[] = 'email';
if (strlen((string) preg_replace('/\D/', '', $in['phone'])) < 7) $bad[] = 'phone';
$products = ['Woven fabric rolls', 'Woven sacks & bags', 'BOPP laminated bags', 'AD block bottom valve bags', 'Leno mesh bags', 'FIBC jumbo bags',
    'E-commerce box bags', 'Courier bulk bags', 'Cement & sand bags', 'Gusseted & liner bags', 'Not sure yet'];
if (!in_array($in['product'], $products, true)) $bad[] = 'product';
if ($bad) {
    reply(422, ['ok' => false, 'fields' => $bad, 'message' => 'Check the marked fields and send again.']);
}

// The same enquiry twice: confirm the first one instead of mailing again.
$print = hash('sha256', implode('|', $in));
if (($_SESSION['sent'][0] ?? '') === $print) {
    reply(200, ['ok' => true, 'ref' => $_SESSION['sent'][1]]);
}
if (too_many($_SERVER['REMOTE_ADDR'] ?? '', (int) $config['rate_limit'], (int) $config['rate_window'])) {
    reply(429, ['ok' => false, 'message' => 'Too many enquiries from this connection. Try again in a few minutes. ' . CALL]);
}

if (!empty($config['captcha_enabled'])) {
    $seen = captcha_check($config, clean($_POST['captcha'] ?? '', 4096));
    if ($seen === 'down') {
        reply(503, ['ok' => false, 'message' => 'Your enquiry was not sent because our spam check is not available. ' . CALL]);
    }
    if ($seen === 'refused') {
        reply(403, ['ok' => false, 'message' => 'Our spam check did not accept this enquiry. Try once more. If it happens again: ' . lcfirst(CALL)]);
    }
}

$ref = 'AP-' . gmdate('ymd') . '-' . strtoupper(bin2hex(random_bytes(2)));
$rows = ['Name' => $in['name'], 'Phone' => $in['phone'], 'Email' => $in['email'], 'Product' => $in['product'], 'Message' => $in['message'],
    'Page' => $in['source'], 'Campaign' => $in['utm'], 'Received' => (new DateTime('now', new DateTimeZone('Asia/Kolkata')))->format('d M Y, h:i A') . ' IST'];
$rows = array_filter($rows, fn ($v) => $v !== '');
$e = fn (string $v): string => nl2br(htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'));

$text = "New enquiry $ref\n\n";
$cells = '';
foreach ($rows as $k => $v) {
    $text .= "$k: $v\n";
    $cells .= '<tr><td style="padding:10px 16px 10px 0;border-top:1px solid #cdd6cb;color:#48594f;vertical-align:top;width:160px">' . $e($k) . '</td><td style="padding:10px 0;border-top:1px solid #cdd6cb;color:#0b261a">' . $e($v) . '</td></tr>';
}
// Email clients need inline styles. This is an email body, not a web page.
$html = '<div style="max-width:640px;font:16px/1.5 Arial,sans-serif"><div style="background:#083d27;color:#fff;padding:20px 24px;border-bottom:6px solid #a6ce39"><b style="font-size:20px">New website enquiry</b><br>' . $ref . '</div><div style="padding:14px 24px 24px"><table style="width:100%;border-collapse:collapse">' . $cells . '</table><p style="color:#48594f">Reply to this email to answer ' . $e($in['name']) . ' directly.</p></div></div>';

try {
    smtp_send($config, "Enquiry $ref: {$in['product']}, {$in['name']}", $html, $text, $in['email'], $in['name']);
} catch (Throwable $x) {
    error_log("[alexa-polyfab] enquiry $ref not sent: " . $x->getMessage());
    reply(502, ['ok' => false, 'message' => 'Your enquiry was not sent because our mail server did not respond. ' . CALL]);
}
$_SESSION['sent'] = [$print, $ref];
reply(200, ['ok' => true, 'ref' => $ref]);
