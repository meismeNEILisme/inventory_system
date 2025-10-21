<?php
// api/index.php - Main API Router

require_once 'config.php';

// --- Basic Routing ---

// Get the requested path from the server variable, trimming slashes
$request_uri = trim($_SERVER['REQUEST_URI'], '/');

// Separate the path from the query string
$request_parts = explode('?', $request_uri);
$request_path_with_base = $request_parts[0];

// Remove the base path of your application from the request URI
$base_path = 'inventory_system/api';
$request_path = preg_replace("#^$base_path/?#", '', $request_path_with_base);

$path_segments = explode('/', $request_path);

$resource = $path_segments[0] ?? null;
$id = $path_segments[1] ?? null;

// Pass the ID to the $_GET superglobal so existing scripts can use it
if ($id) {
    $_GET['id'] = $id;
}

// --- Route to the correct endpoint file ---
$endpoint_file = __DIR__ . '/' . $resource . '.php';

if ($resource && file_exists($endpoint_file)) {
    // The requested endpoint file exists, so include it.
    // The included file will handle the request method and logic.
    require_once $endpoint_file;
} else {
    // The resource was not found
    send_json_response(404, ['message' => 'API endpoint not found.']);
}
?>