<?php

namespace MediaWiki\Extension\AIDetector;

use MediaWiki\Output\Hook\BeforePageDisplayHook;

class Hooks implements BeforePageDisplayHook {
	/** The editor script goes on the source editor only, for users who may use the check. */
	public function onBeforePageDisplay( $out, $skin ): void {
		if ( in_array( $out->getActionName(), [ 'edit', 'submit' ], true )
			&& $out->getUser()->isNamed()
			&& $out->getAuthority()->isAllowed( 'aidetector-use' )
		) {
			$out->addModules( 'ext.aidetector' );
		}
	}
}
