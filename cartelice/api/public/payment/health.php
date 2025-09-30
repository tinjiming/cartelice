<?php
// Simple health check for ECPay callback URLs (no secrets exposed)
require_once __DIR__ . '/../../payment/ecpay_config.php';
header('Content-Type: text/plain; charset=utf-8');

$host = $_SERVER['HTTP_HOST'] ?? '';
$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$currentBase = $https . '://' . $host;

echo "CONFIG  SITE_BASE_URL = " . SITE_BASE_URL . "\n";
echo "RUNTIME currentHost  = " . $currentBase . "\n\n";

echo "RETURN_URL = " . RETURN_URL . "\n";
echo "RESULT_URL = " . RESULT_URL . "\n";
echo "BACK_URL   = " . BACK_URL   . "\n\n";

// File existence (server-side mapping only)
$map = [
  'public/payment/ecpay_return.php' => __DIR__ . '/ecpay_return.php',
  'public/payment/ecpay_result.php' => __DIR__ . '/ecpay_result.php',
  'api/payment/ecpay_return.php'    => dirname(__DIR__,2) . '/payment/ecpay_return.php',
  'api/payment/ecpay_result.php'    => dirname(__DIR__,2) . '/payment/ecpay_result.php',
];
foreach ($map as $label => $path) {
  echo sprintf("%-34s : %s\n", $label, file_exists($path) ? 'OK' : 'MISSING');
}

// Try file_get_contents to our own RESULT_URL as basic reachability (won't work if disallowed by host)
$canReach = @file_get_contents(RESULT_URL) !== false ? 'OK' : 'NG';
echo "\nself-fetch RESULT_URL: " . $canReach . "\n";

echo "PHP SAPI: ".php_sapi_name()."\n";
echo "Now: ".date('Y-m-d H:i:s')."\n";
