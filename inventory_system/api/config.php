<?php
// Start the session at the very beginning
session_start();

// api/config.php

// --- Database Credentials ---
// Replace with your actual database details.
define('DB_HOST', 'localhost');
define('DB_NAME', 'invent_db');
define('DB_USER', 'root'); // Best practice: Create a dedicated user with limited privileges.
define('DB_PASS', '');     // Use a strong password in a production environment.

// --- CORS and Content-Type Headers ---
// Allows requests from any origin. For production, restrict this to your frontend's domain.
// Example: header("Access-Control-Allow-Origin: https://your-frontend-domain.com");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight 'OPTIONS' requests from browsers
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

/**
 * Sends a JSON response with a specific HTTP status code and exits.
 * @param int $statusCode The HTTP status code.
 * @param array|object $data The data to encode as JSON.
 */
function send_json_response(int $statusCode, $data): void {
    http_response_code($statusCode);
    echo json_encode($data);
    exit;
}

/**
 * Checks if the user is authenticated via session.
 * If not, it sends a 401 Unauthorized response and exits.
 */
function require_auth(): void {
    if (!isset($_SESSION['user_id'])) {
        send_json_response(401, ['message' => 'Authentication required. Please log in.']);
    }
}

/**
 * Logs an activity to the database.
 * @param PDO $pdo The PDO database connection object.
 * @param string $action The action performed (e.g., 'Created Product').
 * @param string|null $details Additional details about the action.
 */
function log_activity(PDO $pdo, string $action, ?string $details = null): void {
    $userId = $_SESSION['user_id'] ?? null;
    $username = $_SESSION['username'] ?? 'System';

    $sql = "INSERT INTO activity_log (user_id, username, action, details) VALUES (?, ?, ?, ?)";
    $stmt = $pdo->prepare($sql);
    // We don't want logging failures to stop the main operation, so we can wrap it.
    try { $stmt->execute([$userId, $username, $action, $details]); } catch (PDOException $e) { error_log("Failed to log activity: " . $e->getMessage()); }
}

// --- Database Connection (PDO) ---
try {
    // Create a new PDO instance for database connection
    $pdo = new PDO("mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8", DB_USER, DB_PASS);
    
    // Set PDO error mode to exception for better error handling
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    // Set default fetch mode to associative array
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
} catch (PDOException $e) {
    // If connection fails, stop execution and return a server error
    http_response_code(500);
    echo json_encode(['message' => 'Database connection failed: ' . $e->getMessage()]);
    exit();
}
?>
