<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: http://localhost:8888');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

session_start();

/* ======== 調整這裡以符合你的連線設定 ======== */
$DB_HOST = getenv('DB_HOST') ?: '127.0.0.1';
$DB_NAME = getenv('DB_NAME') ?: 'cartelice';
$DB_USER = getenv('DB_USER') ?: 'root';
$DB_PASS = getenv('DB_PASS') ?: '';
$DB_CHARSET = 'utf8mb4';
/* =========================================== */

function pdo()
{
    global $DB_HOST, $DB_NAME, $DB_USER, $DB_PASS, $DB_CHARSET;
    static $pdo = null;
    if ($pdo === null) {
        $dsn = "mysql:host=$DB_HOST;dbname=$DB_NAME;charset=$DB_CHARSET";
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ];
        $pdo = new PDO($dsn, $DB_USER, $DB_PASS, $options);
    }
    return $pdo;
}

function json_error($message, $code = 400, $extra = [])
{
    http_response_code($code);
    echo json_encode(array_merge(['status' => 'error', 'message' => $message], $extra), JSON_UNESCAPED_UNICODE);
    exit;
}

function json_ok($data = [], $extra = [])
{
    echo json_encode(array_merge(['status' => 'success', 'data' => $data], $extra), JSON_UNESCAPED_UNICODE);
    exit;
}

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);
if (!is_array($data)) $data = [];

/* ================== 刪除：用餐廳名稱 ================== */
if (isset($data['action']) && $data['action'] === 'delete_by_name') {
    $name = trim($data['name'] ?? '');
    if ($name === '') json_error('請提供要刪除的餐廳名稱');

    try {
        $db = pdo();
        $db->beginTransaction();

        // 先鎖定找到的餐廳
        $stmt = $db->prepare("SELECT restaurant_id, name FROM restaurants WHERE name = ? FOR UPDATE");
        $stmt->execute([$name]);
        $row = $stmt->fetch();
        if (!$row) {
            $db->rollBack();
            json_error('找不到該餐廳名稱：' . $name);
        }
        $rid = (int)$row['restaurant_id'];

        // 依序刪除相依資料（若你的外鍵有 ON DELETE CASCADE，以下可重複執行不會有副作用）
        $possiblyRelated = [
            "DELETE FROM restaurant_images WHERE restaurant_id = ?",
            "DELETE FROM reviews WHERE restaurant_id = ?",
            "DELETE FROM favorites WHERE restaurant_id = ?",
            "DELETE FROM tickets WHERE restaurant_id = ?"
        ];
        foreach ($possiblyRelated as $sql) {
            try {
                $stmt = $db->prepare($sql);
                $stmt->execute([$rid]);
            } catch (Throwable $e) {
                // 資料表不存在或其他錯誤時，略過但不影響整體刪除
            }
        }

        // 刪除對應後台帳號（role=restaurant）
        try {
            $stmt = $db->prepare("DELETE FROM users WHERE role = 'restaurant' AND (restaurant_id = ? OR username = ?)");
            $stmt->execute([$rid, $name]);
        } catch (Throwable $e) {
            // 若 users 結構不同，請依實際欄位調整
        }

        // 刪除餐廳本體
        $stmt = $db->prepare("DELETE FROM restaurants WHERE restaurant_id = ?");
        $stmt->execute([$rid]);

        $db->commit();
        json_ok(['deleted_name' => $name], ['deleted_restaurant_id' => $rid]);
    } catch (Throwable $e) {
        if (pdo()->inTransaction()) pdo()->rollBack();
        json_error('刪除失敗：' . $e->getMessage(), 500);
    }
}

/* ================== 新增：相容原有前端 ================== */
// 沒有 action 時，視為新增
$name = trim($data['name'] ?? '');
$star = trim($data['star'] ?? '');
$address = trim($data['address'] ?? '');
$cuisine_type = trim($data['cuisine_type'] ?? ''); // 前端會 join 成字串
$official_website = trim($data['official_website'] ?? '');
$booking_url = trim($data['booking_url'] ?? '');
$external_link = trim($data['external_link'] ?? '');
$description = trim($data['description'] ?? '');
$images = $data['images'] ?? []; // base64 陣列
$email = trim($data['email'] ?? '');
$password = trim($data['password'] ?? '');
$latitude = trim($data['latitude'] ?? '');
$longitude = trim($data['longitude'] ?? '');

if ($name === '' || $star === '' || $address === '' || $cuisine_type === '' || empty($images) || $email === '' || $password === '' || $latitude === '' || $longitude === '') {
    json_error('欄位不完整，請確認必填欄位');
}

try {
    $db = pdo();
    $db->beginTransaction();

    // 檢查名稱重複
    $stmt = $db->prepare("SELECT 1 FROM restaurants WHERE name = ?");
    $stmt->execute([$name]);
    if ($stmt->fetch()) {
        $db->rollBack();
        json_error('餐廳名稱已存在');
    }

    $starMap = [
        '必比登' => 0,
        '一星' => 1,
        '二星' => 2,
        '三星' => 3
    ];

    if (isset($starMap[$star])) {
        $star = $starMap[$star];
    } elseif (!is_numeric($star)) {
        json_error("星級必須是數字 (0–3)，目前收到：$star");
    }

    // 新增餐廳
    $stmt = $db->prepare("INSERT INTO restaurants (name, star, address, latitude, longitude, cuisine_type, official_website, booking_url, external_link, description, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())");
    $stmt->execute([$name, $star, $address, $latitude, $longitude, $cuisine_type, $official_website, $booking_url, $external_link, $description]);
    $rid = (int)$db->lastInsertId();

    // 新增圖片（只允許 png/jpeg，base64 轉 BLOB，檢查格式與大小）
    $imageBlobs = [];
    foreach ($images as $idx => $base64) {
        if (!preg_match('/^data:image\/(\w+);base64,/', $base64, $type)) {
            $db->rollBack();
            json_error("第 " . ($idx + 1) . " 張圖片格式不正確");
        }
        $ext = strtolower($type[1]);
        if (!in_array($ext, ['jpeg', 'jpg', 'png'])) {
            $db->rollBack();
            json_error("第 " . ($idx + 1) . " 張圖片格式不支援，僅支援 JPG/PNG");
        }
        $base64Data = substr($base64, strpos($base64, ',') + 1);
        $decoded = base64_decode($base64Data);
        if ($decoded === false) {
            $db->rollBack();
            json_error("第 " . ($idx + 1) . " 張圖片 base64 解碼失敗");
        }
        if (strlen($decoded) > 16 * 1024 * 1024) {
            $db->rollBack();
            json_error("第 " . ($idx + 1) . " 張圖片檔案過大，請壓縮後再上傳");
        }
        $imageBlobs[] = $decoded;
    }
    $stmtImg = $db->prepare("INSERT INTO restaurant_images (restaurant_id, image_data) VALUES (?, ?)");
    foreach ($imageBlobs as $imageBlob) {
        $stmtImg->bindParam(1, $rid, PDO::PARAM_INT);
        $stmtImg->bindParam(2, $imageBlob, PDO::PARAM_LOB);
        $stmtImg->execute();
    }

    // 建立餐廳後台帳號（依你的規格：users.email 放帳號字串、username=餐廳名稱、role='restaurant'、restaurant_id 對應）
    $hashedPassword = password_hash($password, PASSWORD_DEFAULT);
    $stmtUser = $db->prepare("INSERT INTO users (email, username, password, role, restaurant_id, created_at) VALUES (?, ?, ?, 'restaurant', ?, NOW())");
    $stmtUser->execute([$email, $name, $hashedPassword, $rid]); // 密碼已雜湊

    $db->commit();

    json_ok(
        [
            'restaurant_id' => $rid,
            'name' => $name,
            'star' => $star,
            'latitude' => $latitude,
            'longitude' => $longitude
        ],
        ['restaurant_id' => $rid]
    );
} catch (Throwable $e) {
    if (pdo()->inTransaction()) pdo()->rollBack();
    json_error('新增失敗：' . $e->getMessage(), 500);
}
