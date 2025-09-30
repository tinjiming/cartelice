<?php
// admin_tickets_summary.php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: http://localhost:8888');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: GET, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
  http_response_code(200);
  exit;
}

session_start();

/** ===== 簡易權限：必須是餐廳登入角色 ===== */
if (empty($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'restaurant') {
  http_response_code(401);
  echo json_encode(['ok' => false, 'message' => '未授權（請以餐廳角色登入）'], JSON_UNESCAPED_UNICODE);
  exit;
}

/** ===== 資料庫連線 ===== */
$host = '172.17.79.201';
$user = 'root';
$pass = '';
$dbname = 'cartelice';
$mysqli = new mysqli($host, $user, $pass, $dbname);
if ($mysqli->connect_errno) {
  http_response_code(500);
  echo json_encode(['ok' => false, 'message' => '資料庫連線失敗'], JSON_UNESCAPED_UNICODE);
  exit;
}
$mysqli->set_charset('utf8mb4');

/** ===== 取得該管理者可管理的餐廳 ID ===== */
function getRestaurantIdForUser($mysqli, $userId) {
    // 方案 1：如果 users 表有 restaurant_id 欄位
    $sql1 = "SELECT restaurant_id FROM users WHERE user_id = ? AND role = 'restaurant'";
    $stmt1 = $mysqli->prepare($sql1);
    if ($stmt1) {
        $stmt1->bind_param('i', $userId);
        $stmt1->execute();
        $result1 = $stmt1->get_result()->fetch_assoc();
        $stmt1->close();
        
        if ($result1 && !empty($result1['restaurant_id'])) {
            return $result1['restaurant_id'];
        }
    }
    
    // 方案 2：如果使用 restaurant_managers 表
    $sql2 = "SELECT restaurant_id FROM restaurant_managers WHERE user_id = ? LIMIT 1";
    $stmt2 = $mysqli->prepare($sql2);
    if ($stmt2) {
        $stmt2->bind_param('i', $userId);
        $stmt2->execute();
        $result2 = $stmt2->get_result()->fetch_assoc();
        $stmt2->close();
        
        if ($result2 && !empty($result2['restaurant_id'])) {
            return $result2['restaurant_id'];
        }
    }
    
    // 方案 3：根據 email 規則推算（臨時方案）
    $sql3 = "SELECT email FROM users WHERE user_id = ?";
    $stmt3 = $mysqli->prepare($sql3);
    if ($stmt3) {
        $stmt3->bind_param('i', $userId);
        $stmt3->execute();
        $result3 = $stmt3->get_result()->fetch_assoc();
        $stmt3->close();
        
        if ($result3) {
            $email = $result3['email'];
            // 根據 email 規則推算餐廳 ID
            if (strpos($email, 'restaurant1@') !== false || strpos($email, 'rest1@') !== false) {
                return 1;
            } elseif (strpos($email, 'restaurant2@') !== false || strpos($email, 'rest2@') !== false) {
                return 2;
            } elseif (strpos($email, 'restaurant3@') !== false || strpos($email, 'rest3@') !== false) {
                return 3;
            }
        }
    }
    
    return null;
}

$user_id = $_SESSION['user_id'];
$restaurant_id = getRestaurantIdForUser($mysqli, $user_id);

if (!$restaurant_id) {
    http_response_code(403);
    echo json_encode(['ok' => false, 'message' => '找不到您管理的餐廳，請聯繫系統管理員'], JSON_UNESCAPED_UNICODE);
    exit;
}

/** ===== 取得餐廳基本資訊 ===== */
$restaurant_info = null;
$sql_restaurant = "SELECT restaurant_id, name, address, cuisine_type FROM restaurants WHERE restaurant_id = ?";
$stmt_restaurant = $mysqli->prepare($sql_restaurant);
$stmt_restaurant->bind_param('i', $restaurant_id);
$stmt_restaurant->execute();
$restaurant_result = $stmt_restaurant->get_result()->fetch_assoc();
$stmt_restaurant->close();

if ($restaurant_result) {
    $restaurant_info = [
        'id' => $restaurant_result['restaurant_id'],
        'name' => $restaurant_result['name'],
        'address' => $restaurant_result['address'],
        'cuisine_type' => $restaurant_result['cuisine_type']
    ];
}

/** ===== 1) summary：總覽 ===== */
$summary = [
  'purchased_count' => 0,
  'used_count'      => 0,
  'unique_buyers'   => 0,
  'last_purchase_at'=> null,
  'last_used_at'    => null,
  'used_today_count'=> 0,
  'used_lunch_count'=> 0,
  'used_dinner_count'=> 0,
];

$sql1 = "SELECT 
           COUNT(*) AS purchased_count,
           SUM(CASE WHEN used_at IS NOT NULL AND used_at <> '0000-00-00 00:00:00' THEN 1 ELSE 0 END) AS used_count,
           COUNT(DISTINCT user_id) AS unique_buyers,
           MAX(purchased_at) AS last_purchase_at,
           MAX(CASE WHEN used_at IS NOT NULL AND used_at <> '0000-00-00 00:00:00' THEN used_at END) AS last_used_at
         FROM tickets
         WHERE restaurant_id = ?";
$stmt1 = $mysqli->prepare($sql1);
$stmt1->bind_param('i', $restaurant_id);
$stmt1->execute();
$res1 = $stmt1->get_result()->fetch_assoc();
$stmt1->close();
if ($res1) {
  $summary['purchased_count'] = (int)$res1['purchased_count'];
  $summary['used_count'] = (int)$res1['used_count'];
  $summary['unique_buyers'] = (int)$res1['unique_buyers'];
  $summary['last_purchase_at'] = $res1['last_purchase_at'];
  $summary['last_used_at'] = $res1['last_used_at'];
}

// 新增：今天總共使用張數
$today = date('Y-m-d');
$sql_today = "SELECT COUNT(*) AS used_today_count FROM tickets WHERE restaurant_id = ? AND used_at IS NOT NULL AND used_at <> '0000-00-00 00:00:00' AND DATE(used_at) = ?";
$stmt_today = $mysqli->prepare($sql_today);
$stmt_today->bind_param('is', $restaurant_id, $today);
$stmt_today->execute();
$res_today = $stmt_today->get_result()->fetch_assoc();
$stmt_today->close();
if ($res_today) {
  $summary['used_today_count'] = (int)$res_today['used_today_count'];
}

// 新增：午餐時段使用張數（12:00-15:00）
$sql_lunch = "SELECT COUNT(*) AS used_lunch_count FROM tickets WHERE restaurant_id = ? AND used_at IS NOT NULL AND used_at <> '0000-00-00 00:00:00' AND DATE(used_at) = ? AND TIME(used_at) >= '12:00:00' AND TIME(used_at) < '15:00:00'";
$stmt_lunch = $mysqli->prepare($sql_lunch);
$stmt_lunch->bind_param('is', $restaurant_id, $today);
$stmt_lunch->execute();
$res_lunch = $stmt_lunch->get_result()->fetch_assoc();
$stmt_lunch->close();
if ($res_lunch) {
  $summary['used_lunch_count'] = (int)$res_lunch['used_lunch_count'];
}

// 新增：晚餐時段使用張數（17:00-21:30）
$sql_dinner = "SELECT COUNT(*) AS used_dinner_count FROM tickets WHERE restaurant_id = ? AND used_at IS NOT NULL AND used_at <> '0000-00-00 00:00:00' AND DATE(used_at) = ? AND TIME(used_at) >= '17:00:00' AND TIME(used_at) <= '21:30:00'";
$stmt_dinner = $mysqli->prepare($sql_dinner);
$stmt_dinner->bind_param('is', $restaurant_id, $today);
$stmt_dinner->execute();
$res_dinner = $stmt_dinner->get_result()->fetch_assoc();
$stmt_dinner->close();
if ($res_dinner) {
  $summary['used_dinner_count'] = (int)$res_dinner['used_dinner_count'];
}

/** ===== 2) users：每位顧客統計 ===== */
$users = [];
$sql2 = "SELECT 
           u.user_id,
           u.username,
           COUNT(*) AS purchased_count,
           SUM(CASE WHEN t.used_at IS NOT NULL AND t.used_at <> '0000-00-00 00:00:00' THEN 1 ELSE 0 END) AS used_count,
           MIN(t.purchased_at) AS first_purchase_at,
           MAX(t.purchased_at) AS last_purchase_at,
           MIN(CASE WHEN t.used_at IS NOT NULL AND t.used_at <> '0000-00-00 00:00:00' THEN t.used_at END) AS first_used_at,
           MAX(CASE WHEN t.used_at IS NOT NULL AND t.used_at <> '0000-00-00 00:00:00' THEN t.used_at END) AS last_used_at
         FROM tickets t
         JOIN users u ON u.user_id = t.user_id
         WHERE t.restaurant_id = ?
         GROUP BY u.user_id, u.username
         ORDER BY last_purchase_at DESC";
$stmt2 = $mysqli->prepare($sql2);
$stmt2->bind_param('i', $restaurant_id);
$stmt2->execute();
$res2 = $stmt2->get_result();
while ($row = $res2->fetch_assoc()) {
  $users[] = [
    'user_id'          => (int)$row['user_id'],
    'username'         => $row['username'],
    'purchased_count'  => (int)$row['purchased_count'],
    'used_count'       => (int)$row['used_count'],
    'first_purchase_at'=> $row['first_purchase_at'],
    'last_purchase_at' => $row['last_purchase_at'],
    'first_used_at'    => $row['first_used_at'],
    'last_used_at'     => $row['last_used_at'],
  ];
}
$stmt2->close();

/** ===== 3) timeline：按日期彙總（可做趨勢） ===== */
$timeline = [];
$sql3 = "SELECT 
           DATE(purchased_at) AS d,
           COUNT(*) AS purchased_count,
           SUM(CASE WHEN used_at IS NOT NULL AND used_at <> '0000-00-00 00:00:00' THEN 1 ELSE 0 END) AS used_count
         FROM tickets
         WHERE restaurant_id = ?
         GROUP BY DATE(purchased_at)
         ORDER BY d ASC";
$stmt3 = $mysqli->prepare($sql3);
$stmt3->bind_param('i', $restaurant_id);
$stmt3->execute();
$res3 = $stmt3->get_result();
while ($row = $res3->fetch_assoc()) {
  $timeline[] = [
    'date'            => $row['d'],
    'purchased_count' => (int)$row['purchased_count'],
    'used_count'      => (int)$row['used_count'],
  ];
}
$stmt3->close();

$mysqli->close();

echo json_encode([
  'ok' => true,
  'restaurant_id' => $restaurant_id,
  'restaurant_info' => $restaurant_info,
  'summary' => $summary,
  'users' => $users,
  'timeline' => $timeline,
], JSON_UNESCAPED_UNICODE);