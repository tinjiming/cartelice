<?php
// === ECPay 測試帳（官方提供） ===
// 可選載入 .env（若有安裝 phpdotenv）
$autoload = dirname(__DIR__) . '/vendor/autoload.php';
if (file_exists($autoload)) {
    require_once $autoload;
    if (class_exists('Dotenv\\Dotenv')) {
        Dotenv\Dotenv::createImmutable(dirname(__DIR__))->safeLoad();
    }
}

// 讀取環境變數中的 SITE_BASE_URL（若未設，採用預設 ngrok 範例）
$__env_site = trim((string)($_ENV['SITE_BASE_URL'] ?? getenv('SITE_BASE_URL') ?? ''));
$__default_ngrok = 'https://484d7ce92c29.ngrok-free.app';
if ($__env_site === '' || preg_match('#localhost|127\\.0\\.0\\.1#i', $__env_site)) {
    $__site_base_url = $__default_ngrok;
} else {
    $__site_base_url = $__env_site;
}

// 規範化：強制 https + 去尾斜線
if (strpos($__site_base_url, '://') === false) {
    $__site_base_url = 'https://' . ltrim($__site_base_url, '/');
}
$__site_base_url = preg_replace('#^http://#i', 'https://', $__site_base_url);
$__site_base_url = rtrim($__site_base_url, '/');

// === ECPay 測試帳（官方提供） ===
if (!defined('ECPAY_MERCHANT_ID')) define('ECPAY_MERCHANT_ID', '3002607');
if (!defined('ECPAY_HASH_KEY'))    define('ECPAY_HASH_KEY',     'pwFHCqoQZGmho4w6');
if (!defined('ECPAY_HASH_IV'))     define('ECPAY_HASH_IV',      'EkRm7iFT261dpevs');

// 收銀台（Stage）
if (!defined('ECPAY_CHECKOUT_URL')) define('ECPAY_CHECKOUT_URL', 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5');

// === 你的系統 base URL ===
// 你目前是：php -S localhost:8000 -t public  → 網站根目錄是 api/public
// 所以公開網址必須指到「public 下的路徑」，用 ngrok 的 https 網址
// 強制使用目前 ngrok 網址，避免舊的環境變數殘留
if (!defined('SITE_BASE_URL')) define('SITE_BASE_URL', 'https://484d7ce92c29.ngrok-free.app');

// 方便在 ecpay_create.php 直接引用
if (!defined('RETURN_URL')) define('RETURN_URL', SITE_BASE_URL . '/payment/ecpay_return.php');  // 後端 S2S（POST）
if (!defined('RESULT_URL')) define('RESULT_URL', SITE_BASE_URL . '/payment/ecpay_result.php');  // 使用者導回頁
if (!defined('BACK_URL'))   define('BACK_URL',   SITE_BASE_URL . '/');                          // 收銀台「返回商店」
