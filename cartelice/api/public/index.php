<?php
// 顯示錯誤（開發用）
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

// CORS（開發期）
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
  http_response_code(204);
  exit;
}
require __DIR__ . '/../src/db.php';
require __DIR__ . '/../src/helpers.php';


$method = $_SERVER['REQUEST_METHOD'];
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$segments = array_values(array_filter(explode('/', $path)));

// 若路徑含有 api/，取其後段（相容不同放置路徑）
$apiIndex = array_search('api', $segments);
if ($apiIndex !== false)
  $segments = array_slice($segments, $apiIndex + 1);

// DEBUG: 顯示目前 .env 被讀到的值（測完請刪）
if ($method === 'GET' && ($segments[0] ?? '') === '_env') {
  ok([
    'DB_HOST' => env('DB_HOST', null),
    'DB_PORT' => env('DB_PORT', null),
    'DB_NAME' => env('DB_NAME', null),
    'DB_USER' => env('DB_USER', null),
    'DB_PASS_len' => strlen((string) env('DB_PASS', '')), // 只顯示長度避免洩密
  ]);
}

// 健康檢查（GET /）
if ($method === 'GET' && empty($segments)) {
  ok([
    'message' => 'Cartelice API is running',
    'endpoints' => [
      'GET  /restaurants?limit=&star=&is_bib=&q=',
      'POST /visits   { "restaurant_id": 101 }',
      'POST /tickets  { "restaurant_id": 101, "price": 1200 }',
    ]
  ]);
}

// 路由：GET /restaurants
if ($method === 'GET' && ($segments[0] ?? '') === 'restaurants') {
  $pdo = db();

  $star = isset($_GET['star']) && $_GET['star'] !== '' ? (int) $_GET['star'] : null;
  $is_bib = isset($_GET['is_bib']) && $_GET['is_bib'] !== '' ? (int) $_GET['is_bib'] : null;
  $cuisine = isset($_GET['cuisine']) && $_GET['cuisine'] !== '' ? trim($_GET['cuisine']) : null;
  $q = isset($_GET['q']) && $_GET['q'] !== '' ? trim($_GET['q']) : null;
  $limit = max(1, min((int) ($_GET['limit'] ?? 20), 100));
  $offset = max(0, (int) ($_GET['offset'] ?? 0));

  $sql = "SELECT r.restaurant_id, r.name, r.star, r.is_bib, r.cuisine_type,
               r.address, r.latitude, r.longitude,
               COALESCE(v.view_count,0) AS view_count
        FROM restaurants r
        LEFT JOIN restaurant_views v ON v.restaurant_id=r.restaurant_id
        WHERE 1=1";
  $bind = [];

  if ($star !== null) {
    $sql .= " AND r.star=:star";
    $bind[':star'] = $star;
  }
  if ($is_bib !== null) {
    $sql .= " AND r.is_bib=:is_bib";
    $bind[':is_bib'] = $is_bib;
  }
  if ($cuisine !== null) {
    $sql .= " AND r.cuisine_type LIKE :c";
    $bind[':c'] = "%{$cuisine}%";
  }
  if ($q !== null) {
    $sql .= " AND (r.name LIKE :q OR r.address LIKE :q)";
    $bind[':q'] = "%{$q}%";
  }


  $sql .= " ORDER BY view_count DESC, r.updated_at DESC
          LIMIT {$limit} OFFSET {$offset}";

  $stmt = $pdo->prepare($sql);
  foreach ($bind as $k => $v)
    $stmt->bindValue($k, $v);
  $stmt->execute();
  $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

  ok($rows, ['limit' => $limit, 'offset' => $offset]);
}

// 路由：POST /visits  → CALL p_record_visit(:uid, :rid)
if ($method === 'POST' && ($segments[0] ?? '') === 'visits') {
  $pdo = db();
  $body = read_json_body();
  $rid = (int) ($body['restaurant_id'] ?? 0);
  if ($rid <= 0)
    fail('restaurant_id 必填且為正整數');

  $uid = current_user_id();

  $pdo->beginTransaction();
  $beforeId = (int) $pdo->query("SELECT COALESCE(MAX(user_mission_id),0) FROM user_missions WHERE user_id={$uid}")->fetchColumn();

  $call = $pdo->prepare("CALL p_record_visit(:uid,:rid)");
  $call->execute([':uid' => $uid, ':rid' => $rid]);
  do {
  } while ($call->nextRowset());
  $call->closeCursor();

  $user = $pdo->query("SELECT user_id, points, vip_level FROM users WHERE user_id={$uid}")->fetch();
  $stmt = $pdo->prepare("SELECT user_mission_id, mission_id, status, completed_at 
                         FROM user_missions 
                         WHERE user_id=:uid AND user_mission_id>:bid ORDER BY user_mission_id DESC");
  $stmt->execute([':uid' => $uid, ':bid' => $beforeId]);
  $missions = $stmt->fetchAll();

  $pdo->commit();
  ok(['user' => $user, 'new_missions' => $missions]);
}

// 路由：POST /tickets → INSERT（觸發器自算折扣）
if ($method === 'POST' && ($segments[0] ?? '') === 'tickets') {
  $pdo = db();
  $body = read_json_body();
  $rid = (int) ($body['restaurant_id'] ?? 0);
  $price = (float) ($body['price'] ?? 0);
  if ($rid <= 0)
    fail('restaurant_id 必填且為正整數');
  if ($price <= 0)
    fail('price 必須大於 0');

  $uid = current_user_id();
  $stmt = $pdo->prepare("INSERT INTO tickets(user_id, restaurant_id, price) VALUES (:uid,:rid,:price)");
  $stmt->execute([':uid' => $uid, ':rid' => $rid, ':price' => $price]);

  $id = (int) $pdo->lastInsertId();
  $q = $pdo->prepare("SELECT ticket_id, user_id, restaurant_id, price, discount_rate, discount_applied, created_at
                    FROM tickets WHERE ticket_id=:id");
  $q->execute([':id' => $id]);
  ok($q->fetch());
}

// 沒命中任何路由
fail('Not Found', 404);
