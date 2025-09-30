<?php
declare(strict_types=1);

// ---- CORS（允許 localhost 與 127；帶 Cookie）----
$allowed = ['http://localhost:8888','http://172.17.79.201:8888'];
$origin  = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $allowed, true)) {
  header('Access-Control-Allow-Origin: ' . $origin);
  header('Vary: Origin');
}
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

if (session_status() === PHP_SESSION_NONE) session_start();
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../src/db.php';
require_once __DIR__ . '/../src/helpers.php';

function jexit(int $code, array $payload): void {
  http_response_code($code);
  echo json_encode($payload, JSON_UNESCAPED_UNICODE);
  exit;
}

// 同時支援 JSON 與 x-www-form-urlencoded
function read_body(): array {
  $ct  = $_SERVER['CONTENT_TYPE'] ?? '';
  $raw = file_get_contents('php://input') ?: '';
  if (stripos($ct, 'application/json') !== false) {
    return json_decode($raw, true) ?: [];
  }
  return $_POST ?: [];
}

// 以 email 優先、再 Session、再外部 user_id
function resolve_user_id(PDO $pdo, array $get, array $body = []): int {
  // 1) email（GET 或 POST 都可）
  $email = trim((string)($get['email'] ?? $body['email'] ?? ''));
  if ($email !== '') {
    $q = $pdo->prepare('SELECT user_id FROM users WHERE email=? LIMIT 1');
    $q->execute([$email]);
    $eid = (int)$q->fetchColumn();
    if ($eid > 0) return $eid;
  }
  // 2) Session
  $sid = (int)(current_user_id() ?: 0);
  if ($sid > 0) return $sid;

  // 3) 外部帶的 user_id（最後手段）
  if (isset($get['user_id']))  return (int)$get['user_id'];
  if (isset($body['user_id'])) return (int)$body['user_id'];
  return 0;
}

try {
  $pdo = db();
  if (!$pdo) jexit(500, ['error' => 'DB not ready']);

  $m = $_SERVER['REQUEST_METHOD'];
  $action = (string)($_GET['action'] ?? '');

  // GET: 列出收藏
  if ($m === 'GET' && ($action === '' || $action === 'list')) {
    $uid = resolve_user_id($pdo, $_GET);
    if (!$uid) jexit(401, ['error' => 'unauthorized']);

    $stmt = $pdo->prepare('SELECT restaurant_id FROM user_favorites WHERE user_id=? ORDER BY restaurant_id');
    $stmt->execute([$uid]);
    $ids = array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
    jexit(200, ['ok' => true, 'user_id' => $uid, 'data' => $ids]);
  }

  // POST: 新增/移除/切換
  if ($m === 'POST') {
    $body = read_body();
    $uid  = resolve_user_id($pdo, $_GET, $body);
    if (!$uid) jexit(401, ['error' => 'unauthorized']);

    $rid = (int)($body['restaurant_id'] ?? 0);
    $act = strtolower((string)($body['action'] ?? 'toggle'));
    if ($rid <= 0) jexit(422, ['error' => 'restaurant_id required']);

    // 是否已存在
    $chk = $pdo->prepare('SELECT 1 FROM user_favorites WHERE user_id=? AND restaurant_id=?');
    $chk->execute([$uid, $rid]);
    $exists = (bool)$chk->fetchColumn();

    $pdo->beginTransaction();
    if ($act === 'add' || ($act === 'toggle' && !$exists)) {
      $ins = $pdo->prepare('INSERT IGNORE INTO user_favorites (user_id, restaurant_id, created_at) VALUES (?, ?, NOW())');
      $ins->execute([$uid, $rid]);
      $favorited = true;
    } elseif ($act === 'remove' || ($act === 'toggle' && $exists)) {
      $del = $pdo->prepare('DELETE FROM user_favorites WHERE user_id=? AND restaurant_id=?');
      $del->execute([$uid, $rid]);
      $favorited = false;
    } else {
      $pdo->rollBack();
      jexit(400, ['error' => 'invalid action']);
    }
    $pdo->commit();

    jexit(200, ['ok' => true, 'user_id' => $uid,
      'data' => ['restaurant_id' => $rid, 'favorited' => $favorited],
      'favorited' => $favorited]);
  }

  jexit(405, ['error' => 'method not allowed']);
} catch (Throwable $e) {
  if (!empty($pdo) && $pdo->inTransaction()) $pdo->rollBack();
  jexit(500, ['error' => 'server error', 'detail' => $e->getMessage()]);
}
