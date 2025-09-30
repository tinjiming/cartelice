<?php
declare(strict_types=1);

/**
 * 出圖端點：
 * - /api/images.php?id=123
 * - /api/images.php?restaurant_id=1            (第 1 張)
 * - /api/images.php?restaurant_id=1&idx=1      (第 2 張, 0-based)
 */

ini_set('display_errors', '0');
ini_set('log_errors', '1');
header('Access-Control-Allow-Origin: *');

$DB_HOST = '172.17.79.201';
$DB_NAME = 'cartelice';
$DB_USER = 'root';
$DB_PASS = '';

try {
  $pdo = new PDO(
    "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
    $DB_USER,
    $DB_PASS,
    [
      PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
      PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
      // 讀大 BLOB 比較穩
      PDO::MYSQL_ATTR_USE_BUFFERED_QUERY => false,
    ]
  );
} catch (Throwable $e) {
  http_response_code(500);
  header('Content-Type: text/plain; charset=utf-8');
  echo 'DB connect fail';
  exit;
}

$imageId = isset($_GET['id']) ? (int)$_GET['id'] : 0;
$rid     = isset($_GET['restaurant_id']) ? (int)$_GET['restaurant_id'] : 0;
$idx     = max(0, (int)($_GET['idx'] ?? 0));

try {
  if ($imageId > 0) {
    $sql = "SELECT image_data FROM restaurant_images WHERE image_id = ? LIMIT 1";
    $stmt = $pdo->prepare($sql);
    $stmt->execute([$imageId]);
  } elseif ($rid > 0) {
    $sql = "SELECT image_data
            FROM restaurant_images
            WHERE restaurant_id = ?
            ORDER BY image_id
            LIMIT 1 OFFSET ?";
    $stmt = $pdo->prepare($sql);
    $stmt->bindValue(1, $rid, PDO::PARAM_INT);
    $stmt->bindValue(2, $idx, PDO::PARAM_INT);
    $stmt->execute();
  } else {
    returnNotFound();
  }

  $row = $stmt->fetch();
  if (!$row || empty($row['image_data'])) {
    returnNotFound();
  }

  $blob = $row['image_data'];

  // 猜 MIME
  $mime = 'image/jpeg';
  if (function_exists('finfo_buffer')) {
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $detected = $finfo->buffer($blob);
    if ($detected) $mime = $detected;
  }

  // ETag / 304
  $etag = '"'.sha1($blob).'"';
  if (isset($_SERVER['HTTP_IF_NONE_MATCH']) && trim($_SERVER['HTTP_IF_NONE_MATCH']) === $etag) {
    header('HTTP/1.1 304 Not Modified');
    exit;
  }

  // 避免任何殘留輸出
  if (function_exists('ob_get_length') && ob_get_length()) { @ob_end_clean(); }
  header('Content-Type: '.$mime);
  header('Content-Length: '.strlen($blob));
  header('Cache-Control: public, max-age=31536000, immutable');
  header('ETag: '.$etag);

  echo $blob;
  exit;

} catch (Throwable $e) {
  returnNotFound();
}

function returnNotFound(): void {
  http_response_code(404);
  header('Content-Type: image/png');
  // 1x1 灰色 PNG
  $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=');
  echo $png;
  exit;
}
