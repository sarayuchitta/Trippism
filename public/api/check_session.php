<?php
/**
 * api/check_session.php
 * Verifies active PHP Session for Trippism
 */

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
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

if (!empty($_SESSION['logged_in']) && !empty($_SESSION['user_id'])) {
    echo json_encode([
        'authenticated' => true,
        'user' => [
            'id'           => (int)$_SESSION['user_id'],
            'name'         => $_SESSION['username'] ?? 'Explorer',
            'username'     => $_SESSION['username'] ?? 'Explorer',
            'phone_number' => $_SESSION['phone_number'] ?? ''
        ]
    ]);
} else {
    echo json_encode([
        'authenticated' => false,
        'user'          => null
    ]);
}
