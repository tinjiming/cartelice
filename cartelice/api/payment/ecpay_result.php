<?php
// 這個頁面只做 UX，真的狀態以 ReturnURL 為準
$logDir = dirname(__DIR__) . '/storage';
$logFile = $logDir . '/ecpay_result.log';
if (!is_dir($logDir)) { @mkdir($logDir, 0777, true); }
@file_put_contents($logFile, '['.date('Y-m-d H:i:s')."] access method=".$_SERVER['REQUEST_METHOD']." ip=".($_SERVER['REMOTE_ADDR'] ?? '')." POST=".json_encode($_POST, JSON_UNESCAPED_UNICODE)."\n", FILE_APPEND);

// 新增：指定跳轉目的地與延遲
$redirectUrl = "http://localhost:8888/restaurant/$restaurantId";
$delayMs = 10000;
?>
<!doctype html>
<html lang="zh-TW">
<head><meta charset="utf-8"><title>付款完成</title></head>
<body style="font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;">
  <div style="max-width:520px;margin:60px auto;text-align:center">
    <h2>付款流程已完成</h2>
    <p>10 秒後將自動跳轉至餐廳頁面。若未自動跳轉，請點按下方按鈕。</p>
    <div style="margin-top:16px">
      <button onclick="location.href=<?php echo json_encode($redirectUrl); ?>" style="padding:10px 18px;background:#b14d3c;color:#fff;border:0;border-radius:6px;cursor:pointer">前往餐廳</button>
      <button onclick="location.href='/'" style="padding:10px 18px;margin-left:8px">回首頁</button>
    </div>
  </div>
  <script>
    setTimeout(function(){ location.href = <?php echo json_encode($redirectUrl); ?>; }, <?php echo (int)$delayMs; ?>);
  </script>
</body>
</html>
