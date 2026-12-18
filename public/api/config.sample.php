<?php
/**
 * WorldBridge content dashboard: configuration.
 *
 * 1. Copy this file to your cPanel HOME folder (the folder that contains public_html,
 *    NOT inside public_html) and rename it to:  wb-config.php
 * 2. Fill in the database details you created in cPanel > MySQL Databases.
 *
 * Keeping it outside public_html means it can never be downloaded from the web.
 * See DEPLOY.md for the full steps.
 */
return [
    'db' => [
        'driver' => 'mysql',
        'host' => 'localhost',
        'name' => 'cpaneluser_worldbridge',   // database name, including the cPanel prefix
        'user' => 'cpaneluser_wbadmin',       // database user, including the cPanel prefix
        'pass' => 'paste-the-database-password-here',
    ],

    // A secret you choose. The one-time setup page asks for it, so nobody else can create the
    // first admin account before you do. Use any long random text (20+ characters).
    'setup_key' => 'replace-with-a-long-random-secret',

    // The site's main address, exactly as you want it in Google (https, with or without www),
    // no slash at the end. Used for the sitemap, canonical addresses and link previews.
    'site_url' => 'https://www.example.com',

    // Largest image editors can upload, in MB. The server's own upload_max_filesize
    // (cPanel > MultiPHP INI Editor) must be at least this big.
    'max_upload_mb' => 5,

    // Where uploaded images are stored. The defaults (public_html/uploads, served at /uploads)
    // are right for a normal cPanel setup, so these lines can stay commented out.
    // 'uploads_dir' => '/home/cpaneluser/public_html/uploads',
    // 'uploads_url' => '/uploads',
];
