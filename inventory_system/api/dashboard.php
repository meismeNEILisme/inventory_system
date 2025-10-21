<?php
// api/dashboard.php

require_once 'config.php';
require_auth(); // Protect this endpoint

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    send_json_response(405, ['message' => 'Method Not Allowed']);
}

try {
    // Fetch all stats in a single query for efficiency
    $stmt = $pdo->query("
        SELECT
            (SELECT COUNT(*) FROM products) AS total_products,
            (SELECT COUNT(*) FROM categories) AS total_categories,
            (SELECT SUM(stock_quantity) FROM products) AS total_stock,
            (SELECT SUM(total_price) FROM sales) AS total_revenue,
            (SELECT COUNT(*) FROM sales) AS total_sales
    ");

    $stats = $stmt->fetch();

    // Ensure total_stock is a number, even if there are no products
    $stats['total_stock'] = (int) $stats['total_stock'];

    $stats['total_revenue'] = (float) ($stats['total_revenue'] ?? 0);

    // Get data for products by category chart
    $productsByCategoryStmt = $pdo->query("
        SELECT IFNULL(c.name, 'Uncategorized') as category_name, COUNT(p.id) as product_count
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        GROUP BY category_name
        ORDER BY product_count DESC
    ");
    $stats['productsByCategory'] = $productsByCategoryStmt->fetchAll();

    // Get data for top products by stock chart
    $topProductsStmt = $pdo->query("
        SELECT name, stock_quantity
        FROM products
        ORDER BY stock_quantity DESC
        LIMIT 5
    ");
    $stats['topProducts'] = $topProductsStmt->fetchAll();

    send_json_response(200, $stats);

} catch (PDOException $e) {
    send_json_response(500, ['message' => 'Database error while fetching dashboard stats.']);
}
?>