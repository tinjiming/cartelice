<?php
$allowedOrigin = 'http://localhost:8888';
header('Access-Control-Allow-Origin: ' . $allowedOrigin);
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json; charset=utf-8');
// 顯示錯誤（開發用，正式可關閉）
ini_set('display_errors', 1);
error_reporting(E_ALL);
session_start();

// 啟用輸出緩衝，防止錯誤訊息直接輸出干擾 JSON
ob_start();

require_once '/opt/lampp/htdocs/cartelice/cartelice/api/vendor/autoload.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;
use Dotenv\Dotenv;
$dotenv = Dotenv::createImmutable(dirname(__DIR__));
$dotenv->load();

// 處理預檢 OPTIONS（CORS preflight）
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    ob_end_clean();
    http_response_code(200);
    echo json_encode(['status' => 'ok']);
    exit;
}

// 新增：若 Content-Type 為 application/json，解析 body，合併到 $_POST，並建立 $data 供下方使用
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

// 資料庫連線設定
$dsn = "mysql:host=172.17.79.201;dbname=cartelice;charset=utf8";
$user = "root";
$pass = "";
$options = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION];

// 連線
try {
    $pdo = new PDO($dsn, $user, $pass, $options);
} catch (PDOException $e) {
    ob_end_clean();
    echo json_encode(['status' => 'error', 'message' => '資料庫連線失敗']);
    exit;
}

// 判斷請求方式
$method = $_SERVER['REQUEST_METHOD'];

// ===== 工具：檢查是否為「餐廳新增」的欄位組 =====
function looks_like_restaurant_payload(array $d): bool
{
    $required = ['name', 'star', 'address', 'cuisine_type', 'images'];
    foreach ($required as $f) {
        if (empty($d[$f]))
            return false;
    }
    return true;
}

// 登入、註冊、更新會員資料
if ($method === 'POST') {
    // 判斷 action 參數（multipart/form-data 或 application/x-www-form-urlencoded 或 JSON）
    $action = $_POST['action'] ?? $_GET['action'] ?? '';
    if ($action !== '') {
        try {
            if ($action === 'register') {
                $email = trim($_POST['email'] ?? '');
                $password = trim($_POST['password'] ?? '');
                $username = trim($_POST['account'] ?? '');
                $tel = trim($_POST['phone'] ?? '');
                $birthday = $_POST['birthday'] ?? null;
                $role = trim($_POST['role'] ?? 'user');
                $photo_data = null;

                if ($email === '' || $password === '') {
                    throw new Exception('Email、密碼不得為空');
                }

                if (!in_array($role, ['user', 'restaurant', 'admin'], true)) {
                    $role = 'user';
                }

                // 檢查是否已驗證
                $stmt = $pdo->prepare("SELECT verified FROM users WHERE email=:email");
                $stmt->execute([':email' => $email]);
                $row = $stmt->fetch(PDO::FETCH_ASSOC);

                if (!$row || $row['verified'] != 1) {
                    throw new Exception('請先完成信箱驗證');
                }

                // 上傳頭像
                if (isset($_FILES['headphoto']) && $_FILES['headphoto']['error'] === UPLOAD_ERR_OK) {
                    $photo_data = file_get_contents($_FILES['headphoto']['tmp_name']);
                }
                $hashedPassword = password_hash($password, PASSWORD_DEFAULT);
                $sql = "UPDATE users SET 
                    username=:username, password=:password, tel=:tel, birthday=:birthday, 
                    photo_data=:photo_data,role=:role
                WHERE email=:email";

                $stmt = $pdo->prepare($sql);
                $stmt->bindParam(':username', $username);
                $stmt->bindParam(':password', $hashedPassword);
                $stmt->bindParam(':tel', $tel);
                $stmt->bindParam(':birthday', $birthday);
                $stmt->bindParam(':photo_data', $photo_data, PDO::PARAM_LOB);
                $stmt->bindParam(':role', $role);
                $stmt->bindParam(':email', $email);
                $stmt->execute();

                echo json_encode(['status' => 1, 'message' => '註冊成功']);
            } else if ($action === 'logout') {
                $_SESSION = [];
                if (ini_get('session.use_cookies')) {
                    $p = session_get_cookie_params();
                    setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'] ?? false, $p['httponly'] ?? false);
                }
                session_destroy();

                ob_end_clean();
                echo json_encode(['status' => 1, 'message' => 'logged out']);
                exit;
            } else if ($action === 'google_register') {
                $email = trim($_POST['email'] ?? '');
                $password = trim($_POST['password'] ?? '');
                $username = trim($_POST['account'] ?? '');
                $tel = trim($_POST['phone'] ?? '');
                $birthday = $_POST['birthday'] ?? null;
                $role = trim($_POST['role'] ?? 'user');
                $photo_data = null;

                if ($email === '' || $password === '') {
                    throw new Exception('Email、密碼不得為空');
                }
                if (!in_array($role, ['user', 'restaurant', 'admin'], true)) {
                    $role = 'user';
                }

                $stmt = $pdo->prepare("SELECT email, google_linked FROM users WHERE email=:email");
                $stmt->execute([':email' => $email]);
                $row = $stmt->fetch(PDO::FETCH_ASSOC);

                if (isset($_FILES['headphoto']) && $_FILES['headphoto']['error'] === UPLOAD_ERR_OK) {
                    $photo_data = file_get_contents($_FILES['headphoto']['tmp_name']);
                }

                if ($row && $row['google_linked'] == 1) {
                    echo json_encode(['status' => 0, 'message' => '此 Google 帳號已經被使用']);
                    exit;
                }
                $hashedPassword = password_hash($password, PASSWORD_DEFAULT);
                $sql = "INSERT INTO users (email, username, password, tel, birthday, photo_data, verified, google_linked,role)
            VALUES (:email, :username, :password, :tel, :birthday, :photo_data, 1, 1,:role)";
                $stmt = $pdo->prepare($sql);
                $stmt->bindParam(':email', $email);
                $stmt->bindParam(':username', $username);
                $stmt->bindParam(':password', $hashedPassword);
                $stmt->bindParam(':tel', $tel);
                $stmt->bindParam(':birthday', $birthday);
                $stmt->bindParam(':role', $role);
                $stmt->bindParam(':photo_data', $photo_data, PDO::PARAM_LOB);
                $stmt->execute();

                echo json_encode(['status' => 1, 'message' => '註冊成功']);
            } else if ($action === 'login') {
                $email = trim($_POST['email'] ?? '');
                $password = trim($_POST['password'] ?? '');

                $sql = "SELECT user_id, username, tel, email, birthday, password, photo_data, role, vip_level, points
                FROM users WHERE email = :email";

                $stmt = $pdo->prepare($sql);
                $stmt->execute([':email' => $email]);
                $row = $stmt->fetch(PDO::FETCH_ASSOC);

                if ($row && password_verify($password, $row['password'])) {
                    // 設定 Session
                    $_SESSION['user_id'] = (int) $row['user_id'];
                    $_SESSION['userEmail'] = $row['email'];
                    $_SESSION['role'] = $row['role'] ?? 'user';

                    // 若為餐廳身分，視情況設定對應餐廳（此處僅範例，請依實務改）
                    if ($_SESSION['role'] === 'restaurant' && empty($_SESSION['restaurant_id'])) {
                        $_SESSION['restaurant_id'] = 1; // TODO: 依你的關聯表去查真的 restaurant_id
                    }

                    // 防 session 固定攻擊
                    session_regenerate_id(true);

                    $photoBase64 = $row['photo_data'] ? base64_encode($row['photo_data']) : null;
                    echo json_encode([
                        'status' => 1,
                        'user_id' => $row['user_id'],
                        'username' => $row['username'],
                        'tel' => $row['tel'],
                        'email' => $row['email'],
                        'birthday' => $row['birthday'],
                        'role' => $row['role'],
                        'vip_level' => $row['vip_level'] ?? 1,
                        'points' => $row['points'] ?? 0,
                        'photo_data' => $photoBase64,
                        'photo_type' => $row['photo_type'] ?? 'image/jpeg'
                    ]);
                } else {
                    echo json_encode(['status' => 0, 'message' => '帳號或密碼錯誤']);
                }
            } else if ($action === 'google_login') {
                $google_email = trim($_POST['email'] ?? '');
                $google_name = trim($_POST['name'] ?? '');
                $phone = $_POST['phone'] ?? '';
                $birthday = $_POST['birthday'] ?? '';
                $photo_data = $_POST['photo'] ?? '';

                $sql = "SELECT user_id, username, tel, email, birthday, photo_data, google_linked, role,vip_level, points
            FROM users 
            WHERE email = :email";
                $stmt = $pdo->prepare($sql);
                $stmt->execute([':email' => $google_email]);
                $row = $stmt->fetch(PDO::FETCH_ASSOC);

                if ($row) {
                    // 設定 Session
                    $_SESSION['user_id'] = (int) $row['user_id'];
                    $_SESSION['userEmail'] = $row['email'];
                    $_SESSION['role'] = $row['role'] ?? 'user';

                    // 若為餐廳身分，視情況設定對應餐廳（此處僅範例，請依實務改）
                    if ($_SESSION['role'] === 'restaurant' && empty($_SESSION['restaurant_id'])) {
                        $_SESSION['restaurant_id'] = 1; // TODO: 依你的關聯表去查真的 restaurant_id
                    }

                    $google_linked = (int) ($row['google_linked'] ?? 0);
                    $needBind = ($google_linked === 0);
                    $photoBase64 = $row['photo_data'] ? base64_encode($row['photo_data']) : null;

                    echo json_encode([
                        'status' => 1,
                        'needBind' => $needBind,
                        'email' => $google_email,
                        'name' => $google_name,
                        'phone' => $row['tel'] ?? $phone,
                        'birthday' => $row['birthday'] ?? $birthday,
                        'role' => $row['role'],
                        'vip_level' => $row['vip_level'] ?? 1,
                        'points' => $row['points'] ?? 0,
                        'photo_data' => $photoBase64
                    ]);
                } else {
                    // 第一次登入
                    echo json_encode([
                        'status' => 1,
                        'needBind' => true,
                        'email' => $google_email,
                        'name' => $google_name
                    ]);
                }
            } else if ($action === 'google_choice') {
                $email = trim($_POST['email'] ?? '');
                if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    echo json_encode(['status' => 0, 'message' => 'Email 格式不正確']);
                    exit;
                }

                $stmt = $pdo->prepare("SELECT email, google_linked FROM users WHERE email=:email");
                $stmt->execute([':email' => $email]);
                $row = $stmt->fetch(PDO::FETCH_ASSOC);

                if ($row) {
                    if ($row['google_linked'] == 1) {
                        echo json_encode(['status' => 0, 'message' => '此 Google 帳號已經被使用']);
                        exit;
                    } else {
                        echo json_encode([
                            'status' => 2,
                            'message' => '帳號已存在，請先綁定原帳號',
                        ]);
                        exit;
                    }
                } else {
                    echo json_encode([
                        'status' => 1,
                        'message' => '帳號不存在，建立新帳號',
                    ]);
                    exit;
                }
            } else if ($action === 'bind_google') {
                $original_email = trim($_POST['original_email'] ?? '');
                $password = trim($_POST['password'] ?? '');
                $google_email = trim($_POST['google_email'] ?? '');

                $sql = "SELECT user_id, password, google_linked FROM users WHERE email = :email";
                $stmt = $pdo->prepare($sql);
                $stmt->execute([':email' => $original_email]);
                $row = $stmt->fetch(PDO::FETCH_ASSOC);
                if ($row && password_verify($password, $row['password'])) {
                    if ((int) $row['google_linked'] === 1) {
                        echo json_encode([
                            "status" => 0,
                            "message" => "此帳號已綁定 Google 登入，請使用 Google 登入。"
                        ]);
                        exit;
                    } else {
                        $sql = "UPDATE users SET email = :google_email, google_linked=1 WHERE user_id = :user_id";
                        $stmt = $pdo->prepare($sql);
                        $stmt->execute([':google_email' => $google_email, ':user_id' => $row['user_id']]);

                        echo json_encode(['status' => 1, 'message' => '綁定成功']);
                    }
                } else {
                    echo json_encode(['status' => 0, 'message' => '原帳號驗證失敗']);
                }
            } else if ($action === 'update') {
                $email = trim($_POST['email'] ?? '');
                $username = trim($_POST['username'] ?? '');
                $tel = trim($_POST['tel'] ?? '');
                $password = trim($_POST['password'] ?? '');
                $photo_data = null;

                if ($email === '')
                    throw new Exception('缺少 email');

                if (isset($_FILES['photo']) && $_FILES['photo']['error'] === UPLOAD_ERR_OK && $_FILES['photo']['size'] > 0) {
                    $photo_data = file_get_contents($_FILES['photo']['tmp_name']);
                }

                // 檢查新密碼是否等於舊密碼（如果有更新密碼）
                if ($password !== '') {
                    $stmt = $pdo->prepare("SELECT password FROM users WHERE email = :email");
                    $stmt->execute([':email' => $email]);
                    $old = $stmt->fetch(PDO::FETCH_ASSOC);
                    if ($old && $old['password'] === $password) {
                        echo json_encode(['status' => 0, 'message' => '您已經使用過這個密碼']);
                        exit;
                    }
                }

                $fields = [];
                $params = [];
                if ($username !== '') {
                    $fields[] = 'username = :username';
                    $params[':username'] = $username;
                }
                if ($tel !== '') {
                    $fields[] = 'tel = :tel';
                    $params[':tel'] = $tel;
                }
                if ($password !== '') {
                    $fields[] = 'password = :password';
                    $params[':password'] = $password;
                }
                if ($photo_data !== null) {
                    $fields[] = 'photo_data = :photo_data';
                    $params[':photo_data'] = $photo_data;
                }

                if (!$fields)
                    throw new Exception('沒有要更新的資料');

                $sql = "UPDATE users SET " . implode(', ', $fields) . " WHERE email = :email";
                $params[':email'] = $email;

                $stmt = $pdo->prepare($sql);
                foreach ($params as $k => $v) {
                    if ($k === ':photo_data')
                        $stmt->bindValue($k, $v, PDO::PARAM_LOB);
                    else
                        $stmt->bindValue($k, $v);
                }
                $result = $stmt->execute();

                if ($result) {
                    echo json_encode(['status' => 1, 'message' => '更新成功']);
                } else {
                    echo json_encode(['status' => 0, 'message' => '更新資料失敗']);
                }
            } else if ($action === 'forget_email_verification') {
                $email = $_POST['email'] ?? '';

                if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    echo json_encode(["status" => 0, "message" => "Email 格式錯誤"]);
                    exit;
                }

                $verificationCode = random_int(100000, 999999);
                date_default_timezone_set('Asia/Taipei');
                $expire = date("Y-m-d H:i:s", strtotime("+5 minutes"));

                $checkSql = "SELECT email FROM users WHERE email = :email";
                $stmt = $pdo->prepare($checkSql);
                $stmt->execute([':email' => $email]);
                $user = $stmt->fetch(PDO::FETCH_ASSOC);
                if (!$user) {
                    echo json_encode(['status' => 0, 'message' => '此 Email 尚未註冊']);
                    exit;
                }

                $updateSql = "UPDATE users SET verify_code = :code, verify_expire = :expire, verified = 0 WHERE email = :email";
                $stmt = $pdo->prepare($updateSql);
                $stmt->execute([
                    ':code' => $verificationCode,
                    ':expire' => $expire,
                    ':email' => $email
                ]);

                if (ob_get_length())
                    ob_end_clean();

                $mail = new PHPMailer(true);

                try {
                    $mail->isSMTP();
                    $mail->CharSet = 'UTF-8';
                    $mail->Host = 'smtp.gmail.com';
                    $mail->SMTPAuth = true;
                    $mail->Username = $_ENV['MAIL_USER'];
                    $mail->Password = $_ENV['MAIL_PASSWORD'];
                    $mail->SMTPSecure = 'tls';
                    $mail->Port = 587;

                    $mail->setFrom($_ENV['MAIL_USER'], 'Cartelice');
                    $mail->addAddress($email);

                    $mail->isHTML(true);
                    $mail->Subject = "Cartelice 帳號驗證信";
                    $mail->Body = "您的驗證碼是：<b>$verificationCode</b><br>請在 5 分鐘內完成驗證。";
                    $mail->send();

                    echo json_encode(["status" => 1, "message" => "驗證信已寄出"]);
                } catch (Exception $e) {
                    error_log("Mailer Error: " . $e->getMessage());
                    echo json_encode([
                        "status" => 0,
                        "message" => "寄送失敗：" . "Mailer Error: " . $e->getMessage()
                    ]);
                }
            } else if ($action === 'reset_password') {
                $email = $_POST['email'] ?? '';
                $newPassword = $_POST['new_password'] ?? '';

                if (!$email || !$newPassword) {
                    echo json_encode(["status" => 0, "message" => "缺少參數"]);
                    exit;
                }

                if (strlen($newPassword) < 8) {
                    echo json_encode(["status" => 0, "message" => "密碼需至少 8 碼"]);
                    exit;
                }
                $newHashedPassword = password_hash($newPassword, PASSWORD_DEFAULT);
                $stmt = $pdo->prepare("UPDATE users SET password = :password WHERE email = :email AND verified = 1");
                $stmt->execute([':password' => $newHashedPassword, ':email' => $email]);

                if ($stmt) {
                    echo json_encode(["status" => 1, "message" => "密碼已更新成功"]);
                } else {
                    echo json_encode(["status" => 0, "message" => "密碼更新失敗"]);
                }
            } else if ($action === 'profile') {
                // 支援前端傳 email（例如從 sessionStorage），若未提供再使用 server session
                $email = trim($_POST['email'] ?? '');
                if ($email === '') {
                    if (!isset($_SESSION['userEmail'])) {
                        echo json_encode(['status' => 0, 'message' => '尚未登入']);
                        exit;
                    }
                    $email = $_SESSION['userEmail'];
                }
                $sql = "SELECT user_id, username, tel, email, birthday, photo_data , role, vip_level, points
             FROM users WHERE email = :email";
                $stmt = $pdo->prepare($sql);
                $stmt->bindParam(':email', $email);
                $stmt->execute();
                $row = $stmt->fetch(PDO::FETCH_ASSOC);

                if ($row) {
                    $photoBase64 = $row['photo_data'] ? base64_encode($row['photo_data']) : null;
                    $photoType = $row['photo_type'] ?? 'image/jpeg';
                    echo json_encode([
                        'status' => 1,
                        'user_id' => $row['user_id'],
                        'username' => $row['username'],
                        'tel' => $row['tel'],
                        'email' => $row['email'],
                        'birthday' => $row['birthday'],
                        'role' => $row['role'] ?? 'user',
                        'vip_level' => $row['vip_level'] ?? 1,
                        'points' => $row['points'] ?? 0,
                        'photo_data' => $photoBase64,
                        'photo_type' => $photoType
                    ]);
                } else {
                    echo json_encode(['status' => 0, 'message' => '查無會員資料']);
                }
            } else if ($action === 'send_verification') {

                $email = $_POST['email'] ?? '';

                if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    echo json_encode(["status" => 0, "message" => "Email 格式錯誤"]);
                    exit;
                }

                $verificationCode = random_int(100000, 999999);
                date_default_timezone_set('Asia/Taipei');
                $expire = date("Y-m-d H:i:s", strtotime("+5 minutes"));

                // 檢查 email 是否已存在
                $checkSql = "SELECT email FROM users WHERE email = :email";
                $stmt = $pdo->prepare($checkSql);
                $stmt->execute([':email' => $email]);
                if ($stmt->rowCount() > 0) {
                    echo json_encode(['status' => 0, 'message' => 'Email已註冊過']);
                    exit;
                }

                // 如果 email 不存在就插入新帳號
                if ($stmt->rowCount() === 0) {
                    $stmt = $pdo->prepare("INSERT INTO users (email, verify_code, verify_expire, verified) VALUES (?, ?, ?, 0)");
                    $stmt->execute([$email, $verificationCode, $expire]);
                }

                // 清掉緩衝
                if (ob_get_length())
                    ob_end_clean();

                // 寄送驗證信
                $mail = new PHPMailer(true);
                // $dotenv = Dotenv\Dotenv::createImmutable(__DIR__);
                // $dotenv->load();
                try {
                    $mail->isSMTP();
                    $mail->CharSet = 'UTF-8';
                    $mail->Host = 'smtp.gmail.com';
                    $mail->SMTPAuth = true;
                    $mail->Username = $_ENV['MAIL_USER'];
                    $mail->Password = $_ENV['MAIL_PASSWORD'];
                    $mail->SMTPSecure = 'tls';
                    $mail->Port = 587;

                    $mail->setFrom($_ENV['MAIL_USER'], 'Cartelice');
                    $mail->addAddress($email);

                    $mail->isHTML(true);
                    $mail->Subject = "Cartelice 帳號驗證信";
                    $mail->Body = "您的驗證碼是：<b>$verificationCode</b><br>請在 5 分鐘內完成驗證。";
                    $mail->send();

                    echo json_encode(["status" => 1, "message" => "驗證信已寄出"]);
                } catch (Exception $e) {
                    error_log("Mailer Error: " . $e->getMessage());
                    echo json_encode([
                        "status" => 0,
                        "message" => "寄送失敗：" . "Mailer Error: " . $e->getMessage()
                    ]);
                }
            } else if ($action === 'verify_code') {
                $email = $_POST['email'] ?? '';
                $code = $_POST['verify_code'] ?? '';

                $stmt = $pdo->prepare("SELECT verify_code, verify_expire FROM users WHERE email=?");
                $stmt->execute([$email]);
                $user = $stmt->fetch();

                if (ob_get_length())
                    ob_end_clean();

                if (!$user) {
                    echo json_encode(["status" => 0, "message" => "找不到帳號"]);
                    exit;
                }

                if (trim((string) $user['verify_code']) !== trim($code)) {
                    echo json_encode(["status" => 0, "message" => "驗證碼錯誤"]);
                    exit;
                }

                if (strtotime($user['verify_expire']) < time()) {
                    echo json_encode(["status" => 0, "message" => "驗證碼已過期"]);
                    exit;
                }

                $stmt = $pdo->prepare("UPDATE users SET verified=1 WHERE email=?");
                $stmt->execute([$email]);
                echo json_encode(["status" => 1, "message" => "驗證成功"]);
            } else if ($action === 'delete_temp_email') {
                $email = $_POST['email'] ?? '';
                if ($email) {
                    $stmt = $pdo->prepare("DELETE FROM users WHERE email = :email");
                    $stmt->execute([':email' => $email]);
                    echo json_encode(['status' => 1, 'message' => "已刪除暫存 email: $email"]);
                } else {
                    echo json_encode(['status' => 0, 'message' => "缺少 email"]);
                }
                exit;
            } else if ($action === 'create_restaurant' || ($action === '' && looks_like_restaurant_payload($data))) {
                // 設定 uploads 資料夾
                $uploadDir = __DIR__ . '/uploads';
                if (!is_dir($uploadDir) && !mkdir($uploadDir, 0777, true)) {
                    throw new Exception("無法建立上傳資料夾");
                }
                if (!is_writable($uploadDir)) {
                    throw new Exception("uploads 目錄不可寫，請檢查權限");
                }

                // 轉存圖片
                $imagePaths = [];
                foreach ($data['images'] as $idx => $base64) {
                    if (!preg_match('/^data:image\/(\w+);base64,/', $base64, $type)) {
                        throw new Exception("第 {$idx} 張圖片格式不正確");
                    }
                    $ext = strtolower($type[1]);
                    $decoded = base64_decode(substr($base64, strpos($base64, ',') + 1));
                    if ($decoded === false) {
                        throw new Exception("第 {$idx} 張圖片 base64 解碼失敗");
                    }
                    $fileName = $uploadDir . '/' . uniqid() . '.' . $ext;
                    if (file_put_contents($fileName, $decoded) === false) {
                        throw new Exception("第 {$idx} 張圖片存檔失敗");
                    }
                    $imagePaths[] = 'uploads/' . basename($fileName);
                }

                // star 轉換
                $starMap = ['必比登' => 0, '一星' => 1, '二星' => 2, '三星' => 3];
                $starValue = $starMap[$data['star']] ?? 0;

                // 寫入 DB
                $pdo->beginTransaction();
                try {
                    $stmt = $pdo->prepare("
                    INSERT INTO restaurants 
                    (name, star, address, cuisine_type, official_website, booking_url, external_link, description)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ");
                    $stmt->execute([
                        $data['name'],
                        $starValue,
                        $data['address'],
                        $data['cuisine_type'],
                        $data['official_website'] ?? '',
                        $data['booking_url'] ?? '',
                        $data['external_link'] ?? '',
                        $data['description'] ?? ''
                    ]);
                    $restaurantId = $pdo->lastInsertId();

                    $imgStmt = $pdo->prepare("INSERT INTO restaurant_images (restaurant_id, image_url) VALUES (?, ?)");
                    foreach ($imagePaths as $imgPath) {
                        $imgStmt->execute([$restaurantId, $imgPath]);
                    }

                    $pdo->commit();
                } catch (PDOException $e) {
                    $pdo->rollBack();
                    throw new Exception('資料庫錯誤: ' . $e->getMessage());
                }

                ob_end_clean();
                echo json_encode(['status' => 'success', 'message' => '餐廳新增成功']);
                exit;
            } elseif ($action === 'favorite_list') {
                $email = $_POST['email'] ?? '';
                // 取得 user id
                $stmt = $pdo->prepare("SELECT user_id FROM users WHERE email = ?");
                $stmt->execute([$email]);
                $user = $stmt->fetch(PDO::FETCH_ASSOC);
                if (!$user) {
                    echo json_encode(['data' => []]);
                    exit;
                }
                $uid = $user['user_id'];
                // 取得收藏
                $stmt = $pdo->prepare("SELECT restaurant_id FROM user_favorites WHERE user_id = ?");
                $stmt->execute([$uid]);
                $rows = $stmt->fetchAll(PDO::FETCH_COLUMN);
                echo json_encode(['data' => $rows]);
                exit;
                // 新增：取得會員餐券列表
            } elseif ($action === 'tickets_list' || $action === 'list_tickets') {
                // 支援 user_id 或 email 查詢
                $user_id = $_POST['user_id'] ?? '';
                if ($user_id !== '') {
                    $uid = $user_id;
                } else {
                    $email = $_POST['email'] ?? '';
                    $stmt = $pdo->prepare("SELECT user_id FROM users WHERE email = ?");
                    $stmt->execute([$email]);
                    $user = $stmt->fetch(PDO::FETCH_ASSOC);
                    if (!$user) {
                        echo json_encode(['status' => 0, 'message' => '查無會員']);
                        exit;
                    }
                    $uid = $user['user_id'];
                }
                // 依據 tickets.sql 結構，僅查詢正確欄位
                $stmt = $pdo->prepare("SELECT ticket_id, user_id, restaurant_id, price, discount_applied, purchased_at, used, used_at FROM tickets WHERE user_id = ? ORDER BY purchased_at DESC");
                $stmt->execute([$uid]);
                $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
                $used_at = $_POST['used_at'] ?? date('Y-m-d H:i:s');
                // 若查無資料，回傳空陣列
                echo json_encode(['status' => 1, 'items' => $rows ?: []]);
                exit;
            } elseif ($action === 'redeem_ticket') {
                $serial = $_POST['serial'] ?? '';
                $used_at = $_POST['used_at'] ?? date('Y-m-d H:i:s');
                if ($serial === '' || !ctype_digit($serial)) {
                    echo json_encode(['status' => 0, 'message' => '缺少或錯誤的票券序號']);
                    exit;
                }
                // 只用 ticket_id 查詢
                $stmt = $pdo->prepare("SELECT * FROM tickets WHERE ticket_id = :serial LIMIT 1");
                $stmt->execute([':serial' => $serial]);
                $ticket = $stmt->fetch(PDO::FETCH_ASSOC);
                if (!$ticket) {
                    echo json_encode(['status' => 0, 'message' => '查無此票券']);
                    exit;
                }
                // 檢查是否已兌換
                if (!isset($ticket['used'])) {
                    echo json_encode(['status' => 0, 'message' => '票券資料異常']);
                    exit;
                }
                if ($ticket['used']) {
                    echo json_encode(['status' => 0, 'message' => '此票券已兌換']);
                    exit;
                }
                // 執行兌換，更新 used 與 used_at
                $stmt = $pdo->prepare("UPDATE tickets SET used = 1, used_at = :used_at WHERE ticket_id = :tid");
                $stmt->execute([':used_at' => $used_at, ':tid' => $ticket['ticket_id']]);
                echo json_encode(['status' => 1, 'message' => '票券兌換成功']);
                exit;
            } elseif ($action === 'add_points') {
                $user_id = intval($_POST['user_id'] ?? $_GET['user_id'] ?? 0);
                $points = intval($_POST['points'] ?? $_GET['points'] ?? 0);
                if ($user_id && $points) {
                    // 先加分
                    $stmt = $pdo->prepare("UPDATE users SET points = points + ? WHERE user_id = ?");
                    $stmt->execute([$points, $user_id]);
                    // 查詢加分後最新分數
                    $stmt2 = $pdo->prepare("SELECT points FROM users WHERE user_id = ?");
                    $stmt2->execute([$user_id]);
                    $row = $stmt2->fetch(PDO::FETCH_ASSOC);
                    $newPoints = $row ? intval($row['points']) : 0;
                    // 自動升等
                    updateVipLevel($user_id, $newPoints, $pdo);
                    echo json_encode(['status' => 1, 'points' => $newPoints]);
                    exit;
                } else {
                    echo json_encode(['status' => 0, 'message' => '缺少 user_id 或 points']);
                    exit;
                }
            } else {
                throw new Exception('未知的 action');
            }
        } catch (Exception $e) {
            // 檢查是否有 PDOException 並附加 SQLSTATE
            $errorMsg = $e->getMessage();
            if ($e instanceof PDOException) {
                $errorMsg .= ' (SQLSTATE: ' . $e->getCode() . ')';
            }
            echo json_encode(['status' => -1, 'error' => $errorMsg]);
        }
        exit;
    }

    // 必填檢查
    $required = ['name', 'star', 'address', 'cuisine_type', 'images'];
    foreach ($required as $field) {
        if (empty($data[$field])) {
            ob_end_clean();
            echo json_encode(['status' => 'error', 'message' => "缺少欄位: {$field}"]);
            exit;
        }
    }

    // 設定 uploads 資料夾絕對路徑
    $uploadDir = __DIR__ . '/uploads';

    // 確認 uploads 目錄存在且可寫
    if (!is_dir($uploadDir)) {
        if (!mkdir($uploadDir, 0777, true)) {
            ob_end_clean();
            echo json_encode(['status' => 'error', 'message' => "無法建立上傳資料夾"]);
            exit;
        }
    }
    if (!is_writable($uploadDir)) {
        ob_end_clean();
        echo json_encode(['status' => 'error', 'message' => "uploads 目錄不可寫，請檢查權限"]);
        exit;
    }

    // 轉存圖片（可改存資料庫或檔案系統）
    $imagePaths = [];
    foreach ($data['images'] as $idx => $base64) {
        if (preg_match('/^data:image\/(\w+);base64,/', $base64, $type)) {
            $ext = strtolower($type[1]);
            $base64 = substr($base64, strpos($base64, ',') + 1);
            $decoded = base64_decode($base64);
            if ($decoded === false) {
                ob_end_clean();
                echo json_encode(['status' => 'error', 'message' => "第 {$idx} 張圖片 base64 解碼失敗"]);
                exit;
            }
            $fileName = $uploadDir . '/' . uniqid() . '.' . $ext;
            $result = file_put_contents($fileName, $decoded);
            if ($result === false) {
                ob_end_clean();
                echo json_encode(['status' => 'error', 'message' => "第 {$idx} 張圖片存檔失敗"]);
                exit;
            }
            // 儲存相對路徑給前端或資料庫（方便網頁讀取）
            $imagePaths[] = 'uploads/' . basename($fileName);
        } else {
            ob_end_clean();
            echo json_encode(['status' => 'error', 'message' => "第 {$idx} 張圖片格式不正確"]);
            exit;
        }
    }
    // star 欄位轉換
    $starMap = [
        '必比登' => 0,
        '一星' => 1,
        '二星' => 2,
        '三星' => 3
    ];
    $starValue = isset($starMap[$data['star']]) ? $starMap[$data['star']] : 0;

    // 新增資料到資料庫
    try {
        $pdo->beginTransaction();
        $stmt = $pdo->prepare("
        INSERT INTO restaurants 
        (name, star, address, cuisine_type, official_website, booking_url, external_link, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
        $stmt->execute([
            $data['name'],
            $starValue,
            $data['address'],
            $data['cuisine_type'],
            $data['official_website'] ?? '',
            $data['booking_url'] ?? '',
            $data['external_link'] ?? '',
            $data['description'] ?? ''
        ]);
        $restaurantId = $pdo->lastInsertId();

        // 寫入 restaurant_images
        $imgStmt = $pdo->prepare("
        INSERT INTO restaurant_images (restaurant_id, image_url) VALUES (?, ?)
    ");
        foreach ($imagePaths as $imgPath) {
            $imgStmt->execute([$restaurantId, $imgPath]);
        }
        $pdo->commit();
    } catch (PDOException $e) {
        $pdo->rollBack();
        ob_end_clean();
        echo json_encode(['status' => 'error', 'message' => '資料庫錯誤: ' . $e->getMessage()]);
        exit;
    }

    ob_end_clean();
    echo json_encode(['status' => 'success', 'message' => '餐廳新增成功']);
    exit;
}

// 其他請求
ob_end_clean();
echo json_encode(['status' => 'error', 'message' => '不支援的請求方法']);
exit;

// 自動根據分數升等
function updateVipLevel($user_id, $points, $pdo)
{
    $levelScore = [0, 2000, 7000, 27000, 107000, 357000, 957000];
    $vip_level = 0;
    for ($i = count($levelScore) - 1; $i >= 0; $i--) {
        if ($points >= $levelScore[$i]) {
            $vip_level = $i;
            break;
        }
    }
    $stmt = $pdo->prepare("UPDATE users SET vip_level = ? WHERE user_id = ?");
    $stmt->execute([$vip_level, $user_id]);
}
// 用法：
// updateVipLevel($user_id, $points, $pdo); // $points為最新分數
// 請在加分、扣分、查詢 profile 等 action 之後呼叫