<?php
// api/export.php

require_once 'config.php';
require_auth();

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    send_json_response(405, ['message' => 'Method Not Allowed']);
}

try {
    // --- Re-use the same filtering logic from products.php ---
    $sortBy = isset($_GET['sortBy']) ? $_GET['sortBy'] : 'name';
    $sortOrder = isset($_GET['sortOrder']) ? strtoupper($_GET['sortOrder']) : 'ASC';
    $search = isset($_GET['search']) ? trim($_GET['search']) : null;
    $categoryIdFilter = isset($_GET['category']) && $_GET['category'] !== '' ? (int)$_GET['category'] : null;

    $sql = "SELECT p.id, p.name, p.description, p.price, p.stock_quantity, c.name AS category_name 
            FROM products p 
            LEFT JOIN categories c ON p.category_id = c.id";
    
    $whereClauses = [];
    $queryParams = [];

    if ($search) {
        $whereClauses[] = "p.name LIKE ?";
        $queryParams[] = "%{$search}%";
    }

    if ($categoryIdFilter) {
        $whereClauses[] = "p.category_id = ?";
        $queryParams[] = $categoryIdFilter;
    }

    if (!empty($whereClauses)) {
        $sql .= " WHERE " . implode(" AND ", $whereClauses);
    }

    $allowedSortColumns = ['id', 'name', 'price', 'stock_quantity'];
    if (!in_array($sortBy, $allowedSortColumns)) $sortBy = 'name';
    if ($sortOrder !== 'ASC' && $sortOrder !== 'DESC') $sortOrder = 'ASC';

    $sql .= " ORDER BY p.{$sortBy} {$sortOrder}";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($queryParams);
    $products = $stmt->fetchAll();

    // --- Generate CSV ---
    header('Content-Type: text/csv');
    header('Content-Disposition: attachment; filename="products_export_'.date('Y-m-d').'.csv"');

    $output = fopen('php://output', 'w');
    
    // Add header row
    fputcsv($output, ['ID', 'Name', 'Description', 'Price', 'Stock Quantity', 'Category']);

    // Add data rows
    foreach ($products as $product) {
        fputcsv($output, $product);
    }

    fclose($output);
    exit();

} catch (PDOException $e) {
    // We can't send a JSON error if we've already started CSV output, so we log it.
    error_log('Export failed: ' . $e->getMessage());
    // You could also output an error message in the CSV itself if desired.
}
?>