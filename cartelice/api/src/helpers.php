<?php
// cartelice/api/src/helpers.php
declare(strict_types=1);
/** 統一成功回傳（可附帶 meta） */
function ok($data = [], array $meta = [], int $status = 200): void {
  http_response_code($status);
  header('Content-Type: application/json; charset=utf-8');
  $out = ['ok' => true, 'data' => $data];
  if ($meta) $out['meta'] = $meta;
  echo json_encode($out, JSON_UNESCAPED_UNICODE);
  exit;
}

/** 統一錯誤回傳 */
function fail(string $message, int $status = 400, array $extra = []): void {
  http_response_code($status);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode(['ok' => false, 'error' => $message] + $extra, JSON_UNESCAPED_UNICODE);
  exit;
}

/** 讀取 JSON 請求本文 */
function read_json_body(): array {
  $raw = file_get_contents('php://input');
  if ($raw === '' || $raw === false) return [];
  $data = json_decode($raw, true);
  if (json_last_error() !== JSON_ERROR_NONE) {
    fail('Invalid JSON: ' . json_last_error_msg(), 400);
  }
  return is_array($data) ? $data : [];
}

/** 假的登入（本地開發用）：之後換成真 JWT/Session  */
function current_user_id(): int {
  // 先讀 Header（若未來你用 Bearer Token 可在這裡解析）
  $hdr = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
  if (preg_match('/^User\s+(\d+)$/i', $hdr, $m)) {
    return max(1, (int)$m[1]);
  }
  // 退而求其次：讀 query string ?uid= 或開發預設 1
  if (isset($_GET['uid'])) return max(1, (int)$_GET['uid']);
  return 1; // 開發預設
}
