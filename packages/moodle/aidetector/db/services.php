<?php
// External functions of tiny_aidetector.

defined('MOODLE_INTERNAL') || die();

$functions = [
    'tiny_aidetector_check_text' => [
        'classname' => 'tiny_aidetector\external\check_text',
        'methodname' => 'execute',
        'description' => 'Check a text for AI writing with the AssetFeed AI detector',
        'type' => 'read',
        'ajax' => true,
        'loginrequired' => true,
        'capabilities' => 'tiny/aidetector:use',
    ],
];
