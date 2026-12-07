<?php
/**
 * Plugin Name: 5D Powers for Divi
 * Plugin URI:  https://divipowers.com
 * Description: Build richer Divi 5 sites with native interactions, AI assistant connections, checkout tools, and basic funnels.
 * Version:     0.23.14
 * Author:      5D Creations
 * Text Domain: 5d-powers-for-divi
 * Requires at least: 6.5
 * Requires PHP: 7.4
 * License:     GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once __DIR__ . '/includes/legacy-activation.php';
register_activation_hook( __FILE__, 'fivedp_activate' );

if ( defined( 'DIVI_POWERS_VERSION' ) ) {
	return;
}

define( 'DIVI_POWERS_VERSION', '0.23.14' );
define( 'DIVI_POWERS_EDITION', 'lite' );
define( 'FIVEDP_RECORD_TYPES', true ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedConstantFound -- FIVEDP is the shared Lite/Pro compatibility prefix.
define( 'DIVI_POWERS_FILE', __FILE__ );
define( 'DIVI_POWERS_PATH', plugin_dir_path( __FILE__ ) );
define( 'DIVI_POWERS_URL', plugin_dir_url( __FILE__ ) );

// Shared media belongs to Free, independently of any connector/license or
// feature flag. Reuse a preloaded legacy service safely during migration.
if ( ! class_exists( 'Divi_Powers_Media_Upload', false ) ) {
	require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-media-upload.php';
}
if ( defined( 'Divi_Powers_Media_Upload::API_VERSION' ) && Divi_Powers_Media_Upload::API_VERSION >= 1 ) {
	define( 'DIVI_POWERS_MEDIA_UPLOAD_API_VERSION', Divi_Powers_Media_Upload::API_VERSION );
	( new Divi_Powers_Media_Upload() )->register();
}

require_once DIVI_POWERS_PATH . 'includes/class-fivedp-data-migration.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-plugin.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-openai.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-native-layouts.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-admin.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-admin-utilities.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-site-utilities.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-password-screen.php';
Divi_Powers_Password_Screen::register();
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-support.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-onboarding.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-power-map.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-design-library.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-divi-integration.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-builder-bridge.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-layout-tools.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-builder-ai.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-mailchimp-tags.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-funnel-meta.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-free-commerce-utilities.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-free-checkout.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-free-funnel.php';
require_once DIVI_POWERS_PATH . 'includes/class-divi-powers-free-connection.php';


add_action(
	'plugins_loaded',
	static function () {
		Divi_Powers_Plugin::instance()->boot();
	},
	5
);

// Let Pro or the already active standalone AI Connector retain the endpoint.
add_action( 'plugins_loaded', array( 'Divi_Powers_Free_Connection', 'boot' ), 30 );
add_action( 'init', array( 'Divi_Powers_Free_Connection', 'authenticate_mcp_before_init' ), -1000 );
