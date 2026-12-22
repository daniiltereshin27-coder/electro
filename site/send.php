<?php
/* Приём заявки: письмо на почту + (по желанию) Telegram.
   Адрес и токен лежат в send.config.php (образец — send.config.sample.php). */
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

const MAX_FILE = 20 * 1024 * 1024;
/* расширение => [MIME для письма, первые байты файла] */
const TYPES = [
    'pdf'  => ['application/pdf', "%PDF"],
    'jpg'  => ['image/jpeg', "\xFF\xD8\xFF"],
    'jpeg' => ['image/jpeg', "\xFF\xD8\xFF"],
    'png'  => ['image/png', "\x89PNG"],
    'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', "PK\x03\x04"],
    'dwg'  => ['application/octet-stream', "AC"],
];

function answer(int $code, array $data): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
function fail(int $code, string $text): void
{
    answer($code, ['ok' => false, 'error' => $text]);
}
/* Одна строка без переносов: защита от подстановки почтовых заголовков */
function line(string $key, int $max = 200): string
{
    $v = $_POST[$key] ?? '';
    $v = is_string($v) ? $v : '';
    return mb_substr(trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $v)), 0, $max);
}
function head(string $s): string
{
    return '=?UTF-8?B?' . base64_encode($s) . '?=';
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    fail(405, 'Отправьте форму на сайте.');
}
/* Тело больше post_max_size: PHP отдаёт пустой $_POST */
if (!$_POST && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
    fail(413, 'Файл слишком большой. Можно до 20 МБ.');
}
$cfgFile = __DIR__ . '/send.config.php';
$cfg = is_file($cfgFile) ? require $cfgFile : [];
if (empty($cfg['to']) && (empty($cfg['tg_token']) || empty($cfg['tg_chat']))) {
    error_log('send.php: не заполнен send.config.php');
    fail(500, 'Приём заявок ещё не настроен. Попробуйте позже.');
}
/* Ловушка для ботов: люди это поле не видят */
if (line('website') !== '') {
    answer(200, ['ok' => true]);
}
/* Не больше 5 заявок за 10 минут с одного адреса */
$lock = sys_get_temp_dir() . '/atom_' . hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . __DIR__);
$times = is_file($lock) ? array_filter(explode(',', (string) file_get_contents($lock)), fn($t) => (int) $t > time() - 600) : [];
if (count($times) >= 5) {
    fail(429, 'Слишком много заявок подряд. Попробуйте через 10 минут.');
}

$name = line('name', 100);
$company = line('company', 150);
$phone = line('phone', 30);
$email = line('email', 150);
$comment = is_string($_POST['comment'] ?? null) ? mb_substr(trim($_POST['comment']), 0, 3000) : '';
/* Во всплывающих формах контакт один: телефон или e-mail */
if ($phone === '' && $email === '') {
    fail(422, 'Укажите телефон или e-mail.');
}
if ($phone !== '' && !preg_match('/^7\d{10}$/', (string) preg_replace('/\D/', '', $phone))) {
    fail(422, 'Проверьте номер телефона.');
}
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    fail(422, 'Проверьте адрес e-mail.');
}
if (line('agree') !== '1') {
    fail(422, 'Нужно согласие на обработку персональных данных.');
}

$file = null;
$up = $_FILES['file'] ?? null;
if (is_array($up) && !is_array($up['error']) && $up['error'] !== UPLOAD_ERR_NO_FILE) {
    if (in_array($up['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) || $up['size'] > MAX_FILE) {
        fail(413, 'Файл слишком большой. Можно до 20 МБ.');
    }
    if ($up['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($up['tmp_name'])) {
        fail(400, 'Файл не загрузился. Попробуйте ещё раз.');
    }
    $ext = strtolower(pathinfo($up['name'], PATHINFO_EXTENSION));
    $sign = (string) file_get_contents($up['tmp_name'], false, null, 0, 8);
    if (!isset(TYPES[$ext]) || strncmp($sign, TYPES[$ext][1], strlen(TYPES[$ext][1])) !== 0) {
        fail(415, 'Такой файл не принимаем. Подойдут PDF, JPG, PNG, XLSX, DWG.');
    }
    $safe = trim((string) preg_replace('/[^\p{L}\p{N}._ -]+/u', '_', pathinfo($up['name'], PATHINFO_FILENAME)));
    $file = ['path' => $up['tmp_name'], 'name' => mb_substr($safe !== '' ? $safe : 'file', 0, 80) . '.' . $ext, 'mime' => TYPES[$ext][0]];
}

$topic = line('topic', 150);
$rows = [
    'Тема' => $topic,
    'Имя' => $name, 'Компания' => $company, 'Телефон' => $phone, 'E-mail' => $email,
    'Модель' => line('model', 50), 'Сфера объекта' => line('sphere', 100), 'Комментарий' => $comment,
    'Файл' => $file['name'] ?? '', 'Страница' => line('page', 300),
];
foreach ($_POST as $k => $_) {
    if (is_string($k) && preg_match('/^(utm_[a-z_]{1,20}|yclid|gclid)$/', $k)) {
        $rows[$k] = line($k);
    }
}
$text = '';
foreach (array_filter($rows, fn($v) => $v !== '') as $k => $v) {
    $text .= "$k: $v\n";
}

$sent = false;
/* Почта */
if (!empty($cfg['to'])) {
    $from = !empty($cfg['from']) ? $cfg['from'] : 'noreply@' . preg_replace('/[^a-z0-9.-]/i', '', (string) ($_SERVER['SERVER_NAME'] ?? 'localhost'));
    $b = 'b' . bin2hex(random_bytes(12));
    $headers = "From: " . head('Сайт Sinergy Electric') . " <$from>\r\n" . ($email !== '' ? "Reply-To: $email\r\n" : '') . "MIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=\"$b\"";
    $body = "--$b\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text));
    if ($file) {
        $body .= "--$b\r\nContent-Type: {$file['mime']}\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\"" . head($file['name']) . "\"\r\n\r\n"
            . chunk_split(base64_encode((string) file_get_contents($file['path'])));
    }
    $sent = mail($cfg['to'], head(($topic !== '' ? $topic : 'Заявка с сайта') . ' — ' . ($company ?: ($phone ?: $email))), $body . "--$b--", $headers);
    if (!$sent) {
        error_log('send.php: mail() вернула false');
    }
}
/* Telegram: токен остаётся на сервере */
if (!empty($cfg['tg_token']) && !empty($cfg['tg_chat']) && function_exists('curl_init')) {
    $tg = function (string $method, array $fields) use ($cfg): bool {
        $c = curl_init("https://api.telegram.org/bot{$cfg['tg_token']}/$method");
        curl_setopt_array($c, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $fields, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20]);
        $r = json_decode((string) curl_exec($c), true);
        return !empty($r['ok']);
    };
    $ok = $tg('sendMessage', ['chat_id' => $cfg['tg_chat'], 'text' => mb_substr("Заявка с сайта\n\n" . $text, 0, 4000)]);
    if ($ok && $file) {
        $tg('sendDocument', ['chat_id' => $cfg['tg_chat'], 'document' => new CURLFile($file['path'], $file['mime'], $file['name'])]);
    }
    if (!$ok) {
        error_log('send.php: Telegram не принял сообщение');
    }
    $sent = $sent || $ok;
}
if (!$sent) {
    fail(502, 'Заявка не отправилась. Попробуйте ещё раз через пару минут.');
}
file_put_contents($lock, implode(',', [...$times, time()]), LOCK_EX);
answer(200, ['ok' => true]);
