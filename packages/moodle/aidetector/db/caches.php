<?php
// Caches of tiny_aidetector: the check times of each user, for the rate limit.

defined('MOODLE_INTERNAL') || die();

$definitions = [
    'throttle' => [
        'mode' => cache_store::MODE_APPLICATION,
        'simplekeys' => true,
        'simpledata' => true,
        'ttl' => 60,
    ],
];
