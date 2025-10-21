<?php
require_once 'config.php'; // This will start the session

// Unset all of the session variables.
$_SESSION = array();

// Destroy the session.
session_destroy();

send_json_response(200, ['message' => 'Logout successful.']);
?>