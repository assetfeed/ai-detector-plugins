<?php

namespace MediaWiki\Extension\AIDetector;

use MediaWiki\Api\ApiBase;
use MediaWiki\Http\HttpRequestFactory;
use MediaWiki\Title\Title;
use Wikimedia\ParamValidator\ParamValidator;

/**
 * action=aidetector: forwards the editor's text to AssetFeed with the key from $wgAIDetectorApiKey.
 * POST only, CSRF token, a named logged-in user with the aidetector-use right and edit rights on the title.
 */
class ApiAIDetector extends ApiBase {
	/** @var HttpRequestFactory */
	private $httpRequestFactory;

	public function __construct( $main, $action, HttpRequestFactory $httpRequestFactory ) {
		parent::__construct( $main, $action );
		$this->httpRequestFactory = $httpRequestFactory;
	}

	public function execute() {
		$user = $this->getUser();
		if ( !$user->isNamed() ) {
			$this->dieWithError( 'apierror-mustbeloggedin-generic', 'mustbeloggedin' );
		}
		$this->checkUserRightsAny( 'aidetector-use' );

		$params = $this->extractRequestParams();
		$title = Title::newFromText( $params['title'] );
		if ( !$title || !$title->canExist() ) {
			$this->dieWithError( [ 'apierror-invalidtitle', wfEscapeWikiText( $params['title'] ) ] );
		}
		$actions = $title->exists() ? [ 'edit' ] : [ 'edit', 'create' ];
		$this->checkTitleUserPermissions( $title, $actions );

		if ( $user->pingLimiter( 'aidetector' ) ) {
			$this->dieWithError( 'apierror-ratelimited', 'ratelimited' );
		}

		$config = $this->getConfig();
		$client = new Client(
			(string)$config->get( 'AIDetectorApiKey' ),
			new HttpSender( $this->httpRequestFactory ),
			(string)$config->get( 'AIDetectorEndpoint' )
		);
		[ $status, $body ] = $client->check( $params['text'] );

		// The body goes out as a JSON string: the Action API would rewrite booleans and empty lists in a nested array.
		$this->getResult()->addValue( null, $this->getModuleName(), [ 'status' => $status, 'body' => json_encode( $body ) ] );
	}

	public function mustBePosted() {
		return true;
	}

	public function needsToken() {
		return 'csrf';
	}

	public function isInternal() {
		return false;
	}

	public function getAllowedParams() {
		return [
			'title' => [ ParamValidator::PARAM_TYPE => 'string', ParamValidator::PARAM_REQUIRED => true ],
			'text' => [ ParamValidator::PARAM_TYPE => 'text', ParamValidator::PARAM_REQUIRED => true ],
		];
	}

	protected function getExamplesMessages() {
		return [ 'action=aidetector&title=Sandbox&text=Some+text&token=123ABC' => 'apihelp-aidetector-example-1' ];
	}
}
