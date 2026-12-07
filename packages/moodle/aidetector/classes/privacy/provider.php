<?php

namespace tiny_aidetector\privacy;

use core_privacy\local\metadata\collection;

/** Nothing is stored; the text of a check goes to the AssetFeed API. */
class provider implements \core_privacy\local\metadata\provider {
    public static function get_metadata(collection $collection): collection {
        $collection->add_external_location_link('api.assetfeed.com', [
            'text' => 'privacy:metadata:external:text',
        ], 'privacy:metadata:external');

        return $collection;
    }
}
