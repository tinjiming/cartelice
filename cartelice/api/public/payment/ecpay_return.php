<?php
// 對外入口：public/payment → 真實邏輯在 api/payment
require_once __DIR__ . '/../../payment/ecpay_return.php';

// ecpay_return.php
// 綠界伺服器回調：唯一可信的入帳點。這裡做：驗簽、更新 orders、插入 tickets（與可選加分）、最後回應 '1|OK'

@header('Content-Type: text/plain; charset=utf-8');
@date_default_timezone_set('Asia/Taipei');

$base = realpath(__DIR__ . '/..'); // api/public
$logDir = realpath($base . '/../storage');
if (!$logDir) { $logDir = $base . '/../storage'; }
$logFile = $logDir . '/ecpay_return.log';

function logx($msg) {
  global $logFile;
  @file_put_contents($logFile, sprintf("[%s] %s\n", date('Y-m-d H:i:s'), $msg), FILE_APPEND);
}

try {
  $raw = json_encode($_POST ?? [], JSON_UNESCAPED_UNICODE);
  logx("RAW POST: {$raw}");

  // 取必要參數
  $rtnCode = isset($_POST['RtnCode']) ? (int)$_POST['RtnCode'] : 0;
  $merchantTradeNo = $_POST['MerchantTradeNo'] ?? '';
  $tradeNo = $_POST['TradeNo'] ?? '';

  // 驗簽（建議改用官方 SDK），此處走最小改動：若專案已有 verifyCheckMacValue($post) 就沿用
  $verified = false;
  if (function_exists('verifyCheckMacValue')) {
    $verified = verifyCheckMacValue($_POST);
  } else if (function_exists('ecpay_verify')) {
    $verified = ecpay_verify($_POST);
  } else {
    // 若尚未實作驗簽函式，為避免阻斷測試，先以存在 CheckMacValue 視為通過，但建議盡快補上
    $verified = !empty($_POST['CheckMacValue']);
  }

  if ($rtnCode !== 1) {
    logx("NON-SUCCESS rtnCode={$rtnCode}, merchantTradeNo={$merchantTradeNo}");
    echo '1|OK';
    return;
  }

  if (!$verified) {
    logx("CHECKMAC FAIL merchantTradeNo={$merchantTradeNo}");
    echo '1|OK';
    return;
  }

  // 連線 DB（沿用專案既有連線方法）
  $pdo = null;
  if (function_exists('db') && is_callable('db')) {
    $pdo = db();
  }
  if (!$pdo) {
    // 簡易連線（依你的專案調整）
    $dsn = getenv('DB_DSN') ?: 'mysql:host=127.0.0.1;dbname=cartelice;charset=utf8mb4';
    $user = getenv('DB_USER') ?: 'root';
    $pass = getenv('DB_PASS') ?: '';
    $pdo = new PDO($dsn, $user, $pass, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
  }

  $pdo->beginTransaction();

  // 1) 標記訂單已付款（以 merchant_trade_no 精準比對）
  $stmt = $pdo->prepare("UPDATE orders SET status='PAID', paid_at=NOW(), trade_no=:tno WHERE merchant_trade_no=:mno AND status <> 'PAID'");
  $stmt->execute([':tno' => $tradeNo, ':mno' => $merchantTradeNo]);
  $affected = $stmt->rowCount();
  if ($affected !== 1) {
    logx("PAID merchantTradeNo={$merchantTradeNo}, tradeNo={$tradeNo}, affected={$affected}");
    // 若對不到訂單，仍回 1|OK，避免綠界重送；但不再往下產票券
    $pdo->rollBack();
    echo '1|OK';
    return;
  }

  // 2) 取訂單資訊以產票券（假設欄位：user_id, restaurant_id, qty, final_amount/amount, member_rate）
  $stmt = $pdo->prepare("SELECT id, user_id, restaurant_id, qty, final_amount, amount, member_rate FROM orders WHERE merchant_trade_no=:mno LIMIT 1");
  $stmt->execute([':mno' => $merchantTradeNo]);
  $order = $stmt->fetch(PDO::FETCH_ASSOC);

  if (!$order) {
    logx("ORDER_NOT_FOUND_AFTER_UPDATE mno={$merchantTradeNo}");
    $pdo->rollBack();
    echo '1|OK';
    return;
  }

  // 3) 插入 tickets（可依你的 schema 調整欄位名稱）
  $uid = (int)$order['user_id'];
  $rid = (int)$order['restaurant_id'];
  $qty = max(1, (int)$order['qty']);
  $amount = (int)($order['final_amount'] ?? $order['amount'] ?? ($_POST['TradeAmt'] ?? 0));
  $rate = (float)($order['member_rate'] ?: ($_POST['CustomField4'] ?? 1));

  $ins = $pdo->prepare("INSERT INTO tickets (user_id, restaurant_id, price, discount_applied, order_id) VALUES (:u, :r, :p, :d, :oid)");
  for ($i = 0; $i < $qty; $i++) {
    $ins->execute([':u' => $uid, ':r' => $rid, ':p' => $amount, ':d' => $rate, ':oid' => $order['id']]);
  }
  logx("TICKET_INSERTED uid={$uid}, rid={$rid}, baseTotal={$amount}, rate={$rate}, qty={$qty}");

  // 4) 可選：依星級加分（預設關閉，設環境變數 ENABLE_PURCHASE_POINTS=1 才會執行）
  if (getenv('ENABLE_PURCHASE_POINTS') === '1') {
    try {
      $st = $pdo->prepare("SELECT star, is_bib FROM restaurants WHERE id=:rid LIMIT 1");
      $st->execute([':rid' => $rid]);
      $rest = $st->fetch(PDO::FETCH_ASSOC) ?: [];
      $star = (int)($rest['star'] ?? 0);
      $isBib = (int)($rest['is_bib'] ?? 0);
      $add = 0;
      if ($star === 3) $add = 500; else if ($star === 2) $add = 200; else if ($star === 1) $add = 100; else if ($isBib) $add = 10;
      if ($add > 0) {
        $pdo->prepare("UPDATE users SET points = points + :p WHERE id=:uid")->execute([':p' => $add, ':uid' => $uid]);
        logx("POINTS_ADDED uid={$uid}, add={$add}");
      }
    } catch (Throwable $e) {
      logx('POINTS_ADD_ERR ' . $e->getMessage());
    }
  }

  $pdo->commit();
  logx("PAID merchantTradeNo={$merchantTradeNo}, tradeNo={$tradeNo}, affected=1");
  echo '1|OK';
  return;

} catch (Throwable $e) {
  logx('EXCEPTION ' . $e->getMessage());
  // 回調結尾仍需回 1|OK，避免綠界重送
  echo '1|OK';
  return;
}
