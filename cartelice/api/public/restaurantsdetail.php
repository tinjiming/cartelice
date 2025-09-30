<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
if ($id <= 0 && !empty($_SERVER['PATH_INFO'])) {
  $parts = array_values(array_filter(explode('/', $_SERVER['PATH_INFO'])));
  if ($parts) { $maybe = (int)end($parts); if ($maybe > 0) $id = $maybe; }
}
if ($id <= 0) { http_response_code(400); echo json_encode(['error'=>true,'message'=>'Missing or invalid id']); exit; }

try {
  $pdo = new PDO(
    'mysql:host=172.17.79.201;dbname=cartelice;charset=utf8mb4',
    'root','',
    [ PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC ]
  );

  // 依你的 schema：restaurant_id / star / cuisine_type / official_website / booking_url / external_link
  $sql = "
    SELECT
      r.restaurant_id,
      r.name,
      r.star,
      r.address,
      r.latitude, r.longitude,
      r.cuisine_type,
      r.official_website,
      r.booking_url,
      r.external_link,
      r.description,
      r.is_bib,
      r.created_at, r.updated_at
    FROM restaurants r
    WHERE r.restaurant_id = :id
    LIMIT 1
  ";
  $stmt = $pdo->prepare($sql);
  $stmt->execute([':id'=>$id]);
  $row = $stmt->fetch();

  if (!$row) {
    http_response_code(404);
    echo json_encode(['error'=>true,'message'=>'Restaurant not found']);
    exit;
  }

  // 新增：查詢三張圖片
  $imgSql = "
    SELECT image_id
    FROM restaurant_images
    WHERE restaurant_id = :id
    ORDER BY image_id ASC
    LIMIT 3
  ";
  $imgStmt = $pdo->prepare($imgSql);
  $imgStmt->execute([':id'=>$id]);
  $imgRows = $imgStmt->fetchAll();
  $images = [];
  foreach ($imgRows as $img) {
    $images[] = '/api/images.php?id=' . $img['image_id'];
  }

  // 正規化成前端的結構
  $item = [
    'id'           => (int)$row['restaurant_id'],
    'name'         => $row['name'],
    'stars'        => (int)$row['star'],                 // star -> stars
    'address'      => $row['address'],
    'lat'          => $row['latitude'],
    'lng'          => $row['longitude'],
    'cuisine'      => $row['cuisine_type'],
    'description'  => $row['description'],
    'website'      => $row['official_website'],          // 官網
    'booking_link' => $row['booking_url'],               // 訂位
    'map_link'     => $row['external_link'],             // 你目前 schema 沒 map_link，用 external_link 代
    'is_bib'       => (int)$row['is_bib'],
    'images'       => $images, // 改為三張圖片
    'created_at'   => $row['created_at'],
    'updated_at'   => $row['updated_at'],
  ];

  echo json_encode(['item'=>$item], JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);

} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['error'=>true,'message'=>$e->getMessage()]);
}
