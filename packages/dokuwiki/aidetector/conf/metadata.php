<?php
/**
 * Setting types of the AI Detector plugin. The key is a password field: the settings page never shows it back.
 */
$meta['apikey']   = ['password'];
$meta['endpoint'] = ['string', '_pattern' => '#^(https://\S+|http://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(/\S*)?)?$#'];
$meta['groups']   = ['string'];
