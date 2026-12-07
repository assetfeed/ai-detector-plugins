<?php
// Admin settings of tiny_aidetector (Site administration > Plugins > Text editors > TinyMCE editor > AI detector).

defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig && $ADMIN->fulltree) {
    $settings->add(new admin_setting_configpasswordunmask(
        'tiny_aidetector/apikey',
        new lang_string('apikey', 'tiny_aidetector'),
        new lang_string('apikey_desc', 'tiny_aidetector'),
        '',
    ));
    $settings->add(new admin_setting_configtext(
        'tiny_aidetector/endpoint',
        new lang_string('endpoint', 'tiny_aidetector'),
        new lang_string('endpoint_desc', 'tiny_aidetector'),
        '',
        PARAM_URL,
    ));
}
