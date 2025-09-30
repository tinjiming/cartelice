<?php
// 票券 API：GET 取得票券購買資訊 / POST 建立購買紀錄
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');

// 各星等 / Bib 對應固定面額
const FACE_VALUE_3STAR = 2000;
const FACE_VALUE_2STAR = 1500;
const FACE_VALUE_1STAR = 1000;
const FACE_VALUE_BIB = 100;

// 輸出 JSON 並終止
function out($arr, int $code = 200)
{
  http_response_code($code);
  echo json_encode($arr, JSON_UNESCAPED_UNICODE);
  exit;
}

// 根據星等與是否 Bib 計算面額（未列出的都當 Bib）
function calc_face_value(int $star, int $isBib): int
{
  if ($star >= 3)
    return FACE_VALUE_3STAR;
  if ($star === 2)
    return FACE_VALUE_2STAR;
  if ($star === 1)
    return FACE_VALUE_1STAR;
  return FACE_VALUE_BIB;
}

try {
  // 建立資料庫連線（直接於此檔案寫死連線資訊）
  $dsn = 'mysql:host=172.17.79.201;dbname=cartelice;charset=utf8mb4';
  $user = 'root';
  $pass = '';
  $pdo = new PDO($dsn, $user, $pass, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  ]);

  $m = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET'); // 取得方法

  // GET：回傳餐廳票券資訊（含會員折扣）
  if ($m === 'GET') {
    $rid = (int) ($_GET['restaurant_id'] ?? 0); // 餐廳 ID
    $uid = (int) ($_GET['user_id'] ?? 0);       // 使用者 ID（用來算折扣）
    if ($rid <= 0)
      out(['ok' => false, 'error' => 'missing restaurant_id'], 422);


    // 查餐廳星等、必比登與第一張圖片
    $stmt = $pdo->prepare("
      SELECT r.restaurant_id, r.name,
             COALESCE(r.star,0)   AS star,
             COALESCE(r.is_bib,0) AS is_bib,
             (
               SELECT ri.image_id
               FROM restaurant_images ri
               WHERE ri.restaurant_id = r.restaurant_id
               ORDER BY ri.image_id
               LIMIT 1
             ) AS image_id
      FROM restaurants r
      WHERE r.restaurant_id = :rid
      LIMIT 1
    ");
    $stmt->execute([':rid' => $rid]);
    $r = $stmt->fetch();
    if (!$r)
      out(['ok' => false, 'error' => 'restaurant not found'], 404);

    $face = calc_face_value((int) $r['star'], (int) $r['is_bib']); // 面額
    $sale = $face; // 暫無額外售價差異

    // 預設無折扣（1.0 = 100%）
    $discount = 1.0;
    if ($uid > 0) {
      // 查詢使用者對應 VIP 等級折扣
      $q = $pdo->prepare("
        SELECT COALESCE(vl.ticket_discount, 1.0) AS d
        FROM users u
        LEFT JOIN vip_levels vl ON vl.level = u.vip_level
        WHERE u.user_id = :uid
        LIMIT 1
      ");
      $q->execute([':uid' => $uid]);
      if ($row = $q->fetch()) {
        $discount = (float) $row['d'];
        if ($discount <= 0)
          $discount = 1.0; // 防止異常數值
      }
    }
    $final = (int) round($sale * $discount); // 折扣後單價

    // 組輸出
    $payload = [
      'restaurant' => [
        'restaurant_id' => (int) $r['restaurant_id'],
        'name' => (string) $r['name'],
        'star' => (int) $r['star'],
        'is_bib' => (int) $r['is_bib'],
      ],
      'image' => [
        'id' => $r['image_id'] ? (int) $r['image_id'] : null,
        'url' => $r['image_id'] ? ("/api/images.php?id=" . (int) $r['image_id']) : null,
      ],
      'ticket' => [
        'face_value' => (int) $face,
        'sale_price' => (int) $sale,
        'member_percent' => (int) round($discount * 100),
        'final_amount' => (int) $final,
      ],
    ];
    out(['ok' => true, 'data' => $payload]);
  }

  // POST：建立購票紀錄
  if ($m === 'POST') {
    $j = json_decode(file_get_contents('php://input') ?: '[]', true);
    if (!is_array($j))
      out(['ok' => false, 'error' => 'invalid json'], 422);

    $uid = (int) ($j['user_id'] ?? 0);        // 使用者 ID
    $rid = (int) ($j['restaurant_id'] ?? 0);  // 餐廳 ID
    $qty = max(1, (int) ($j['qty'] ?? 1));    // 購買數量（至少 1）
    if ($uid <= 0 || $rid <= 0)
      out(['ok' => false, 'error' => 'missing user_id or restaurant_id'], 422);

    // 查餐廳星等和必比登
    $s = $pdo->prepare("SELECT COALESCE(star,0) AS star, COALESCE(is_bib,0) AS is_bib
                        FROM restaurants WHERE restaurant_id = :rid LIMIT 1");
    $s->execute([':rid' => $rid]);
    $r = $s->fetch();
    if (!$r)
      out(['ok' => false, 'error' => 'restaurant not found'], 404);

    $face = calc_face_value((int) $r['star'], (int) $r['is_bib']); // 面額
    $sale = $face;

    // 查使用者折扣
    $discount = 1.0;
    $q = $pdo->prepare("
      SELECT COALESCE(vl.ticket_discount, 1.0) AS d
      FROM users u
      LEFT JOIN vip_levels vl ON vl.level = u.vip_level
      WHERE u.user_id = :uid
      LIMIT 1
    ");
    $q->execute([':uid' => $uid]);
    if ($row = $q->fetch()) {
      $discount = (float) $row['d'];
      if ($discount <= 0)
        $discount = 1.0;
    }

    $unit_final = (int) round($sale * $discount); // 單張折後
    $total = (int) ($unit_final * $qty);      // 總金額

    // 寫入 tickets 表（簡化：一次紀錄總金額與折扣）
    $ins = $pdo->prepare("
      INSERT INTO tickets (user_id, restaurant_id, price, discount_applied, purchased_at)
      VALUES (:uid, :rid, :price, :discount, NOW())
    ");
    $ins->execute([
      ':uid' => $uid,
      ':rid' => $rid,
      ':price' => $total,
      ':discount' => $discount
    ]);

    // 回傳建立結果
    out([
      'ok' => true,
      'data' => [
        'ticket_id' => (int) $pdo->lastInsertId(),
        'user_id' => $uid,
        'restaurant_id' => $rid,
        'qty' => $qty,
        'unit_final' => $unit_final,
        'total_paid' => $total,
        'member_percent' => (int) round($discount * 100)
      ]
    ]);
  }

  // 其他方法不允許
  out(['ok' => false, 'error' => 'method not allowed'], 405);

} catch (Throwable $e) {
  // 捕捉例外並輸出錯誤
  out(['ok' => false, 'error' => 'server error', 'detail' => $e->getMessage()], 500);
}
