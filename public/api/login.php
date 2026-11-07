<?php
/**
 * api/login.php
 * Handles User Login for Trippism
 * Authenticates username (or phone number) and password using password_verify().
 * Initializes secure PHP session upon successful credentials.
 */

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'message' => 'Method Not Allowed. POST required.'
    ]);
    exit;
}

require_once __DIR__ . '/../config/db.php';

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

$rawInput = file_get_contents('php://input');
$data = json_decode($rawInput, true);

if (!is_array($data)) {
    $data = $_POST;
}

$username = trim($data['username'] ?? ($data['name'] ?? ($data['email'] ?? '')));
$password = $data['password'] ?? '';

$errors = [];

if (empty($username)) {
    $errors['username'] = 'Username or mobile number is required.';
}

if (empty($password)) {
    $errors['password'] = 'Password is required.';
}

if (!empty($errors)) {
    http_response_code(422);
    echo json_encode([
        'success' => false,
        'message' => 'Please provide both your username and password.',
        'errors'  => $errors
    ]);
    exit;
}

try {
    $pdo = getDBConnection();

    // Clean phone number in case the user entered their phone number in the username field
    $cleanPhone = preg_replace('/[^0-9]/', '', $username);
    $normalizedPhone = (strlen($cleanPhone) >= 10) ? substr($cleanPhone, -10) : $cleanPhone;

    // Retrieve user by username OR phone number using prepared statement
    $stmt = $pdo->prepare("
        SELECT id, username, phone_number, password_hash, created_at 
        FROM users 
        WHERE username = ? OR phone_number = ? 
        LIMIT 1
    ");
    $stmt->execute([$username, $normalizedPhone]);
    $user = $stmt->fetch();

    // Verify password using PHP password_verify()
    if (!$user || !password_verify($password, $user['password_hash'])) {
        http_response_code(401);
        echo json_encode([
            'success' => false,
            'message' => 'Invalid username or password. Please check your credentials and try again.'
        ]);
        exit;
    }

    // Credentials correct -> initialize secure PHP session
    session_regenerate_id(true);

    $_SESSION['logged_in']    = true;
    $_SESSION['user_id']      = (int)$user['id'];
    $_SESSION['username']     = $user['username'];
    $_SESSION['phone_number'] = $user['phone_number'];
    $_SESSION['login_time']   = time();

    http_response_code(200);
    echo json_encode([
        'success' => true,
        'message' => 'Login successful! Welcome back, ' . htmlspecialchars($user['username']) . '.',
        'user'    => [
            'id'           => (int)$user['id'],
            'username'     => $user['username'],
            'name'         => $user['username'],
            'phone_number' => $user['phone_number'],
            'created_at'   => $user['created_at']
        ]
    ]);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Database error during authentication.',
        'error'   => $e->getMessage()
    ]);
}
