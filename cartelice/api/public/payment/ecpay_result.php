<?php
// 對外入口：public/payment
// 移除：require_once __DIR__ . '/../../payment/ecpay_result.php';

@header('Content-Type: text/html; charset=utf-8');
@date_default_timezone_set('Asia/Taipei');

// 記錄到 storage/ecpay_result.log
try {
  $base = realpath(__DIR__ . '/..'); // api/public
  $logPath = realpath($base . '/../storage'); // api/storage
  if (!$logPath) {
    $logPath = $base . '/../storage';
  }
  $logFile = $logPath . '/ecpay_result.log';
  $ip = $_SERVER['REMOTE_ADDR'] ?? '';
  $post = json_encode($_POST ?? [], JSON_UNESCAPED_UNICODE);
  $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
  @file_put_contents($logFile, sprintf("[%s] access method=%s ip=%s POST=%s\n", date('Y-m-d H:i:s'), $method, $ip, $post), FILE_APPEND);
} catch (Throwable $e) {
  // ignore log error
}

$rtnCode = isset($_POST['RtnCode']) ? (int) $_POST['RtnCode'] : null;
$rtnMsg = $_POST['RtnMsg'] ?? '';
$tradeAmt = $_POST['TradeAmt'] ?? '';
$tradeNo = $_POST['TradeNo'] ?? '';
$merchantTradeNo = $_POST['MerchantTradeNo'] ?? '';
// 資料庫連線設定
$dsn = "mysql:host=172.17.79.201;dbname=cartelice;charset=utf8";
$user = "root";
$pass = "";
$options = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION];

// 連線
try {
  $pdo = new PDO($dsn, $user, $pass, $options);
} catch (PDOException $e) {
  ob_end_clean();
  echo json_encode(['status' => 'error', 'message' => '資料庫連線失敗']);
  exit;
}

// 判斷請求方式
$method = $_SERVER['REQUEST_METHOD'];
try {
    $st = $pdo->prepare("SELECT restaurant_id FROM orders WHERE merchant_trade_no=:merchant_trade_no LIMIT 1");
    $st->execute([':merchant_trade_no' => $merchantTradeNo]);
    $row = $st->fetch(PDO::FETCH_ASSOC);
    $restaurantId = $row['restaurant_id'] ?? "allrestaurant";
} catch (Throwable $e) {
    file_put_contents($logFile, "[".date('Y-m-d H:i:s')."] DB ERROR: ".$e->getMessage()."\n", FILE_APPEND);
    $restaurantId = "allrestaurant";
}
$isSuccess = ($rtnCode === 1);
// 新增：指定成功後跳轉目的地與是否自動跳轉
$redirectUrl = "http://localhost:8888/restaurant/$restaurantId";
$autoRedirect = $isSuccess;

$title = $isSuccess ? '付款成功' : '付款結果';
$statusText = $isSuccess ? '付款成功，訂單將依伺服器回調入帳' : ($rtnMsg ?: '付款未完成或已取消');

?><!doctype html>
<html lang="zh-Hant">

<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title><?php echo htmlspecialchars($title); ?></title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans TC', 'Helvetica Neue', Arial, 'PingFang TC', 'Microsoft JhengHei', sans-serif;
      background: #faf7f2;
      color: #333;
    }

    .wrap {
      max-width: 560px;
      margin: 8vh auto;
      background: #fff;
      border-radius: 12px;
      box-shadow: 0 8px 28px rgba(0, 0, 0, .08);
      padding: 28px 32px;
    }

    .title {
      font-size: 22px;
      font-weight: 700;
      color: #b14d3c;
      margin-bottom: 16px;
    }

    .row {
      margin: 6px 0;
      font-size: 15px;
    }

    .ok {
      color: #2e7d32;
      font-weight: 600;
    }

    .btn {
      margin-top: 18px;
      display: inline-block;
      background: #b14d3c;
      color: #fff;
      padding: 10px 16px;
      border-radius: 8px;
      text-decoration: none;
    }

    .btn.secondary {
      background: #555;
      margin-left: 10px;
    }
  </style>
</head>

<body>
  <div class="wrap">
    <div class="title"><?php echo htmlspecialchars($title); ?></div>
    <div class="row">商店訂單編號：<?php echo htmlspecialchars($merchantTradeNo); ?></div>
    <div class="row">金額：<?php echo htmlspecialchars((string) $tradeAmt); ?></div>
    <div class="row">交易序號：<?php echo htmlspecialchars($tradeNo); ?></div>
    <div class="row <?php echo $isSuccess ? 'ok' : ''; ?>"><?php echo htmlspecialchars($statusText); ?></div>
    <?php if ($isSuccess): ?>
      <div class="row">10 秒後將自動跳轉至餐廳頁面。如未自動跳轉，請點選下方按鈕。</div>
    <?php endif; ?>
    <div>
      <a class="btn" href="<?php echo htmlspecialchars($redirectUrl); ?>">前往餐廳</a>
      <a class="btn secondary" href="/">回到首頁</a>
    </div>
  </div>

  <?php if ($autoRedirect): ?>
    <script>
      setTimeout(function () {
        location.href = <?php echo json_encode($redirectUrl); ?>;
      }, 10000);
    </script>
  <?php endif; ?>
</body>

</html>