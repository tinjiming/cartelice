<?php
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');

function json_out($ok, $data=null, $message='') {
  echo json_encode($data !== null ? $data : ['ok'=>$ok,'message'=>$message], JSON_UNESCAPED_UNICODE);
  exit;
}

/* --- 0) 取得查詢參數並抽城市 --- */
$district = isset($_GET['district']) ? trim((string)$_GET['district']) : '';
function extract_city(string $s): ?string {
  if ($s === '') return null;
  // 明確比對台灣常見城市/縣（最穩）
  $pattern = '/(台北市|新北市|桃園市|台中市|台南市|高雄市|基隆市|新竹市|嘉義市|新竹縣|苗栗縣|彰化縣|南投縣|雲林縣|嘉義縣|屏東縣|宜蘭縣|花蓮縣|台東縣|澎湖縣|金門縣|連江縣)/u';
  if (preg_match($pattern, $s, $m)) return $m[1];
  // 後備：抓到第一個「市/縣」為止
  if (preg_match('/^(.+?[市縣])/', $s, $m)) return $m[1];
  return null;
}
$city = extract_city($district);

/* --- 1) DB 連線（依你實際環境調整） --- */
try {
  $pdo = new PDO(
    'mysql:host=127.0.0.1;dbname=cartelice;charset=utf8mb4',
    'root', '', // <- 改成你的帳密
    [
      PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
      PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]
  );
} catch (Throwable $e) {
  http_response_code(500);
  json_out(false, null, 'DB connect fail: '.$e->getMessage());
}

/* --- 2) 查詢 --- */
try {
  if ($city) {
    $sql = "
      SELECT n.id,
             n.title,
             n.image_url AS img,
             n.link_url,
             n.summary,
             :city AS location,
             n.update_time
      FROM news n
      JOIN news_city nc ON nc.news_id = n.id
      WHERE nc.city = :city
      GROUP BY n.id
      ORDER BY n.update_time DESC, n.id DESC
      LIMIT 4
    ";
    $stmt = $pdo->prepare($sql);
    $stmt->execute([':city' => $city]);
  } else {
    $sql = "
      SELECT n.id,
             n.title,
             n.image_url AS img,
             n.link_url,
             n.summary,
             '' AS location,
             n.update_time
      FROM news n
      ORDER BY n.update_time DESC, n.id DESC
      LIMIT 4
    ";
    $stmt = $pdo->query($sql);
  }

  $rows = $stmt->fetchAll() ?: [];
  // 與前端欄位對齊（保險起見）
  $out = array_map(function($r){
    return [
      'id'       => (int)$r['id'],
      'title'    => (string)($r['title'] ?? ''),
      'img'      => (string)($r['img'] ?? ''),
      'summary'  => (string)($r['summary'] ?? ''),
      'location' => (string)($r['location'] ?? ''),
      'link_url' => (string)($r['link_url'] ?? '#'),
    ];
  }, $rows);

  echo json_encode($out, JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
  http_response_code(500);
  json_out(false, null, 'Query fail: '.$e->getMessage());
}
