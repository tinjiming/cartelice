<?php
declare(strict_types=1);

// -------- JSON + CORS --------
header('Content-Type: application/json; charset=utf-8');
$allowed = ['http://localhost:8888', 'http://172.17.79.201:8888'];
$origin  = $_SERVER['HTTP_ORIGIN'] ?? '';
if (in_array($origin, $allowed, true)) {
  header('Access-Control-Allow-Origin: ' . $origin);
  header('Vary: Origin');
}
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

// -------- session / deps --------
if (session_status() === PHP_SESSION_NONE) session_start();
require_once __DIR__ . '/../src/db.php';

function jexit(int $code, array $payload) {
  http_response_code($code);
  echo json_encode($payload, JSON_UNESCAPED_UNICODE);
  exit;
}

$pdo = db();
if (!$pdo) jexit(500, ['error' => 'DB not ready']);

// 偵測 restaurant_views 的計數欄位名稱（view_count / views）
function detect_count_col(PDO $pdo): string {
  $sql = "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
          WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME='restaurant_views' AND COLUMN_NAME IN ('view_count','views') LIMIT 1";
  $col = $pdo->query($sql)->fetchColumn();
  return $col ?: 'view_count'; // 預設回退
}

$method = $_SERVER['REQUEST_METHOD'];

// GET ?ids=1,2,3：回傳每個 id 的目前瀏覽數（可選）
if ($method === 'GET') {
  $cntCol = detect_count_col($pdo);
  $ids = array_filter(array_map('intval', explode(',', $_GET['ids'] ?? '')));
  if (!$ids) jexit(200, ['ok' => true, 'data' => []]);
  $in = implode(',', array_fill(0, count($ids), '?'));
  $st = $pdo->prepare("SELECT restaurant_id, $cntCol AS views FROM restaurant_views WHERE restaurant_id IN ($in)");
  $st->execute($ids);
  jexit(200, ['ok' => true, 'data' => $st->fetchAll(PDO::FETCH_KEY_PAIR)]);
}

// POST { restaurant_id }：累加（10 分鐘節流）
if ($method === 'POST') {
  $body = json_decode(file_get_contents('php://input'), true) ?: [];
  $rid  = (int)($body['restaurant_id'] ?? 0);
  if ($rid <= 0) jexit(422, ['error' => 'restaurant_id required']);

  $_SESSION['view_hit'] ??= [];
  $last = (int)($_SESSION['view_hit'][$rid] ?? 0);
  $now  = time();
  $throttled = ($now - $last) < 600; // 10 分鐘

  $cntCol = detect_count_col($pdo);

  if (!$throttled) {
    // 先嘗試 UPDATE（無論是否有 UNIQUE 都可用）
    $upd = $pdo->prepare("UPDATE restaurant_views SET $cntCol = $cntCol + 1 WHERE restaurant_id = ?");
    $upd->execute([$rid]);

    if ($upd->rowCount() === 0) {
      // 沒這筆就 INSERT 1
      $ins = $pdo->prepare("INSERT INTO restaurant_views (restaurant_id, $cntCol) VALUES (?, 1)");
      $ins->execute([$rid]);
    }
    $_SESSION['view_hit'][$rid] = $now;
  }

  // 回傳目前數字
  $q = $pdo->prepare("SELECT $cntCol FROM restaurant_views WHERE restaurant_id=?");
  $q->execute([$rid]);
  $views = (int)$q->fetchColumn();

  jexit(200, ['ok' => true, 'restaurant_id' => $rid, 'views' => $views, 'throttled' => $throttled]);
}

jexit(405, ['error' => 'method not allowed']);
