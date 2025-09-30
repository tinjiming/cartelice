<?php
declare(strict_types=1);

/* ----- CORS / Headers ----- */
header('Content-Type: application/json; charset=utf-8');
$origin  = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowed = ['http://localhost:8888','http://127.0.0.1:8888','http://localhost:3000','http://127.0.0.1:3000'];
if ($origin && in_array($origin, $allowed, true)) {
  header("Access-Control-Allow-Origin: $origin");
  header('Access-Control-Allow-Credentials: true');
} else {
  header('Access-Control-Allow-Origin: *');
}
header('Vary: Origin');
header('Access-Control-Allow-Headers: Content-Type, X-Requested-With');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

/* 🔐 Admin 限制：僅允許 role=admin */
session_start();
$role = $_SESSION['role'] ?? '';
if ($role !== 'admin') {
  http_response_code(403);
  echo json_encode(['status'=>'error','message'=>'Forbidden: admin only'], JSON_UNESCAPED_UNICODE);
  exit;
}

/* ----- DB ----- */
$DB_HOST = '172.17.79.201';
$DB_NAME = 'cartelice';
$DB_USER = 'root';
$DB_PASS = '';

try {
  $pdo = new PDO(
    "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
    $DB_USER,
    $DB_PASS,
    [ PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC ]
  );
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['status'=>'error','message'=>'DB connect fail','detail'=>$e->getMessage()], JSON_UNESCAPED_UNICODE);
  exit;
}

/* ----- Helpers ----- */
function ok($data=[], int $code=200){ http_response_code($code); echo json_encode(['status'=>'ok'] + $data, JSON_UNESCAPED_UNICODE); exit; }
function err(string $m, int $code=400, array $ex=[]){ http_response_code($code); echo json_encode(['status'=>'error','message'=>$m]+$ex, JSON_UNESCAPED_UNICODE); exit; }
function star_to_num(string $label): int {
  $label = trim($label);
  return $label === '三星' ? 3 : ($label === '二星' ? 2 : ($label === '一星' ? 1 : 0));
}
function has_col(PDO $pdo, string $table, string $col): bool {
  $stmt = $pdo->prepare("SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?");
  $stmt->execute([$table,$col]);
  return (int)$stmt->fetchColumn() > 0;
}
function clean_base64(string $s): string {
  if (strpos($s, 'data:image/') === 0) {
    $comma = strpos($s, ',');
    if ($comma !== false) $s = substr($s, $comma + 1);
  }
  return $s;
}

/* ----- Config: 你的圖片讀取端點（依你的 images.php 路徑調整） ----- */
$IMAGE_SERVE_PREFIX = "/api/images.php?id="; // 若不是 /api，改成 "/images.php?id="

/* =======================================================================
   GET：?action=list_images&restaurant_id=123 → 回傳所有圖片
   ======================================================================= */
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
  $action = $_GET['action'] ?? '';
  if ($action === 'list_images') {
    $rid = (int)($_GET['restaurant_id'] ?? 0);
    if ($rid <= 0) err('restaurant_id 無效', 400);
    $stmt = $pdo->prepare("SELECT image_id FROM restaurant_images WHERE restaurant_id = ? ORDER BY image_id ASC");
    $stmt->execute([$rid]);
    $rows = $stmt->fetchAll() ?: [];
    $images = array_map(fn($r)=>['image_id'=>(int)$r['image_id'],'url'=>$IMAGE_SERVE_PREFIX.(int)$r['image_id']], $rows);
    ok(['images'=>$images]);
  }
  err('未知的 GET 動作', 404);
}

/* =======================================================================
   POST：更新餐廳 + 刪除勾選圖 + 追加新圖
   必填：restaurant_id, name, star(中文), address, cuisine_type(字串), latitude, longitude
   選填：official_website, booking_url, external_link, description, phone, price_range
         delete_image_ids(array<int>), images(array<base64>)
   ======================================================================= */
$raw = file_get_contents('php://input') ?: '';
$body = json_decode($raw, true);
if (!is_array($body)) err('請以 JSON 傳送', 400);

$rid        = (int)($body['restaurant_id'] ?? 0);
$name       = trim((string)($body['name'] ?? ''));
$starLabel  = trim((string)($body['star'] ?? ''));
$address    = trim((string)($body['address'] ?? ''));
$cuisineStr = trim((string)($body['cuisine_type'] ?? ''));
$lat        = trim((string)($body['latitude'] ?? ''));
$lng        = trim((string)($body['longitude'] ?? ''));

if ($rid<=0 || $name==='' || $starLabel==='' || $address==='' || $cuisineStr==='' || $lat==='' || $lng==='') {
  err('欄位不完整：restaurant_id / name / star / address / cuisine_type / latitude / longitude 為必填', 400);
}

$official   = trim((string)($body['official_website'] ?? ''));
$booking    = trim((string)($body['booking_url'] ?? ''));
$external   = trim((string)($body['external_link'] ?? ''));
$desc       = trim((string)($body['description'] ?? ''));
$phone      = trim((string)($body['phone'] ?? ''));
$price      = trim((string)($body['price_range'] ?? ''));
$is_active  = (int)($body['is_active'] ?? 1); $is_active = $is_active === 0 ? 0 : 1; // 只允許 0/1

$deleteIds  = isset($body['delete_image_ids']) && is_array($body['delete_image_ids'])
  ? array_values(array_filter(array_map('intval',$body['delete_image_ids']), fn($n)=>$n>0))
  : [];
$images     = isset($body['images']) && is_array($body['images']) ? $body['images'] : [];

$starNum = star_to_num($starLabel);
$is_bib  = ($starNum === 0) ? 1 : 0;

/* 動態檢測欄位，避免欄位不存在就 500 */
$cols = [
  'official_website' => has_col($pdo, 'restaurants', 'official_website'),
  'booking_url'      => has_col($pdo, 'restaurants', 'booking_url'),
  'external_link'    => has_col($pdo, 'restaurants', 'external_link'),
  'description'      => has_col($pdo, 'restaurants', 'description'),
  'phone'            => has_col($pdo, 'restaurants', 'phone'),
  'price_range'      => has_col($pdo, 'restaurants', 'price_range'),
  'is_bib'           => has_col($pdo, 'restaurants', 'is_bib'),
  'is_active'        => has_col($pdo, 'restaurants', 'is_active'),
];

try {
  $pdo->beginTransaction();

  /* ---- 更新 restaurants ---- */
  $sets = [
    "name = :name",
    "address = :address",
    "cuisine_type = :cuisine",
    "star = :star",
    "latitude = :lat",
    "longitude = :lng",
  ];
  $params = [
    ':name'=>$name, ':address'=>$address, ':cuisine'=>$cuisineStr,
    ':star'=>$starNum, ':lat'=>$lat, ':lng'=>$lng, ':rid'=>$rid
  ];
  if ($cols['is_bib']) { $sets[] = "is_bib = :is_bib"; $params[':is_bib'] = $is_bib; }
  if ($cols['official_website']) { $sets[] = "official_website = :off"; $params[':off'] = $official; }
  if ($cols['booking_url'])      { $sets[] = "booking_url = :book";    $params[':book'] = $booking; }
  if ($cols['external_link'])    { $sets[] = "external_link = :ext";   $params[':ext'] = $external; }
  if ($cols['description'])      { $sets[] = "description = :descr";   $params[':descr'] = $desc; }
  if ($cols['phone'])            { $sets[] = "phone = :phone";         $params[':phone'] = $phone; }
  if ($cols['price_range'])      { $sets[] = "price_range = :price";   $params[':price'] = $price; }
  if ($cols['is_active'])        { $sets[] = "is_active = :is_active"; $params[':is_active'] = $is_active; }

  $sql = "UPDATE restaurants SET ".implode(", ", $sets)." WHERE restaurant_id = :rid LIMIT 1";
  $stmt = $pdo->prepare($sql);
  $stmt->execute($params);

  /* ---- 刪除勾選的舊圖 ---- */
  if (!empty($deleteIds)) {
    $in = implode(',', array_fill(0, count($deleteIds), '?'));
    $sqlDel = "DELETE FROM restaurant_images WHERE restaurant_id = ? AND image_id IN ($in)";
    $stmtDel = $pdo->prepare($sqlDel);
    $i = 1;
    $stmtDel->bindValue($i++, $rid, PDO::PARAM_INT);
    foreach ($deleteIds as $id) $stmtDel->bindValue($i++, $id, PDO::PARAM_INT);
    $stmtDel->execute();
  }

  /* ---- 新增圖片（支援 BLOB 或 檔案路徑） ---- */
  $hasBlob = has_col($pdo, 'restaurant_images', 'image_data');
  $hasPath = has_col($pdo, 'restaurant_images', 'image_path');

  if (!empty($images)) {
    if (!$hasBlob && !$hasPath) {
      throw new RuntimeException("restaurant_images 需有 image_data(BLOB) 或 image_path(VARCHAR) 欄位至少一種");
    }

    if ($hasBlob) {
      $stmtIns = $pdo->prepare("INSERT INTO restaurant_images (restaurant_id, image_data) VALUES (?, ?)");
      foreach ($images as $b64) {
        if (!is_string($b64) || $b64==='') continue;
        $bin = base64_decode(clean_base64($b64), true);
        if ($bin === false) continue;
        $stmtIns->bindValue(1, $rid, PDO::PARAM_INT);
        $stmtIns->bindValue(2, $bin, PDO::PARAM_LOB);
        $stmtIns->execute();
      }
    } else {
      // 存檔案路徑
      $uploadDir = __DIR__ . "/uploads/restaurants/" . $rid;
      if (!is_dir($uploadDir)) @mkdir($uploadDir, 0775, true);
      $stmtIns = $pdo->prepare("INSERT INTO restaurant_images (restaurant_id, image_path) VALUES (?, ?)");
      $idx = 0;
      foreach ($images as $b64) {
        if (!is_string($b64) || $b64==='') continue;
        $raw = clean_base64($b64);
        $bin = base64_decode($raw, true);
        if ($bin === false) continue;
        $fname = "img_" . time() . "_" . ($idx++) . ".jpg";
        $abs = $uploadDir . "/" . $fname;
        file_put_contents($abs, $bin);
        $rel = "/uploads/restaurants/{$rid}/{$fname}";
        $stmtIns->execute([$rid, $rel]);
      }
    }
  }

  $pdo->commit();
  ok(['message'=>'餐廳資料已更新（已處理圖片刪除/新增）','is_active'=>$is_active]);
} catch (Throwable $e) {
  $pdo->rollBack();
  err('更新失敗', 500, ['detail'=>$e->getMessage()]);
}
