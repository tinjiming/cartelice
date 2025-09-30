<?php
$allowedOrigin = 'http://localhost:8888';
header('Access-Control-Allow-Origin: ' . $allowedOrigin);
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept');
header('Access-Control-Allow-Credentials: true');

// 顯示錯誤（開發用，正式可關閉）
ini_set('display_errors', 1);
error_reporting(E_ALL);

session_start();

// 啟用輸出緩衝，防止錯誤訊息直接輸出干擾 JSON
ob_start();

header('Content-Type: application/json; charset=utf-8');

// 處理預檢 OPTIONS（CORS preflight）
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    ob_end_clean();
    http_response_code(200);
    echo json_encode(['status' => 'ok']);
    exit;
}

// 解析 JSON 和 form-data 參數（類似 auth.php）
$contentType = $_SERVER['CONTENT_TYPE'] ?? '';
$data = $_POST;
if (stripos($contentType, 'application/json') !== false) {
    $raw = file_get_contents('php://input');
    $json = json_decode($raw, true);
    if (json_last_error() === JSON_ERROR_NONE && is_array($json)) {
        foreach ($json as $k => $v) {
            if (!isset($_POST[$k])) {
                $_POST[$k] = $v;
            }
        }
        $data = $json;
    }
}

// 資料庫連線設定（與 auth.php 相同）
$dsn = "mysql:host=172.17.79.201;dbname=cartelice;charset=utf8";
$user = "root";
$pass = "";
$options = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION];

try {
    $pdo = new PDO($dsn, $user, $pass, $options);
} catch (PDOException $e) {
    ob_end_clean();
    echo json_encode(['ok' => false, 'message' => '資料庫連線失敗']);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

// 取得使用者 email（加強檢查）
function getUserEmail($data) {
    // 優先使用前端傳送的 email
    $email = trim($data['email'] ?? $_GET['email'] ?? '');
    
    // 重要：只有前端明確傳送 email 時才使用
    // 不再自動使用 session 中的 email，避免殘留問題
    if ($email === '' || $email === 'null' || $email === 'undefined') {
        return null; // 明確返回 null 而不是空字串
    }
    
    return $email;
}

// 根據 email 取得使用者資訊（加強檢查）
function getUserByEmail($pdo, $email) {
    if (!$email || trim($email) === '') return null;
    
    try {
        $stmt = $pdo->prepare("SELECT user_id, username, email FROM users WHERE email = :email");
        $stmt->execute([':email' => $email]);
        $user = $stmt->fetch(PDO::FETCH_ASSOC);
        
        // 確保回傳的是有效的使用者資料
        if ($user && !empty($user['user_id'])) {
            return $user;
        }
        return null;
    } catch (Exception $e) {
        error_log("getUserByEmail 失敗: " . $e->getMessage());
        return null;
    }
}

// 🔥 添加詳細調試的評論資格檢查函數
function checkReviewEligibility($pdo, $userId, $restaurantId) {
    // 如果沒有有效的 userId 或 restaurantId，直接回傳 false
    if (!$userId || !$restaurantId || $userId <= 0 || $restaurantId <= 0) {
        $debug_info = [
            'step' => 'invalid_params',
            'user_id' => $userId,
            'restaurant_id' => $restaurantId,
            'result' => false
        ];
        error_log("評論資格檢查 - 參數無效: " . json_encode($debug_info));
        return ['eligible' => false, 'debug' => $debug_info];
    }
    
    try {
        // 🔥 詳細的 SQL 查詢和記錄
        $stmt = $pdo->prepare("
            SELECT 
                ticket_id,
                user_id,
                restaurant_id,
                used_at,
                purchased_at,
                CASE 
                    WHEN used_at IS NOT NULL 
                    AND used_at != '0000-00-00 00:00:00' 
                    AND used_at != '' 
                    THEN 1 
                    ELSE 0 
                END as is_used
            FROM tickets 
            WHERE user_id = :user_id 
            AND restaurant_id = :restaurant_id 
        ");
        $stmt->execute([
            ':user_id' => $userId,
            ':restaurant_id' => $restaurantId
        ]);
        $tickets = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        $used_count = 0;
        foreach ($tickets as $ticket) {
            if ($ticket['is_used'] == 1) {
                $used_count++;
            }
        }
        
        $debug_info = [
            'step' => 'query_completed',
            'user_id' => $userId,
            'restaurant_id' => $restaurantId,
            'total_tickets' => count($tickets),
            'used_tickets' => $used_count,
            'tickets_detail' => $tickets,
            'result' => $used_count > 0
        ];
        
        error_log("評論資格檢查詳細結果: " . json_encode($debug_info));
        
        return [
            'eligible' => $used_count > 0, 
            'debug' => $debug_info
        ];
        
    } catch (Exception $e) {
        $debug_info = [
            'step' => 'query_failed',
            'error' => $e->getMessage(),
            'user_id' => $userId,
            'restaurant_id' => $restaurantId,
            'result' => false
        ];
        error_log("評論資格檢查失敗: " . json_encode($debug_info));
        return ['eligible' => false, 'debug' => $debug_info];
    }
}

try {
    if ($method === 'POST') {
        $restaurant_id = trim($data['restaurant_id'] ?? '');
        
        if (!$restaurant_id || !is_numeric($restaurant_id)) {
            throw new Exception('缺少有效的 restaurant_id 參數');
        }
        
        // 檢查是否為資格檢查請求
        if (isset($data['check_eligibility']) && $data['check_eligibility'] == '1') {
            $email = getUserEmail($data);
            $user = null;
            $eligible = false;
            $reason = 'not_logged_in';
            $debug_info = [];
            
            // 🔥 記錄所有輸入參數
            $request_debug = [
                'restaurant_id' => $restaurant_id,
                'email_from_post' => $data['email'] ?? null,
                'email_from_session' => $_SESSION['userEmail'] ?? null,
                'final_email' => $email,
                'session_data' => $_SESSION
            ];
            error_log("評論資格檢查請求參數: " . json_encode($request_debug));
            
            if ($email && trim($email) !== '') {
                $user = getUserByEmail($pdo, $email);
                if ($user && !empty($user['user_id'])) {
                    $eligibility_result = checkReviewEligibility($pdo, $user['user_id'], $restaurant_id);
                    $eligible = $eligibility_result['eligible'];
                    $debug_info = $eligibility_result['debug'];
                    $reason = $eligible ? 'ok' : 'no_used_ticket';
                } else {
                    $reason = 'user_not_found';
                    $debug_info = ['step' => 'user_not_found', 'email' => $email];
                }
            } else {
                $debug_info = ['step' => 'no_email', 'email' => $email];
            }
            
            //  強制記錄最終結果
            $final_result = [
                'restaurant_id' => $restaurant_id,
                'email' => $email,
                'user_found' => !!$user,
                'user_id' => $user ? $user['user_id'] : null,
                'eligible' => $eligible,
                'reason' => $reason,
                'debug_info' => $debug_info
            ];
            error_log("=== 最終評論資格檢查結果 ===: " . json_encode($final_result));
            
            ob_end_clean();
            echo json_encode([
                'ok' => true,
                'eligible' => $eligible,
                'reason' => $reason,
                'username' => $user ? ($user['username'] ?? '') : '',
                'logged_in' => !!$user,
                'debug_info' => $debug_info,
                'request_debug' => $request_debug
            ]);
            exit;
        }
        
        // 檢查是否為新增評論請求
        if (isset($data['text']) && isset($data['stars'])) {
            $email = getUserEmail($data);
            $user = getUserByEmail($pdo, $email);
            
            if (!$user) {
                throw new Exception('請先登入');
            }
            
            // 檢查評論資格：必須使用過該餐廳的票券
            $eligibility_result = checkReviewEligibility($pdo, $user['user_id'], $restaurant_id);
            if (!$eligibility_result['eligible']) {
                throw new Exception('必須使用過本餐廳的餐券後才能留下評論');
            }
            
            $text = trim($data['text']);
            $stars = intval($data['stars']);
            
            if ($text === '') {
                throw new Exception('評論內容不能為空');
            }
            
            if ($stars < 1 || $stars > 5) {
                throw new Exception('評分必須在1-5之間');
            }
            
            // 檢查是否已評論過（防止重複評論）
            $stmt = $pdo->prepare("
                SELECT COUNT(*) as review_count 
                FROM reviews 
                WHERE user_id = :user_id AND restaurant_id = :restaurant_id
            ");
            $stmt->execute([
                ':user_id' => $user['user_id'],
                ':restaurant_id' => $restaurant_id
            ]);
            $result = $stmt->fetch(PDO::FETCH_ASSOC);
            
            if ($result['review_count'] > 0) {
                throw new Exception('您已經評論過此餐廳');
            }
            
            // 新增評論到資料庫
            $stmt = $pdo->prepare("
                INSERT INTO reviews (user_id, restaurant_id, text, stars, created_at)
                VALUES (:user_id, :restaurant_id, :text, :stars, NOW())
            ");
            $stmt->execute([
                ':user_id' => $user['user_id'],
                ':restaurant_id' => $restaurant_id,
                ':text' => $text,
                ':stars' => $stars
            ]);
            
            ob_end_clean();
            echo json_encode(['ok' => true, 'message' => '評論新增成功']);
            exit;
        }
        
        // 預設為取得評論列表
        $stmt = $pdo->prepare("
            SELECT r.*, u.username 
            FROM reviews r 
            JOIN users u ON r.user_id = u.user_id 
            WHERE r.restaurant_id = :restaurant_id 
            ORDER BY r.created_at DESC
        ");
        $stmt->execute([':restaurant_id' => $restaurant_id]);
        $reviews = $stmt->fetchAll(PDO::FETCH_ASSOC);
        error_log("reviews: " . json_encode($reviews));
        
        // 格式化回傳資料
        $items = [];
        foreach ($reviews as $review) {
            $items[] = [
                'user' => $review['username'],
                'text' => $review['text'],
                'stars' => intval($review['stars']),
                'created_at' => $review['created_at']
            ];
        }
        
        ob_end_clean();
        echo json_encode(['ok' => true, 'items' => $items]);
        exit;
    }
    
    // GET 請求（保持向後相容）
    if ($method === 'GET') {
        $restaurant_id = trim($_GET['restaurant_id'] ?? '');
        
        if (!$restaurant_id) {
            throw new Exception('缺少 restaurant_id 參數');
        }
        
        $stmt = $pdo->prepare("
            SELECT r.*, u.username 
            FROM reviews r 
            JOIN users u ON r.user_id = u.user_id 
            WHERE r.restaurant_id = :restaurant_id 
            ORDER BY r.created_at DESC
        ");
        $stmt->execute([':restaurant_id' => $restaurant_id]);
        $reviews = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        $items = [];
        foreach ($reviews as $review) {
            $items[] = [
                'user' => $review['username'],
                'text' => $review['text'],
                'stars' => intval($review['stars']),
                'created_at' => $review['created_at']
            ];
        }
        
        ob_end_clean();
        echo json_encode(['ok' => true, 'items' => $items]);
        exit;
    }
    
    throw new Exception('不支援的請求方法');
    
} catch (Exception $e) {
    ob_end_clean();
    echo json_encode(['ok' => false, 'message' => $e->getMessage()]);
    exit;
}
?>