<?php
declare(strict_types=1);

/**
 * ECPay 建單：回傳自動提交的 <form>（包在 JSON 給前端）
 * 前端：fetch("http://localhost:8000/payment/ecpay_create.php", { credentials:'omit' })
 */

/* ---------- 統一回 JSON 的錯誤處理（避免噴 HTML） ---------- */
header('Content-Type: application/json; charset=utf-8');
set_exception_handler(function(Throwable $e){
  http_response_code(500);
  echo json_encode(['ok'=>false,'error'=>$e->getMessage()], JSON_UNESCAPED_UNICODE);
  exit;
});
set_error_handler(function($severity, $message, $file, $line){
  throw new ErrorException($message, 0, $severity, $file, $line);
});

/* ---------- CORS ---------- */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

/* ---------- Config / Lib ---------- */
require_once __DIR__ . '/ecpay_config.php';
require_once __DIR__ . '/ecpay_lib.php';
if (!defined('RETURN_URL')) define('RETURN_URL', SITE_BASE_URL . '/payment/ecpay_return.php'); // S2S
if (!defined('RESULT_URL')) define('RESULT_URL', SITE_BASE_URL . '/payment/ecpay_result.php'); // 使用者導回
if (!defined('BACK_URL'))   define('BACK_URL',   SITE_BASE_URL . '/');

/* ---------- 日誌 ---------- */
// 先初始化日誌（避免尚未定義就呼叫）
$__logDir = dirname(__DIR__) . '/storage';
$__logFile = $__logDir . '/ecpay.log';
if (!is_dir($__logDir)) { @mkdir($__logDir, 0777, true); }
$__log = function($msg) use ($__logFile) {
  @file_put_contents($__logFile, '['.date('Y-m-d H:i:s')."] ".$msg."\n", FILE_APPEND);
};

/* ---------- DB 連線 ---------- */
$pdo = new PDO(
  "mysql:host=localhost;dbname=cartelice;charset=utf8",
  "root",
  "",
  [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
);

/* ---------- 取得前端資料 ---------- */
/** body 例：{ "user_id":1, "restaurant_id":99, "qty":1, "amount":1900, "item_name":"餐券" } */
$raw = file_get_contents('php://input');
$req = json_decode($raw, true) ?: [];
$userId       = (int)($req['user_id'] ?? 0);
$restaurantId = (int)($req['restaurant_id'] ?? 0);
$ticketId     = (int)($req['ticket_id'] ?? ($req['ticketId'] ?? 0));
$qty          = max(1, (int)($req['qty'] ?? 1));
$clientAmount = (int)($req['amount'] ?? 0);
$itemNameReq  = trim((string)($req['item_name'] ?? ''));

// 兼容 application/x-www-form-urlencoded 或 GET 查詢
if (!$userId)       { $userId       = (int)($_POST['user_id'] ?? $_GET['user_id'] ?? 0); }
if (!$restaurantId) { $restaurantId = (int)($_POST['restaurant_id'] ?? $_GET['restaurant_id'] ?? 0); }
if (!$ticketId)     { $ticketId     = (int)($_POST['ticket_id'] ?? $_GET['ticket_id'] ?? ($_POST['ticketId'] ?? $_GET['ticketId'] ?? 0)); }
if (!$qty)          { $qty          = max(1, (int)($_POST['qty'] ?? $_GET['qty'] ?? 1)); }
// 修正語法錯誤：amount 欄位回退
if (!$clientAmount) { $clientAmount = (int)($_POST['amount'] ?? $_GET['amount'] ?? 0); }
// 兼容其它常見欄位名稱：
$aliases = [
  'total','final_amount','price','face_value','subtotal','total_price','totalPrice','finalPrice','amount_total','amountTotal',
  // 新增常見命名
  'final_total','finalTotal','ticket_subtotal','ticketSubtotal','payable','payAmount','should_pay','shouldPay'
];
if (!$clientAmount) {
  foreach ($aliases as $k) {
    $v = (int)($_POST[$k] ?? $_GET[$k] ?? ($req[$k] ?? 0));
    if ($v > 0) { $clientAmount = $v; break; }
  }
}
if ($itemNameReq===''){ $itemNameReq = trim((string)($_POST['item_name'] ?? $_GET['item_name'] ?? '')); }

// 新增：允許前端直接提供單價與折扣，若有提供則覆蓋 DB 查價
$unitFromReq = 0;
foreach (['unit_price','unitPrice','unit','price','sale_price','salePrice','face_value','faceValue','ticket_price','ticketPrice'] as $k) {
  $v = (int)($req[$k] ?? $_POST[$k] ?? $_GET[$k] ?? 0);
  if ($v > 0) { $unitFromReq = $v; break; }
}
$memberRateFromReq = 0.0;
foreach (['member_rate','memberRate','discount','discountRate','vip_rate','vipRate'] as $k) {
  $v = (float)($req[$k] ?? $_POST[$k] ?? $_GET[$k] ?? 0);
  if ($v > 0) { $memberRateFromReq = $v; break; }
}
// 若傳 93 視為 93% => 0.93
if ($memberRateFromReq > 1.5) { $memberRateFromReq = $memberRateFromReq / 100.0; }
if (!($memberRateFromReq > 0 && $memberRateFromReq <= 1)) { $memberRateFromReq = 0.0; }
// 紀錄前端提供的提示值
$__log('REQ_HINT unitFromReq=' . $unitFromReq . ', memberRateFromReq=' . $memberRateFromReq . ', clientAmount=' . $clientAmount);

/* ---------- 計價：只用「未折扣基準價」 + 會員折扣（一次） ---------- */
/** 依餐廳星等/必比登計算面額（參考 api/public/ticket.php 的邏輯） */
function calc_face_value(int $star, int $isBib): int {
  if ($star >= 3) return 2000;
  if ($star === 2) return 1500;
  if ($star === 1) return 1000;
  return 100; // Bib or others
}

/** 取得單價：從 restaurants 取 star/is_bib → 面額；不再依賴 tickets 表 */
function getUnitPrice(PDO $pdo, int $rid, ?int $ticketId = null): int {
  try {
    $st = $pdo->prepare("SELECT COALESCE(star,0) AS star, COALESCE(is_bib,0) AS is_bib FROM restaurants WHERE restaurant_id=? LIMIT 1");
    $st->execute([$rid]);
    $r = $st->fetch(PDO::FETCH_ASSOC) ?: [];
    if ($r) {
      $star  = (int)($r['star'] ?? 0);
      $isBib = (int)($r['is_bib'] ?? 0);
      return calc_face_value($star, $isBib);
    }
  } catch (Throwable $e) { /* ignore */ }
  return 100; // 找不到餐廳時保底
}

/** 會員折扣：users.vip_level -> vip_levels.level.ticket_discount；沒設等級就 1.0 */
function getMemberRate(PDO $pdo, int $userId): float {
  if (!$userId) return 1.0;
  $st = $pdo->prepare("
    SELECT COALESCE(v.ticket_discount, 1.0) AS rate
    FROM users u
    LEFT JOIN vip_levels v ON v.level = u.vip_level
    WHERE u.user_id = ?
    LIMIT 1
  ");
  $st->execute([$userId]);
  $r = (float)($st->fetchColumn() ?: 1.0);
  if ($r <= 0 || $r > 1) $r = 1.0;
  return $r;
}

$unit        = getUnitPrice($pdo, $restaurantId, $ticketId);     // 例：2000
$memberRate  = getMemberRate($pdo, $userId);                      // 例：0.95
// 覆蓋：若前端有提供單價/折扣，優先採用
if ($unitFromReq > 0) { $unit = $unitFromReq; }
if ($memberRateFromReq > 0) { $memberRate = $memberRateFromReq; }
$totalAmount = (int) round($unit * $qty * $memberRate);// 例：1900

// 若前端已計算金額（ticket.jsx 顯示的最終金額），優先採用它以達到「同步」
if ($clientAmount > 0) {
  $totalAmount = $clientAmount;
}
$__log('CALC unit=' . $unit . ', memberRate=' . $memberRate . ', qty=' . $qty . ', finalTotal=' . $totalAmount . ', ticketId=' . $ticketId);
if ($unit === 100 && $clientAmount <= 0 && $unitFromReq <= 0) {
  $__log('WARN price_fallback_100: restaurants 無 star/is_bib 或查不到該餐廳，請確認資料；或在請求帶 unit/amount');
}

if ($totalAmount <= 0) {
  http_response_code(400);
  echo json_encode(['ok'=>false,'error'=>'invalid total']);
  exit;
}

/* ---------- 建立本地訂單（orders） ---------- */
$pdo->exec("
CREATE TABLE IF NOT EXISTS orders (
  order_id           INT AUTO_INCREMENT PRIMARY KEY,
  user_id            INT NOT NULL,
  restaurant_id      INT NOT NULL,
  qty                INT NOT NULL DEFAULT 1,
  amount             INT NOT NULL,
  status             ENUM('INIT','PAID','FAIL') NOT NULL DEFAULT 'INIT',
  merchant_trade_no  VARCHAR(40) NOT NULL UNIQUE,
  ecpay_trade_no     VARCHAR(50) DEFAULT NULL,
  created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at            TIMESTAMP NULL DEFAULT NULL,
  INDEX (user_id), INDEX (restaurant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
");

$orderId = 0; $merchantTradeNo = '';
for ($i=0; $i<5; $i++) {
  $merchantTradeNo = 'T' . date('ymdHis') . sprintf('%04d', random_int(0,9999));
  try {
    $st = $pdo->prepare("
      INSERT INTO orders (user_id, restaurant_id, qty, amount, status, merchant_trade_no, created_at)
      VALUES (?, ?, ?, ?, 'INIT', ?, NOW())
    ");
    $st->execute([$userId, $restaurantId, $qty, $totalAmount, $merchantTradeNo]);
    $orderId = (int)$pdo->lastInsertId();
    break;
  } catch (PDOException $e) {
    if (strpos($e->getMessage(), 'Duplicate') === false) throw $e; // 非重複直接丟出
    usleep(200000); // 重複就稍等再試
  }
}
if ($orderId <= 0) {
  http_response_code(500);
  echo json_encode(['ok'=>false,'error'=>'insert order failed (dup too many)']);
  exit;
}
$__log('ORDER_CREATED id=' . $orderId . ' mno=' . $merchantTradeNo . ' amount=' . $totalAmount);

/* ---------- ECPay 參數 ---------- */
$rateLabel = ($memberRate < 1) ? '（' . (string)round($memberRate*100) . '%）' : '';
$displayItemName = $itemNameReq !== '' ? $itemNameReq : ('餐券x' . $qty . $rateLabel);
$params = [
  'MerchantID'        => ECPAY_MERCHANT_ID,
  'MerchantTradeNo'   => $merchantTradeNo,
  'MerchantTradeDate' => date('Y/m/d H:i:s'),
  'PaymentType'       => 'aio',
  'TotalAmount'       => $totalAmount,
  'TradeDesc'         => 'Cartélice 餐券',
  'ItemName'          => $displayItemName,
  'ReturnURL'         => RETURN_URL,    // S2S（POST）
  'OrderResultURL'    => RESULT_URL,    // 付款完成頁
  'ClientBackURL'     => RESULT_URL,    // 返回商店 → 一律導回完成頁
  'ChoosePayment'     => 'Credit',      // 或 'ALL'
  'EncryptType'       => 1,             // SHA256
  // 方便排錯
  'CustomField1'      => (string)$orderId,
  'CustomField2'      => (string)$userId,
  'CustomField3'      => (string)$unit,        // 單價（未折扣）
  'CustomField4'      => (string)$memberRate,  // 折扣（0.xx）
];
// 保險：確保 OrderResultURL 為絕對 URL
if (!preg_match('/^https?:\/\//i', $params['OrderResultURL'] ?? '')) {
  $params['OrderResultURL'] = SITE_BASE_URL . '/payment/ecpay_result.php';
}
$params['CheckMacValue'] = ecpay_generate_check_mac($params, ECPAY_HASH_KEY, ECPAY_HASH_IV);

/* ---------- 記錄送出參數（除錯），避免暴露雜湊 ---------- */
try {
  $logParams = $params; unset($logParams['CheckMacValue']);
  $__log('SEND PARAMS: ' . json_encode([
    'OrderResultURL'=>$logParams['OrderResultURL'] ?? '',
    'ClientBackURL'=>$logParams['ClientBackURL'] ?? '',
    'ReturnURL'=>$logParams['ReturnURL'] ?? '',
    'MerchantTradeNo'=>$logParams['MerchantTradeNo'] ?? '',
    'TotalAmount'=>$logParams['TotalAmount'] ?? 0,
  ], JSON_UNESCAPED_UNICODE));
} catch (Throwable $e) { /* ignore */ }

/* ---------- 回傳自動提交表單 HTML（包在 JSON 裡） ---------- */
ob_start(); ?>
<!doctype html>
<html lang="zh-TW">
<head><meta charset="utf-8"><title>redirecting...</title></head>
<body onload="document.forms[0].submit();">
  <form method="post" action="<?= htmlspecialchars(ECPAY_CHECKOUT_URL) ?>">
    <?php foreach ($params as $k => $v): ?>
      <input type="hidden" name="<?= htmlspecialchars($k) ?>" value="<?= htmlspecialchars((string)$v) ?>">
    <?php endforeach; ?>
    <noscript><button type="submit">前往綠界收銀台</button></noscript>
  </form>
</body>
</html>
<?php
$html = ob_get_clean();
echo json_encode(['ok'=>true,'html'=>$html], JSON_UNESCAPED_UNICODE);
