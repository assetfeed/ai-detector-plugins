<?php

namespace tiny_aidetector;

use editor_tiny\plugin;
use editor_tiny\plugin_with_buttons;

/** The Check for AI writing button. It is shown to users who have tiny/aidetector:use in the editor's context. */
class plugininfo extends plugin implements plugin_with_buttons {
    public static function get_available_buttons(): array {
        return [
            'tiny_aidetector/aidetector',
        ];
    }
}
