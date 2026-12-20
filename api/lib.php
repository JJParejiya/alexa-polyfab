<?php
declare(strict_types=1);

/** Sends a JSON reply and stops. */
function reply(int $code, array $data): never
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function start_session(): void
{
    ini_set('session.use_strict_mode', '1');
    session_name('ap_form');
    session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off', 'path' => '/']);
    session_start();
}

/** One line of text: no control characters, so it is safe in an email header. */
function clean(mixed $v, int $max): string
{
    $v = is_string($v) ? $v : '';
    $v = mb_scrub($v, 'UTF-8');
    $v = preg_replace('/[\p{Cc}\p{Zl}\p{Zp}]+/u', ' ', $v) ?? '';
    return mb_substr(trim($v), 0, $max);
}

function clean_text(mixed $v, int $max): string
{
    $v = is_string($v) ? mb_scrub($v, 'UTF-8') : '';
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    $v = preg_replace('/[^\P{Cc}\n\t]+/u', '', $v) ?? '';
    return mb_substr(trim($v), 0, $max);
}

/** Counts this visitor's enquiries. The IP address is stored only as a hash. */
function too_many(string $ip, int $limit, int $window): bool
{
    $file = sys_get_temp_dir() . '/ap_rate_' . hash('sha256', __DIR__ . $ip);
    $h = fopen($file, 'c+');
    if (!$h) {
        return false;
    }
    flock($h, LOCK_EX);
    $now = time();
    $hits = array_filter(array_map('intval', explode(',', (string) stream_get_contents($h))), fn ($t) => $t > $now - $window);
    $blocked = count($hits) >= $limit;
    if (!$blocked) {
        $hits[] = $now;
    }
    ftruncate($h, 0);
    rewind($h);
    fwrite($h, implode(',', $hits));
    fclose($h);
    return $blocked;
}

/**
 * Asks Google whether the reCAPTCHA answer is real.
 * 'ok': a person. 'refused': no answer, a wrong one or a low score.
 * 'down': no check was possible. The enquiry must not be accepted in that case either.
 */
function captcha_check(array $c, string $answer): string
{
    if (empty($c['captcha_site_key']) || empty($c['captcha_secret_key']) || empty($c['captcha_hosts'])) {
        error_log('[alexa-polyfab] reCAPTCHA is on, but a key or the list of hosts is missing in config.php');
        return 'down';
    }
    if ($answer === '') {
        return 'refused';
    }
    $url = $c['captcha_verify_url'] ?? 'https://www.google.com/recaptcha/api/siteverify';
    $body = http_build_query(['secret' => $c['captcha_secret_key'], 'response' => $answer]);
    if (function_exists('curl_init')) {
        $h = curl_init($url);
        curl_setopt_array($h, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 8]);
        $raw = curl_exec($h);
        $why = curl_error($h);
    } else {
        $raw = @file_get_contents($url, false, stream_context_create(['http' => ['method' => 'POST', 'header' => 'Content-Type: application/x-www-form-urlencoded', 'content' => $body, 'timeout' => 8]]));
        $why = 'no connection';
    }
    $out = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($out) || !isset($out['success'])) {
        error_log("[alexa-polyfab] reCAPTCHA gave no answer: $why");
        return 'down';
    }
    $codes = (array) ($out['error-codes'] ?? []);
    if (array_intersect($codes, ['missing-input-secret', 'invalid-input-secret', 'bad-request'])) {
        error_log('[alexa-polyfab] reCAPTCHA refused the keys: ' . implode(', ', array_map('strval', $codes)));
        return 'down';
    }
    if ($out['success'] !== true || !in_array($out['hostname'] ?? '', $c['captcha_hosts'], true)) {
        return 'refused';
    }
    if (($c['captcha_version'] ?? 'v3') === 'v3') {
        $good = ($out['action'] ?? '') === 'enquiry' && is_numeric($out['score'] ?? null) && (float) $out['score'] >= (float) ($c['captcha_score'] ?? 0.5);
        return $good ? 'ok' : 'refused';
    }
    return 'ok';
}

/** Minimal SMTP client. Throws RuntimeException unless the server accepts the message. */
function smtp_send(array $c, string $subject, string $html, string $text, string $replyTo, string $replyName): void
{
    $local = in_array($c['smtp_host'], ['127.0.0.1', 'localhost', '::1'], true);
    if (!in_array($c['smtp_secure'], ['starttls', 'ssl'], true) && !$local) {
        throw new RuntimeException('Unencrypted SMTP is only allowed for localhost');
    }
    $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $c['smtp_host'], 'SNI_enabled' => true]]);
    $scheme = $c['smtp_secure'] === 'ssl' ? 'ssl' : 'tcp';
    $s = @stream_socket_client("$scheme://{$c['smtp_host']}:{$c['smtp_port']}", $no, $err, (float) $c['smtp_timeout'], STREAM_CLIENT_CONNECT, $ctx);
    if (!$s) {
        throw new RuntimeException("SMTP connect failed: $err");
    }
    stream_set_timeout($s, (int) $c['smtp_timeout']);

    $read = function (array $want, string $step) use ($s): string {
        $all = '';
        do {
            $line = fgets($s, 2048);
            if ($line === false) {
                throw new RuntimeException("SMTP no reply at $step");
            }
            $all .= $line;
        } while (isset($line[3]) && $line[3] === '-');
        if (!in_array((int) substr($line, 0, 3), $want, true)) {
            throw new RuntimeException("SMTP $step refused: " . substr(trim($line), 0, 120));
        }
        return $all;
    };
    $say = function (string $cmd, array $want, string $step) use ($s, $read): string {
        fwrite($s, $cmd . "\r\n");
        return $read($want, $step);
    };

    try {
        $domain = substr((string) strrchr($c['from_email'], '@'), 1) ?: 'localhost';
        $read([220], 'greeting');
        $say("EHLO $domain", [250], 'EHLO');
        if ($c['smtp_secure'] === 'starttls') {
            $say('STARTTLS', [220], 'STARTTLS');
            if (!stream_socket_enable_crypto($s, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) {
                throw new RuntimeException('SMTP TLS handshake failed');
            }
            $say("EHLO $domain", [250], 'EHLO');
        }
        if ($c['smtp_user'] !== '') {
            $say('AUTH LOGIN', [334], 'AUTH');
            $say(base64_encode($c['smtp_user']), [334], 'username');
            $say(base64_encode($c['smtp_pass']), [235], 'password');
        }
        $say("MAIL FROM:<{$c['from_email']}>", [250], 'MAIL FROM');
        foreach (array_merge($c['to'], $c['cc'], $c['bcc']) as $rcpt) {
            $say("RCPT TO:<$rcpt>", [250, 251], 'RCPT TO');
        }
        $word = fn (string $v): string => '=?UTF-8?B?' . base64_encode($v) . '?=';
        $b = 'ap' . bin2hex(random_bytes(12));
        $part = fn (string $type, string $body): string => "--$b\r\nContent-Type: $type; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($body));
        $head = [
            'Date: ' . date(DATE_RFC2822),
            'From: ' . $word($c['from_name']) . " <{$c['from_email']}>",
            'To: ' . implode(', ', $c['to']),
            'Reply-To: ' . $word($replyName) . " <$replyTo>",
            'Subject: ' . $word(mb_substr($subject, 0, 40)) . (mb_strlen($subject) > 40 ? "\r\n " . $word(mb_substr($subject, 40, 40)) : ''),
            "Message-ID: <$b@$domain>",
            'MIME-Version: 1.0',
            "Content-Type: multipart/alternative; boundary=\"$b\"",
        ];
        if ($c['cc']) {
            $head[] = 'Cc: ' . implode(', ', $c['cc']);
        }
        $say('DATA', [354], 'DATA');
        // Bodies are base64, so no line can start with a dot.
        fwrite($s, implode("\r\n", $head) . "\r\n\r\n" . $part('text/plain', $text) . $part('text/html', $html) . "--$b--\r\n");
        $say('.', [250], 'message');
        @fwrite($s, "QUIT\r\n");
    } finally {
        fclose($s);
    }
}
