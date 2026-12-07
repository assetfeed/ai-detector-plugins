<?php
// Capabilities of tiny_aidetector.

defined('MOODLE_INTERNAL') || die();

$capabilities = [
    'tiny/aidetector:use' => [
        'captype' => 'read',
        'contextlevel' => CONTEXT_MODULE,
        'archetypes' => [
            'editingteacher' => CAP_ALLOW,
            'manager' => CAP_ALLOW,
        ],
    ],
];
