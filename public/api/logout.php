<?php
/**
 * api/logout.php
 * Handles User Logout for Trippism
 * Securely destroys PHP session and clears session cookies.
 */

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
header('Access-Control-Allow-Credentials: true');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

$_SESSION = [];

if (ini_get("session.use_cookies")) {
    $params = session_get_cookie_params();
    setcookie(
        session_name(),
        '',
        time() - 42000,
        $params["path"],
        $params["domain"],
        $params["secure"],
        $params["httponly"]
    );
}

session_destroy();

if (!empty($_GET['redirect'])) {
    header('Location: ' . filter_var($_GET['redirect'], FILTER_SANITIZE_URL));
    exit;
}

echo json_encode([
    'success' => true,
    'message' => 'Logged out successfully.'
]);
