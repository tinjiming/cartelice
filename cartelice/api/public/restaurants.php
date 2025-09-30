<?php
declare(strict_types=1); // 嚴格型別
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *'); // 允許跨來源（展示用）

/* ---------- DB 連線 ---------- */
$DB_HOST = '172.17.79.201';
$DB_NAME = 'cartelice';
$DB_USER = 'root';
$DB_PASS = '';

try {
  // 建立 PDO
  $pdo = new PDO(
    "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
    $DB_USER,
    $DB_PASS,
    [
      PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
      PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]
  );
} catch (Throwable $e) {
  http_response_code(500);
  echo json_encode(['error'=>true,'message'=>'DB connect fail','detail'=>$e->getMessage()], JSON_UNESCAPED_UNICODE);
  exit;
}

// 將字串轉整數並限制區間
function as_int(string $v, int $def, int $min=1, int $max=PHP_INT_MAX): int {
  $n = (int)($v === '' ? $def : $v);
  return max($min, min($max, $n));
}

// 解析逗號分隔字串為陣列
function csv_to_list(string $s): array {
  if ($s === '') return [];
  $arr = array_map('trim', explode(',', $s));
  return array_values(array_filter($arr, fn($x) => $x !== ''));
}

/* ---------- params ---------- */
$page   = as_int($_GET['page']  ?? '1', 1, 1, 1000000);
$limit  = as_int($_GET['limit'] ?? '6', 6, 1, 100);
$offset = ($page - 1) * $limit;

$q       = trim((string)($_GET['q'] ?? ''));       // 關鍵字
$sort    = trim((string)($_GET['sort'] ?? ''));    // 排序 hot
$awards  = csv_to_list((string)($_GET['awards']  ?? '')); // 獎項條件
$cuisRaw = csv_to_list((string)($_GET['cuisine'] ?? '')); // 菜系（中文）
$cities  = csv_to_list((string)($_GET['city']    ?? '')); // 城市（英文）

/* ---------- 菜系同義詞（中文維持） ---------- */
$cuisineSynonyms = [
  '台灣菜'   => ['台灣菜','臺灣菜','台菜','台灣料理','臺灣料理'],
  '日本菜'   => ['日本菜','日式','日料','日本料理'],
  '法國菜'   => ['法國菜','法式','時尚法菜','現代法式','現代法菜','現代法國菜'],
  '義大利菜' => ['義大利菜','義式','義大利料理'],
  '粵菜'     => ['粵菜','廣東菜','廣東料理'],
  '小吃'     => ['小吃','風味小吃','台灣小吃','臺灣小吃','街頭小吃'],
  '創新菜'   => ['創新菜','創新料理','創意料理','現代料理','新派'],
];
$wantCuisine = [];
foreach ($cuisRaw as $c) {
  if (isset($cuisineSynonyms[$c])) $wantCuisine = array_merge($wantCuisine, $cuisineSynonyms[$c]);
  else $wantCuisine[] = $c;
}

/* ---------- 英→中（地址 LIKE 用） ---------- */
$cityLike = [
  'Taipei'    => ['台北','臺北'],
  'Taichung'  => ['台中','臺中'],
  'Tainan'    => ['台南','臺南'],
  'Kaohsiung' => ['高雄'],
];

/* ---------- WHERE ---------- */
$where  = [];
$params = [];

// 判斷是否只回傳 active 餐廳
$activeOnly = true; // 預設給使用者端
if (isset($_GET['admin']) && $_GET['admin'] == '1') {
    $activeOnly = false; // 後台管理不限制
}

if ($activeOnly) {
    $where[] = 'r.is_active=1';
}

if ($q !== '') {
  $where[] = '(r.name LIKE ? OR r.address LIKE ? OR r.cuisine_type LIKE ?)';
  $kw = '%'.$q.'%';
  array_push($params, $kw, $kw, $kw);
}

/* === 獎項（核心修正）==========================
 * 支援：
 *   - 數字星等：'1','2','3'
 *   - 'michelin'（代表 1/2/3 任一）
 *   - 'bib'     （DB慣例：star=0；若有 is_bib=1 也涵蓋）
 *   - 'selected'（無星且非必比登）
 * 規則：多個獎項以「OR 聯集」組合
 * =========================================== */
$awardsAny = [];

// 1) 星等：明確的數字
$starOnly = array_values(array_intersect($awards, ['1','2','3']));
if ($starOnly) {
  $ph = implode(',', array_fill(0, count($starOnly), '?'));
  $awardsAny[] = "COALESCE(r.star,0) IN ($ph)";
  foreach ($starOnly as $s) $params[] = (int)$s;
}

// 2) 星等：若傳來 'michelin' 代表 (1,2,3)
$hasMichelinWord = false;
foreach ($awards as $a) {
  if (strtolower($a) === 'michelin' || strtolower($a) === 'micheline' || strtolower($a) === 'star' || strtolower($a) === 'stars') {
    $hasMichelinWord = true; break;
  }
}
if ($hasMichelinWord && !$starOnly) {
  // 僅當沒指定具體 1/2/3 才補 (1,2,3)，避免重複 placeholders
  $awardsAny[] = "COALESCE(r.star,0) IN (1,2,3)";
}

// 3) Bib Gourmand：以 (is_bib=1 OR star=0) 相容兩種標記
if (in_array('bib', $awards, true)) {
  $awardsAny[] = '(COALESCE(r.is_bib,0)=1 OR COALESCE(r.star,0)=0)';
}

// 4) 精選：無星且非必比登
if (in_array('selected', $awards, true)) {
  $awardsAny[] = '(COALESCE(r.star,0)=0 AND COALESCE(r.is_bib,0)=0)';
}

// 有選任何獎項時，把它們用 OR 包起來
if ($awardsAny) {
  $where[] = '(' . implode(' OR ', $awardsAny) . ')';
}

// 菜系
if ($wantCuisine) {
  $where[] = 'r.cuisine_type IN ('.implode(',', array_fill(0,count($wantCuisine),'?')).')';
  foreach ($wantCuisine as $c) $params[] = $c;
}

// 城市（英文 → 中文地名 LIKE）
if ($cities) {
  $likes = [];
  foreach ($cities as $en) {
    if (isset($cityLike[$en])) {
      foreach ($cityLike[$en] as $zh) {
        $likes[] = 'r.address LIKE ?';
        $params[] = '%'.$zh.'%';
      }
    }
  }
  if ($likes) $where[] = '('.implode(' OR ', $likes).')';
}
$idsRaw  = (string)($_GET['ids'] ?? '');
$idsList = array_values(array_unique(array_filter(
  array_map('intval', explode(',', $idsRaw)),
  fn($n) => $n > 0
)));

if ($idsList) {
  // WHERE r.restaurant_id IN (?,?,...)
  $where[] = 'r.restaurant_id IN (' . implode(',', array_fill(0, count($idsList), '?')) . ')';
  foreach ($idsList as $n) $params[] = $n;
}

$sqlWhere = $where ? ('WHERE '.implode(' AND ', $where)) : '';

/* ---------- 排序 ---------- */
$orderSql = 'ORDER BY COALESCE(r.star,0) DESC, r.restaurant_id DESC';
if ($sort === 'hot') {
  $orderSql = 'ORDER BY rv.view_count DESC, COALESCE(r.star,0) DESC, r.restaurant_id DESC';
}
// 如果指定了 ids，讓回傳順序與 ids 一致（再接上原本排序）
if (!empty($idsList)) {
  $orderSql = 'ORDER BY FIELD(r.restaurant_id,' . implode(',', $idsList) . '), '
            . preg_replace('/^ORDER BY\s*/i', '', $orderSql);
}

/* ---------- total ---------- */
try {
  $cntSql = "SELECT COUNT(*) FROM restaurants r $sqlWhere";
  $stmtCnt = $pdo->prepare($cntSql);
  $i=1; foreach ($params as $v) $stmtCnt->bindValue($i++, $v);
  $stmtCnt->execute();
  $total = (int)$stmtCnt->fetchColumn();
} catch (Throwable $e) {
  echo json_encode(['error'=>true,'message'=>'count fail','detail'=>$e->getMessage()], JSON_UNESCAPED_UNICODE);
  exit;
}

/* ---------- 主查詢（含 views 與第一張圖片） ---------- */
$sql = "
  SELECT
    r.restaurant_id AS id,
    r.address AS address,
    r.name AS name,
    CASE
      WHEN r.address LIKE '%台北%' OR r.address LIKE '%臺北%' THEN 'Taipei'
      WHEN r.address LIKE '%台中%' OR r.address LIKE '%臺中%' THEN 'Taichung'
      WHEN r.address LIKE '%台南%' OR r.address LIKE '%臺南%' THEN 'Tainan'
      WHEN r.address LIKE '%高雄%' THEN 'Kaohsiung'
      ELSE ''
    END AS city,
    COALESCE(r.is_active,1) AS is_active,
    COALESCE(r.cuisine_type, '') AS cuisine,
    COALESCE(r.star,0)          AS star,
    COALESCE(r.is_bib,0)        AS is_bib,
    COALESCE(rv.view_count, 0)  AS views,               -- ★ 直接取累加欄位
    ri.first_image_id           AS image_id,
    (ri.first_image_id IS NOT NULL) AS has_image,
    CASE
      WHEN ri.first_image_id IS NOT NULL
        THEN CONCAT('/api/images.php?id=', ri.first_image_id)
      ELSE ''
    END AS image_url,
    r.latitude                  AS latitude,
    r.longitude                 AS longitude,
    r.is_active AS is_active
  FROM restaurants r
  /* ★ 用 restaurant_views 的累加欄位 view_count */
  LEFT JOIN restaurant_views AS rv
         ON rv.restaurant_id = r.restaurant_id
  /* 你原本的第一張圖片子查詢保留 */
  LEFT JOIN (
    SELECT restaurant_id, MIN(image_id) AS first_image_id
    FROM restaurant_images
    GROUP BY restaurant_id
  ) ri ON ri.restaurant_id = r.restaurant_id
  $sqlWhere
  $orderSql
  LIMIT $limit OFFSET $offset
";

try {
  $stmt = $pdo->prepare($sql);
  $i=1; foreach ($params as $v) $stmt->bindValue($i++, $v);
  $stmt->execute();
  $rows = $stmt->fetchAll() ?: [];
} catch (Throwable $e) {
  echo json_encode(['error'=>true,'message'=>'query fail','detail'=>$e->getMessage()], JSON_UNESCAPED_UNICODE);
  exit;
}

// 輸出查詢結果與總筆數
echo json_encode(['items'=>$rows,'total'=>$total], JSON_UNESCAPED_UNICODE);
