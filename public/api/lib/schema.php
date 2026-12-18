<?php
/**
 * Database tables and upgrades. The SQL works on both MySQL (cPanel) and SQLite (local development);
 * only the auto-increment id column and the table options differ.
 *
 * Schema versions:
 *   1  first release (news with one image, separate top_stories table)
 *   2  news can have several images; top stories are news posts marked with is_top + a tag
 *   3  longer news titles (300) and certificate descriptions (500), to fit the old site's content
 *   4  careers (job openings); the table is simply created by create_tables()
 */
declare(strict_types=1);

const WB_SCHEMA_VERSION = 4;

function create_tables(): void
{
    $mysql = db_driver() === 'mysql';
    $id = $mysql ? 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
    $opts = $mysql ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
    $audit = 'created_by INT NULL, updated_by INT NULL, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL';

    $tables = [
        "CREATE TABLE IF NOT EXISTS meta (
            name VARCHAR(50) NOT NULL PRIMARY KEY,
            value VARCHAR(255) NOT NULL
        )$opts",
        "CREATE TABLE IF NOT EXISTS users (
            id $id,
            email VARCHAR(190) NOT NULL UNIQUE,
            name VARCHAR(120) NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            role VARCHAR(10) NOT NULL DEFAULT 'editor',
            active TINYINT NOT NULL DEFAULT 1,
            created_at DATETIME NOT NULL,
            last_login_at DATETIME NULL
        )$opts",
        // image = the cover (first of images), kept for simple queries; images = JSON list of all images.
        "CREATE TABLE IF NOT EXISTS news (
            id $id,
            status VARCHAR(10) NOT NULL DEFAULT 'draft',
            post_date DATE NOT NULL,
            title VARCHAR(300) NOT NULL,
            summary TEXT NOT NULL,
            body TEXT NOT NULL,
            image VARCHAR(500) NOT NULL DEFAULT '',
            images TEXT NULL,
            is_top TINYINT NOT NULL DEFAULT 0,
            top_tag VARCHAR(60) NOT NULL DEFAULT '',
            $audit
        )$opts",
        "CREATE TABLE IF NOT EXISTS certificates (
            id $id,
            status VARCHAR(10) NOT NULL DEFAULT 'draft',
            title VARCHAR(500) NOT NULL,
            image VARCHAR(500) NOT NULL,
            sort_order INT NOT NULL DEFAULT 0,
            $audit
        )$opts",
        // Job openings. closing_date NULL = open until unpublished; after it, the job leaves the website by itself.
        "CREATE TABLE IF NOT EXISTS careers (
            id $id,
            status VARCHAR(10) NOT NULL DEFAULT 'draft',
            post_date DATE NOT NULL,
            title VARCHAR(200) NOT NULL,
            company VARCHAR(150) NOT NULL DEFAULT '',
            location VARCHAR(150) NOT NULL DEFAULT '',
            job_type VARCHAR(20) NOT NULL DEFAULT 'Full-time',
            closing_date DATE NULL,
            salary VARCHAR(100) NOT NULL DEFAULT '',
            summary TEXT NOT NULL,
            description TEXT NOT NULL,
            requirements TEXT NOT NULL,
            apply_email VARCHAR(190) NOT NULL,
            $audit
        )$opts",
        "CREATE TABLE IF NOT EXISTS login_attempts (
            id $id,
            ip VARCHAR(45) NOT NULL,
            attempted_at DATETIME NOT NULL
        )$opts",
    ];
    foreach ($tables as $sql) {
        db()->exec($sql);
    }
    // Indexes (CREATE INDEX IF NOT EXISTS isn't available on older MySQL, so ignore "already exists").
    foreach ([
        'CREATE INDEX idx_news_status_date ON news (status, post_date)',
        'CREATE INDEX idx_login_ip_time ON login_attempts (ip, attempted_at)',
        'CREATE INDEX idx_careers_status_date ON careers (status, post_date)',
    ] as $sql) {
        try {
            db()->exec($sql);
        } catch (PDOException) {
            // index already exists
        }
    }
}

function schema_version(): int
{
    try {
        $v = db()->query("SELECT value FROM meta WHERE name = 'schema'")->fetchColumn();
        return $v === false ? 0 : (int) $v;
    } catch (PDOException) {
        return 0; // meta table doesn't exist yet
    }
}

/** Creates missing tables and runs any pending upgrades. Cheap when already up to date (one query). */
function ensure_schema(): void
{
    $version = schema_version();
    if ($version >= WB_SCHEMA_VERSION) {
        return;
    }
    create_tables();
    if ($version < 2) {
        migrate_v2();
    }
    if ($version < 3) {
        migrate_v3();
    }
    db()->prepare("DELETE FROM meta WHERE name = 'schema'")->execute();
    db()->prepare("INSERT INTO meta (name, value) VALUES ('schema', ?)")->execute([(string) WB_SCHEMA_VERSION]);
}

/** v1 → v2: several images per news post; top stories become news posts with is_top = 1. */
function migrate_v2(): void
{
    $pdo = db();
    foreach ([
        'ALTER TABLE news ADD COLUMN images TEXT NULL',
        'ALTER TABLE news ADD COLUMN is_top TINYINT NOT NULL DEFAULT 0',
        "ALTER TABLE news ADD COLUMN top_tag VARCHAR(60) NOT NULL DEFAULT ''",
    ] as $sql) {
        try {
            $pdo->exec($sql);
        } catch (PDOException) {
            // column already exists (fresh install)
        }
    }

    // The single cover image becomes the first (and only) entry in the image list.
    $set = $pdo->prepare('UPDATE news SET images = ? WHERE id = ?');
    foreach ($pdo->query('SELECT id, image FROM news WHERE images IS NULL')->fetchAll() as $r) {
        $set->execute([encode_images($r['image'] !== '' ? [$r['image']] : []), $r['id']]);
    }

    // Each old top story becomes a news post marked as a top story.
    try {
        $old = $pdo->query('SELECT * FROM top_stories')->fetchAll();
    } catch (PDOException) {
        return; // no old table: nothing to move
    }
    $ins = $pdo->prepare("INSERT INTO news (status, post_date, title, summary, body, image, images, is_top, top_tag, created_by, updated_by, created_at, updated_at)
        VALUES (?, ?, ?, '', '', '', '[]', 1, ?, ?, ?, ?, ?)");
    foreach ($old as $o) {
        $ins->execute([$o['status'], $o['post_date'], mb_substr($o['title'], 0, 200), $o['tag'], $o['created_by'], $o['updated_by'], $o['created_at'], $o['updated_at']]);
    }
    $pdo->exec('DROP TABLE top_stories');
}

/** v2 → v3: widen text columns. SQLite doesn't enforce VARCHAR lengths, so only MySQL needs this. */
function migrate_v3(): void
{
    if (db_driver() !== 'mysql') {
        return;
    }
    db()->exec('ALTER TABLE news MODIFY title VARCHAR(300) NOT NULL');
    db()->exec('ALTER TABLE certificates MODIFY title VARCHAR(500) NOT NULL');
}

function encode_images(array $images): string
{
    return json_encode(array_values($images), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
}

/** The image list of a news row (falls back to the cover for rows saved before v2). */
function decode_images(array $row): array
{
    $list = json_decode((string) ($row['images'] ?? ''), true);
    if (is_array($list)) {
        return array_values(array_filter($list, 'is_string'));
    }
    return ($row['image'] ?? '') !== '' ? [$row['image']] : [];
}

/** Fills empty tables with the content the site launched with, so nothing disappears after setup. */
function seed_content(int $userId): void
{
    $t = now();
    $count = fn(string $table) => (int) db()->query("SELECT COUNT(*) FROM $table")->fetchColumn();

    if ($count('news') === 0) {
        $img = 'https://worldbridge.com.kh/assets/Images/News/';
        // [date, title, image, summary, body, top-story tag or '']
        $news = [
            ['2024-12-18', 'The 5-star Shangri-La Hotel, worth $140 million, soft-opens in Cambodia', '', '', '', 'Hospitality'],
            ['2025-07-04', 'Bridge Bank signs partnership to offer better benefits for its Visa card users', '', '', '', 'Banking'],
            ['2026-07-22', 'WorldBridge Group and Cambodia Airports sign MoU to explore a cargo logistics hub at Sihanouk International Airport', '', '', '', 'Logistics'],
            ['2026-09-12', "Cambodia's digital trade infrastructure towards 2030", $img . 'Digital-Trade-Forum-and-Online-Expo-2026-04.jpg',
                'Our Founder and Chairman, Neak Oknha Sear Rithy, took the stage at the 3rd Cambodia Digital Trade Forum and Online Expo at the Koh Pich Convention and Exhibition Centre.',
                "He joined representatives from the Ministry of Post and Telecommunications and the National Bank of Cambodia for a panel on “Cambodia's Digital Trade Infrastructure Towards 2030”.\n\nAs Cambodia’s digital ecosystem evolves, WorldBridge Group remains committed to driving innovation, championing advanced logistics and building the infrastructure that takes local enterprise to the global stage.", ''],
            ['2026-09-23', 'Neak Oknha Sear Rithy attends Qatar Economic Forum Special Edition in New York', $img . 'WEF-22092026-01.jpg',
                'Neak Oknha Sear Rithy, Chairman of WorldBridge Group, attended the Bloomberg Qatar Economic Forum Special Edition 2026 at The Plaza Hotel, held alongside the UN General Assembly.',
                "The forum convened government ministers, heads of sovereign wealth funds, financial institutions and leading CEOs to discuss maritime transport and supply chains, mobilising long-term capital, and economic resilience.\n\nThese topics align directly with WorldBridge Group's focus on infrastructure, logistics, finance and priority sectors, and reinforce the Group's position as a trusted partner for international investors seeking opportunities in Cambodia and the region.", ''],
            ['2026-09-23', 'Mekong Growth Fund launched to boost regional infrastructure', $img . 'MOU-WBG-Beryllus-01.jpg',
                'Beryllus Capital and WorldBridge Group have signed a binding memorandum of understanding to establish a Mekong Growth Fund valued between $200 million and $500 million, targeting infrastructure and expansion opportunities across Cambodia, the Mekong region and Southeast Asia.',
                "Authorised by the UK Financial Conduct Authority, Beryllus Capital is partnering with WorldBridge to mobilise more than $1 billion over time through co-investment opportunities. The founding coalition features prominent Cambodian business leaders, with further invitations to select Cambodian business families ahead of the fund's first close.\n\nThe vehicle will operate across three sleeves: growth and infrastructure assets in Cambodia, the Mekong corridor and ASEAN; global public markets for liquidity and diversification; and private equity globally.\n\n“WorldBridge is proud to lead this founding coalition of Cambodia’s most respected Oknha families, alongside Beryllus Capital, in creating a vehicle that channels the trust and ambition of our business community into a fund built to international standards,” said Chairman Sear Rithy.\n\nThe fund’s general partner has committed to donating 1% of net profits to a Cambodian charitable foundation.", ''],
        ];
        $st = db()->prepare('INSERT INTO news (status, post_date, title, image, images, summary, body, is_top, top_tag, created_by, updated_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
        foreach ($news as [$date, $title, $image, $summary, $body, $tag]) {
            $st->execute(['published', $date, $title, $image, encode_images($image !== '' ? [$image] : []), $summary, $body, $tag !== '' ? 1 : 0, $tag, $userId, $userId, $t, $t]);
        }
    }

    if ($count('certificates') === 0) {
        $img = 'https://worldbridge.com.kh/assets/Images/Certificates/';
        $certs = [
            ['K-WorldBridge certificate', $img . 'K-WorldBridge-Certificate.png'],
            ['Red Cross recognition, K-WorldBridge 2026', $img . 'Red-Cross-K-WorldBridge-2026.png'],
            ['Red Cross recognition, Oxley-WorldBridge 2026', $img . 'Red-Cross-Oxley-WorldBridge-2026.png'],
        ];
        $st = db()->prepare('INSERT INTO certificates (status, title, image, sort_order, created_by, updated_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)');
        foreach ($certs as $i => [$title, $image]) {
            $st->execute(['published', $title, $image, ($i + 1) * 10, $userId, $userId, $t, $t]);
        }
    }
}
