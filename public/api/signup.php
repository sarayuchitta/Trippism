<?php
/**
 * api/signup.php
 * Handles User Registration for Trippism
 * Validates Username/Name, Phone Number, Password, and Confirm Password.
 * Hashes password using password_hash(), inserts into MySQL using prepared statements.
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

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

require_once __DIR__ . '/../config/db.php';

$rawInput = file_get_contents('php://input');
$data = json_decode($rawInput, true);

if (!is_array($data)) {
    $data = $_POST;
}

// 1. Username / Name
$username = trim($data['username'] ?? ($data['name'] ?? ''));

// 2. Phone Number
$phoneNumber = trim($data['phone_number'] ?? ($data['phone'] ?? ''));
$cleanPhone  = preg_replace('/[^0-9]/', '', $phoneNumber);
if (strlen($cleanPhone) > 10) {
    $normalizedPhone = substr($cleanPhone, -10);
} else {
    $normalizedPhone = $cleanPhone;
}

// 3. Password
$password = $data['password'] ?? '';

// 4. Confirm Password
$confirmPassword = $data['confirm_password'] ?? ($data['confirmPassword'] ?? '');

$errors = [];

// Validate Username / Name
if (empty($username)) {
    $errors['username'] = 'Username or Full Name is required.';
} elseif (mb_strlen($username) < 2) {
    $errors['username'] = 'Name must be at least 2 characters long.';
}

// Validate Phone Number
if (empty($normalizedPhone)) {
    $errors['phone_number'] = 'Phone number is required.';
} elseif (strlen($normalizedPhone) !== 10) {
    $errors['phone_number'] = 'Please enter a valid 10-digit mobile number.';
}

// Validate Password
if (empty($password)) {
    $errors['password'] = 'Password is required.';
} elseif (strlen($password) < 6) {
    $errors['password'] = 'Password must be at least 6 characters long.';
}

// Validate Confirm Password
if (empty($confirmPassword)) {
    $errors['confirm_password'] = 'Please confirm your password.';
} elseif ($confirmPassword !== $password) {
    $errors['confirm_password'] = 'Passwords do not match.';
}

if (!empty($errors)) {
    http_response_code(422);
    echo json_encode([
        'success' => false,
        'message' => 'Validation failed. Please correct the errors.',
        'errors'  => $errors
    ]);
    exit;
}

try {
    $pdo = getDBConnection();

    // Check if username or phone number already exists
    $checkStmt = $pdo->prepare("SELECT id, username, phone_number FROM users WHERE username = ? OR phone_number = ? LIMIT 1");
    $checkStmt->execute([$username, $normalizedPhone]);
    $existingUser = $checkStmt->fetch();

    if ($existingUser) {
        $conflictErrors = [];
        if (strcasecmp($existingUser['username'], $username) === 0) {
            $conflictErrors['username'] = 'This username is already taken. Please choose another.';
        }
        if ($existingUser['phone_number'] === $normalizedPhone) {
            $conflictErrors['phone_number'] = 'An account with this phone number already exists. Please log in.';
        }

        http_response_code(409);
        echo json_encode([
            'success' => false,
            'message' => 'User already exists with this username or phone number. Please log in.',
            'errors'  => $conflictErrors
        ]);
        exit;
    }

    // Securely hash password using PHP's password_hash()
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);

    // Insert user into MySQL using prepared statement
    $insertStmt = $pdo->prepare("
        INSERT INTO users (username, phone_number, password_hash, created_at)
        VALUES (?, ?, ?, NOW())
    ");
    $insertStmt->execute([$username, $normalizedPhone, $passwordHash]);
    $newUserId = (int)$pdo->lastInsertId();

    // Reset any signup session flags
    if (isset($_SESSION['signup_phone'])) {
        unset($_SESSION['signup_phone']);
    }

    http_response_code(201);
    echo json_encode([
        'success' => true,
        'message' => 'Account created successfully! You can now log in with your username and password.',
        'user'    => [
            'id'           => $newUserId,
            'username'     => $username,
            'phone_number' => $normalizedPhone
        ]
    ]);

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Database error during registration. Please try again later.',
        'error'   => $e->getMessage()
    ]);
}
