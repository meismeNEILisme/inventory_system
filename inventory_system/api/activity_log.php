<?php
// api/activity_log.php

require_once 'config.php';
require_auth();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    send_json_response(405, ['message' => 'Method Not Allowed']);
}

try {
    $stmt = $pdo->query("
        SELECT id, username, action, details, timestamp 
        FROM activity_log 
        ORDER BY timestamp DESC 
        LIMIT 100
    ");
    send_json_response(200, $stmt->fetchAll());
} catch (PDOException $e) {
    send_json_response(500, ['message' => 'Database error while fetching activity log.']);
}
?>