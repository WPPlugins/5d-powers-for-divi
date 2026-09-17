<?php
/** Preserve settings and hand off activation from former plugin directories. */
if ( ! defined( 'ABSPATH' ) ) { exit; }
function fivedp_activate( $network_wide = false ) { // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedFunctionFound -- FIVEDP is the historical project prefix required by the activation hook.
    if ( defined( 'DIVI_POWERS_PRO_VERSION' ) && version_compare( DIVI_POWERS_PRO_VERSION, '0.22.7', '<' ) ) {
        wp_die( esc_html__( 'Update 5D Powers for Divi Pro to 0.22.7 or newer before activating 5D Powers for Divi. Your existing installation and data have not been changed.', '5d-powers-for-divi' ) );
    }
    $legacy_plugins = array( 'divi-powers/divi-powers.php', 'powers-for-divi/powers-for-divi.php' );
    foreach ( $legacy_plugins as $legacy ) {
        if ( is_multisite() && is_plugin_active_for_network( $legacy ) && ! $network_wide ) {
            wp_die( esc_html__( 'Ask the network administrator to activate 5D Powers for Divi for the network because the previous plugin is network active.', '5d-powers-for-divi' ) );
        }
    }
    foreach ( $legacy_plugins as $legacy ) {
        if ( is_plugin_active( $legacy ) ) { deactivate_plugins( $legacy, true, $network_wide ? true : false ); }
    }
    // On the activation request the old plugin may already own the shared classes.
    // Initialization and data migration run from the new source on the next request.
    if ( defined( 'DIVI_POWERS_FILE' ) && '5d-powers-for-divi.php' === basename( DIVI_POWERS_FILE ) ) {
        Divi_Powers_Plugin::activate();
    }
}
