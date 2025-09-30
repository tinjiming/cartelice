<?php
declare(strict_types=1);
/**
 * 讀取環境變數（支援 api/src/.env、api/.env；真實環境變數會覆蓋 .env）
 */
function env(string $key, $default = null) {
  static $ENV = null;
  if ($ENV === null) {
    $ENV = [];

    // 依序嘗試這些路徑，先找到先用
    $candidates = [
      __DIR__ . '/.env',            // api/src/.env
      dirname(__DIR__) . '/.env',   // api/.env
      dirname(__DIR__, 2) . '/.env' // 專案根/.env（可選）
    ];

    foreach ($candidates as $path) {
      if (is_file($path) && is_readable($path)) {
        $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        foreach ($lines as $line) {
          $line = trim($line);
          if ($line === '' || $line[0] === '#') continue;
          if (!str_contains($line, '=')) continue;
          [$k, $v] = array_map('trim', explode('=', $line, 2));
          // 去除包在引號內的值
          if ($v !== '' && ($v[0] === '"' || $v[0] === "'")) {
            $v = trim($v, "\"'");
          }
          $ENV[$k] = $v;
        }
        break;
      }
    }

    // 讓系統環境變數覆蓋 .env
    foreach ($_ENV as $k => $v) { if (is_string($k)) $ENV[$k] = $v; }
    foreach ($_SERVER as $k => $v) { if (is_string($k) && is_string($v)) $ENV[$k] = $v; }
  }
  return array_key_exists($key, $ENV) ? $ENV[$key] : $default;
}

function env_bool(string $key, bool $default = false): bool {
  $v = env($key, $default ? '1' : '0');
  if (is_bool($v)) return $v;
  $v = strtolower((string)$v);
  return in_array($v, ['1','true','yes','on'], true);
}

/**
 * 取得 PDO（單例快取）
 */
function db(): PDO {
  static $pdo = null;
  if ($pdo instanceof PDO) return $pdo;

  $host    = env('DB_HOST', '127.0.0.1');
  $port    = (int) env('DB_PORT', '3306');
  $dbname  = env('DB_NAME', 'cartelice');
  $user    = env('DB_USER', 'root');
  $pass    = env('DB_PASS', '');
  $charset = env('DB_CHARSET', 'utf8mb4');
  $tz      = env('DB_TIMEZONE', '+08:00'); // 你原本在連線後設定 +08:00

  $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $host, $port, $dbname, $charset);

  $options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES   => true,                 // 與你原設定一致
    PDO::ATTR_PERSISTENT         => env_bool('DB_PERSISTENT', false),
  ];

  try {
    $pdo = new PDO($dsn, $user, $pass, $options);
    if ($tz !== '') {
      $stmt = $pdo->prepare('SET time_zone = :tz');
      $stmt->execute([':tz' => $tz]);
    }
    return $pdo;
  } catch (PDOException $e) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode([
      'error'  => 'DB connection failed',
      'detail' => $e->getMessage(),
      // 不輸出密碼，僅提示目標
      'dsn'    => sprintf('%s@%s:%d/%s', $user, $host, $port, $dbname),
    ]);
    exit;
  }
}
