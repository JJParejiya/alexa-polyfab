<?php
declare(strict_types=1);
require __DIR__ . '/lib.php';
start_session();
$_SESSION['token'] = bin2hex(random_bytes(32));
$_SESSION['token_at'] = microtime(true);
reply(200, ['token' => $_SESSION['token']]);
