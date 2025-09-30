<?php
// 綠界會用 POST 打這裡
require_once __DIR__ . '/ecpay_config.php';
require_once __DIR__ . '/ecpay_lib.php';

$pdo = new PDO("mysql:host=172.17.79.201;dbname=cartelice;charset=utf8","root","",[
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION
]);

// 紀錄回傳（除錯用）
$logDir = dirname(__DIR__) . '/storage';
$logFile = $logDir . '/ecpay_return.log';
if (!is_dir($logDir)) { @mkdir($logDir, 0777, true); }
$log = function($msg) use ($logFile) {
    @file_put_contents($logFile, '['.date('Y-m-d H:i:s')."] ".$msg."\n", FILE_APPEND);
};

$params = $_POST;
$log('RAW POST: ' . json_encode($params, JSON_UNESCAPED_UNICODE));

// 驗證 CheckMacValue
if (!ecpay_valid_check_mac($params, ECPAY_HASH_KEY, ECPAY_HASH_IV)) {
    $log('CheckMacValue ERROR');
    echo '0|CheckMacValueError';
    exit;
}

$rtnCode = (int)($params['RtnCode'] ?? 0);
$merchantTradeNo = $params['MerchantTradeNo'] ?? '';
$tradeNo = $params['TradeNo'] ?? '';
$payDate = $params['PaymentDate'] ?? date('Y-m-d H:i:s');

// 保險：確保 orders/tickets 表存在
$pdo->exec("CREATE TABLE IF NOT EXISTS orders (
  order_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  restaurant_id INT NOT NULL,
  qty INT NOT NULL DEFAULT 1,
  amount INT NOT NULL,
  status ENUM('INIT','PAID','FAIL') NOT NULL DEFAULT 'INIT',
  merchant_trade_no VARCHAR(40) NOT NULL UNIQUE,
  ecpay_trade_no VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at TIMESTAMP NULL DEFAULT NULL,
  INDEX (user_id), INDEX (restaurant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");
$pdo->exec("CREATE TABLE IF NOT EXISTS tickets (
  ticket_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  restaurant_id INT NOT NULL,
  price INT NOT NULL,
  discount_applied DECIMAL(6,4) DEFAULT NULL,
  purchased_at DATETIME NOT NULL,
  used TINYINT(1) DEFAULT 0,
  INDEX (user_id), INDEX (restaurant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");

if ($rtnCode === 1) {
    // 成功付款 → 設為 PAID（只在首次由 INIT→PAID 時寫入 tickets，避免重複）
    $stmt = $pdo->prepare("UPDATE orders SET status='PAID', ecpay_trade_no=?, paid_at=? WHERE merchant_trade_no=? AND status='INIT'");
    $stmt->execute([$tradeNo, $payDate, $merchantTradeNo]);
    $affected = $stmt->rowCount();

    // 若先前已被設 PAID，affected 會是 0，改成只更新 paid_at/交易號以保險
    if ($affected === 0) {
        $stmt2 = $pdo->prepare("UPDATE orders SET ecpay_trade_no=?, paid_at=? WHERE merchant_trade_no=?");
        $stmt2->execute([$tradeNo, $payDate, $merchantTradeNo]);
    }

    // 首次成功 → 同步寫入 tickets
    if ($affected > 0) {
        try {
            // 取訂單資料
            $s = $pdo->prepare("SELECT user_id, restaurant_id, qty, amount FROM orders WHERE merchant_trade_no=? LIMIT 1");
            $s->execute([$merchantTradeNo]);
            $o = $s->fetch(PDO::FETCH_ASSOC) ?: [];
            if ($o) {
                $uid  = (int)$o['user_id'];
                $rid  = (int)$o['restaurant_id'];
                $qty  = max(1, (int)$o['qty']);
                $amt  = (int)$o['amount']; // 訂單「實付總金額」（折扣後）
                // 取建單時傳的資料：CustomField3=未折扣單價、CustomField4=折扣率
                $unit = (int)($params['CustomField3'] ?? 0);
                $rate = null;
                if (isset($params['CustomField4'])) {
                    $rate = (float)$params['CustomField4'];
                    if ($rate > 1.5 && $rate <= 100) { $rate = $rate / 100.0; }
                    if (!($rate > 0 && $rate <= 1)) { $rate = null; }
                }
                // 若沒折扣率，嘗試反推
                if ($rate === null && $unit > 0 && $qty > 0) {
                    $base = $unit * $qty;
                    if ($base > 0) {
                        $rate = round($amt / $base, 4);
                        if (!($rate > 0 && $rate <= 1)) { $rate = null; }
                    }
                }
                // 準備入庫：price=「折扣前總額」，discount_applied=「折扣率(0.xx)」，
                // 使後續若以 price * discount_applied 計算，恰為實付金額。
                $baseTotal = ($unit > 0 && $qty > 0) ? ($unit * $qty) : (($rate && $rate>0) ? (int)round($amt / $rate) : $amt);
                $rateForDB = $rate ?: 1.0;

                $ins = $pdo->prepare("INSERT INTO tickets (user_id, restaurant_id, price, discount_applied, purchased_at, used) VALUES (?, ?, ?, ?, ?, 0)");
                $ins->execute([$uid, $rid, $baseTotal, $rateForDB, $payDate]);
                $log("TICKET_INSERTED uid={$uid}, rid={$rid}, baseTotal={$baseTotal}, rate={$rateForDB}, paid={$amt}");
            } else {
                $log('ORDER_NOT_FOUND for merchantTradeNo=' . $merchantTradeNo);
            }
        } catch (Throwable $e) {
            $log('TICKET_INSERT_ERROR: ' . $e->getMessage());
        }
    }

    $log("PAID merchantTradeNo={$merchantTradeNo}, tradeNo={$tradeNo}, affected={$affected}");
    echo '1|OK';
    exit;
}

// 非成功 → 標記 FAIL（若存在該訂單）
try {
    $stmt = $pdo->prepare("UPDATE orders SET status='FAIL' WHERE merchant_trade_no=?");
    $stmt->execute([$merchantTradeNo]);
    $log("FAIL merchantTradeNo={$merchantTradeNo}, affected=".$stmt->rowCount());
} catch (Throwable $e) { $log('FAIL update error: '.$e->getMessage()); }
$log("NON-SUCCESS rtnCode={$rtnCode}, merchantTradeNo={$merchantTradeNo}");

// 一律回 1|OK
echo '1|OK';