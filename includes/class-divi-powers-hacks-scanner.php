<?php
/**
 * Read-only inventory of Divi Hacks settings and content references.
 *
 * @package DiviPowers
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Divi_Powers_Hacks_Scanner {
	private const PAGE = 'divi-powers-hacks-migrator';
	private const BATCH = 50;
	private const CONTENT_FILTER = "post_type NOT IN ('revision','attachment') AND post_status NOT IN ('auto-draft','trash')";
	private const CSS_OPTION = 'divi_powers_hacks_compatibility_css';
	private const SWITCH_ACTION = 'divi_powers_hacks_set_legacy_switch';
	private const CSS_ACTION = 'divi_powers_hacks_save_css';
	private const CSS_PACKS = array(
		'image-shapes'       => 'hacks-compatibility',
		'module-shapes'      => 'hacks-compatibility',
		'tabs'               => 'hacks-compatibility',
		'menu-styles'        => 'hacks-compatibility',
		'menu-columns'       => 'hacks-compatibility',
		'text-effects'       => 'hacks-compatibility/text-effects',
		'image-filters'      => 'hacks-compatibility/image-filters',
		'module-decoration'  => 'hacks-compatibility/module-decoration',
		'blurb-styles'       => 'hacks-compatibility/blurb-styles',
		'testimonial-styles' => 'hacks-compatibility/testimonial-styles',
		'table-styles'       => 'hacks-compatibility/table-styles',
		'parallax-overlay'   => 'hacks-compatibility/parallax-overlay',
		'background-blur'    => 'hacks-compatibility/background-blur',
		'custom-dividers'    => 'custom-dividers',
	);
	private const LEGACY_CSS_SWITCHES = array(
		'image-shapes'       => 'dh_image-shapes',
		'module-shapes'      => 'dh_element-shapes',
		'tabs'               => 'dh_custom-tab-alignment',
		'menu-styles'        => 'dh_custom-menu-styles',
		'menu-columns'       => 'dh_nav-columns',
		'text-effects'       => 'dh_text-styles',
		'image-filters'      => 'dh_instagram-filters',
		'module-decoration'  => 'dh_module-styles',
		'blurb-styles'       => 'dh_blurb-styles',
		'testimonial-styles' => 'dh_testimonial-styles',
		'table-styles'       => 'dh_custom-tables',
		'parallax-overlay'   => 'dh_gradient-overlay-parallax',
		'background-blur'    => 'dh_blur-parallax-bg',
		'custom-dividers'    => 'dh_custom-dividers',
	);

	public static function register() {
		add_action( 'wp_ajax_divi_powers_hacks_scan_batch', array( self::class, 'ajax_batch' ) );
		add_action( 'wp_ajax_' . self::SWITCH_ACTION, array( self::class, 'ajax_legacy_switch' ) );
		add_action( 'wp_ajax_' . self::CSS_ACTION, array( self::class, 'ajax_css_pack' ) );
		add_action( 'admin_post_' . self::CSS_ACTION, array( self::class, 'save_css_packs' ) );
		if ( self::css_packs() ) {
			add_filter( 'body_class', array( self::class, 'compatibility_classes' ) );
			add_action( 'wp_enqueue_scripts', array( self::class, 'enqueue_compatibility_css' ) );
		}
	}

	private static function css_packs(): array {
		$saved = get_option( self::CSS_OPTION, array() );
		return is_array( $saved ) ? array_values( array_intersect( array_keys( self::CSS_PACKS ), array_filter( $saved, 'is_string' ) ) ) : array();
	}

	public static function compatibility_classes( array $classes ): array {
		foreach ( self::css_packs() as $pack ) {
			$classes[] = 'dp-hacks-css-' . $pack;
		}
		return $classes;
	}

	public static function enqueue_compatibility_css() {
		$styles = array_unique( array_intersect_key( self::CSS_PACKS, array_flip( self::css_packs() ) ) );
		foreach ( $styles as $file ) {
			if ( 'custom-dividers' === $file ) {
				Divi_Powers_Divi_Integration::enqueue_divider_assets();
				continue;
			}
			wp_enqueue_style( 'divi-powers-' . str_replace( '/', '-', $file ), DIVI_POWERS_URL . 'assets/css/' . $file . '.css', array(), DIVI_POWERS_VERSION );
		}
	}

	public static function save_css_packs() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You do not have permission to change compatibility styles.', '5d-powers-for-divi' ), '', array( 'response' => 403 ) );
		}
		check_admin_referer( self::CSS_ACTION );
		$packs = isset( $_POST['packs'] ) && is_array( $_POST['packs'] ) ? array_keys( $_POST['packs'] ) : array();
		update_option( self::CSS_OPTION, array_values( array_intersect( array_keys( self::CSS_PACKS ), $packs ) ), false );
		$url = add_query_arg( 'scan', '1', admin_url( 'admin.php?page=' . self::PAGE ) );
		wp_safe_redirect( add_query_arg( '_wpnonce', wp_create_nonce( self::PAGE ), $url ) );
		exit;
	}

	/** Apply a single compatibility choice without leaving the checklist. */
	public static function ajax_css_pack() {
		if ( ! current_user_can( 'manage_options' ) || ! check_ajax_referer( self::PAGE, 'nonce', false ) ) {
			wp_send_json_error( null, 403 );
		}
		$pack = isset( $_POST['pack'] ) && is_string( $_POST['pack'] ) ? sanitize_key( wp_unslash( $_POST['pack'] ) ) : '';
		$enable = isset( $_POST['enable'] ) && '1' === $_POST['enable'];
		if ( ! isset( self::CSS_PACKS[ $pack ] ) ) {
			wp_send_json_error( null, 400 );
		}
		$previous = self::css_packs();
		$packs = $enable ? array_unique( array_merge( $previous, array( $pack ) ) ) : array_diff( $previous, array( $pack ) );
		update_option( self::CSS_OPTION, array_values( $packs ), false );
		$saved = self::css_packs();
		if ( $enable !== in_array( $pack, $saved, true ) ) {
			wp_send_json_error( null, 500 );
		}
		wp_send_json_success( $saved );
	}

	/** Only expose standalone registry switches. Customizer choices stay in their original UI. */
	private static function standalone_switches( array $catalog ): array {
		$by_feature = array();
		$uses = array_count_values( array_column( $catalog['switches'], 'option' ) );
		foreach ( $catalog['switches'] as $switch ) {
			if ( ! empty( $switch['auto_on'] ) ) {
				continue;
			}
			foreach ( $switch['decisions'] as $id ) {
				$by_feature[ $id ][] = $switch;
			}
		}
		$result = array();
		foreach ( $by_feature as $id => $switches ) {
			$switch = $switches[0];
			if ( 1 === count( $switches ) && 1 === $uses[ $switch['option'] ] && 1 === count( $switch['decisions'] ) &&
				! empty( $switch['body_class'] ) && ! in_array( $id, array( 'P21', 'P59' ), true ) ) {
				$result[ $id ] = $switch['option'];
			}
		}
		return $result;
	}

	public static function ajax_legacy_switch() {
		if ( ! current_user_can( 'manage_options' ) || ! check_ajax_referer( self::PAGE, 'nonce', false ) ) {
			wp_send_json_error( null, 403 );
		}
		$id = isset( $_POST['feature'] ) && is_string( $_POST['feature'] ) ? wp_unslash( $_POST['feature'] ) : '';
		$enable = isset( $_POST['enable'] ) && is_string( $_POST['enable'] ) ? $_POST['enable'] : '';
		$catalog = json_decode( file_get_contents( __DIR__ . '/divi-hacks-scan-catalog.json' ), true );
		$option = is_array( $catalog ) ? ( self::standalone_switches( $catalog )[ $id ] ?? '' ) : '';
		if ( ! $option || ! is_callable( 'dh_switch_setting_set' ) || ! in_array( $enable, array( '0', '1' ), true ) ) {
			wp_send_json_error( null, 400 );
		}
		$current = get_option( $option, null );
		if ( ! in_array( $current, array( 0, 1, '0', '1' ), true ) ) {
			wp_send_json_error( null, 409 );
		}
		if ( (string) $current !== $enable && ! dh_switch_setting_set( substr( $option, 3 ), $enable ) ) {
			wp_send_json_error( null, 409 );
		}
		if ( $enable !== (string) get_option( $option ) ) {
			wp_send_json_error( null, 500 );
		}
		wp_send_json_success( array( 'enabled' => '1' === $enable ) );
	}

	private static function css_pack_labels(): array {
		return array(
			'image-shapes'  => __( 'Image Shapes and Crops', '5d-powers-for-divi' ),
			'module-shapes' => __( 'Module Background Shapes', '5d-powers-for-divi' ),
			'tabs'          => __( 'Custom Tabs Placement and Alignment', '5d-powers-for-divi' ),
			'menu-styles'   => __( 'Custom Menu Module Styles', '5d-powers-for-divi' ),
			'menu-columns'  => __( 'Menu Dropdown Columns', '5d-powers-for-divi' ),
			'text-effects'       => __( 'Legacy Text Effects', '5d-powers-for-divi' ),
			'image-filters'      => __( 'Instagram-Style Image Filters', '5d-powers-for-divi' ),
			'module-decoration'  => __( 'Module Borders, Bevels, and Shadows', '5d-powers-for-divi' ),
			'blurb-styles'       => __( 'Blurb Styles', '5d-powers-for-divi' ),
			'testimonial-styles' => __( 'Testimonial Styles', '5d-powers-for-divi' ),
			'table-styles'       => __( 'Table Colors, Borders, and Gradients', '5d-powers-for-divi' ),
			'parallax-overlay'   => __( 'Parallax Gradient Overlays', '5d-powers-for-divi' ),
			'background-blur'    => __( 'Background Blur', '5d-powers-for-divi' ),
			'custom-dividers'    => __( 'Custom Dividers', '5d-powers-for-divi' ),
		);
	}

	private static function render_css_packs() {
		$active = self::css_packs();
		$legacy = array_map( static function ( $option ) {
			$value = get_option( $option, null );
			return null === $value ? 'unset' : ( $value ? 'on' : 'off' );
		}, self::LEGACY_CSS_SWITCHES );
		$legacy_status = array(
			'on'    => __( 'Divi Hacks: On', '5d-powers-for-divi' ),
			'off'   => __( 'Divi Hacks: Off', '5d-powers-for-divi' ),
			'unset' => __( 'Divi Hacks: No saved switch', '5d-powers-for-divi' ),
		);
		$labels = self::css_pack_labels();
		$enabled_labels = array_intersect_key( $labels, array_filter( $legacy, static function ( $state ) {
			return 'on' === $state;
		} ) );
		$labels = $enabled_labels + $labels;
		?>
		<section class="dp-hacks-panel">
			<h2><?php esc_html_e( 'Keep legacy styles with compatibility CSS', '5d-powers-for-divi' ); ?></h2>
			<p><?php esc_html_e( 'The Divi Hacks status shows the saved dashboard switch. Use the checkboxes to choose which compatibility styles Divi Powers should load. Keep your layout classes and compare the result on staging.', '5d-powers-for-divi' ); ?></p>
			<?php if ( ! function_exists( 'dh_switch_plugin_styles' ) ) : ?>
				<p><?php esc_html_e( 'Divi Hacks is inactive. The labels below reflect any saved switches.', '5d-powers-for-divi' ); ?></p>
			<?php endif; ?>
			<form action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" method="post">
				<input type="hidden" name="action" value="<?php echo esc_attr( self::CSS_ACTION ); ?>">
				<?php wp_nonce_field( self::CSS_ACTION ); ?>
				<fieldset class="dp-hacks-css-packs">
					<legend class="screen-reader-text"><?php esc_html_e( 'Compatibility styles', '5d-powers-for-divi' ); ?></legend>
					<?php foreach ( $labels as $slug => $label ) : ?>
						<label>
							<input type="checkbox" name="packs[<?php echo esc_attr( $slug ); ?>]" value="1" aria-describedby="dp-hacks-legacy-<?php echo esc_attr( $slug ); ?>" <?php checked( in_array( $slug, $active, true ) ); ?>>
							<span><?php echo esc_html( $label ); ?>
								<small id="dp-hacks-legacy-<?php echo esc_attr( $slug ); ?>" class="dp-hacks-switch-status" data-state="<?php echo esc_attr( $legacy[ $slug ] ); ?>"><?php echo esc_html( $legacy_status[ $legacy[ $slug ] ] ); ?></small>
							</span>
						</label>
					<?php endforeach; ?>
				</fieldset>
				<button type="submit" class="button"><?php esc_html_e( 'Save compatibility styles', '5d-powers-for-divi' ); ?></button>
			</form>
		</section>
		<?php
	}

	public static function add_menu() {
		add_submenu_page(
			'divi-powers',
			__( 'Divi Hacks Migrator', '5d-powers-for-divi' ),
			__( 'Divi Hacks Migrator', '5d-powers-for-divi' ),
			'manage_options',
			self::PAGE,
			array( self::class, 'render' )
		);
	}

	/** Return setting names only. Some legacy options contain credentials or arbitrary code. */
	public static function setting_names( array $catalog ): array {
		global $wpdb;
		$known = array_fill_keys( $catalog['settings'], true );
		$names = $wpdb->get_col(
			$wpdb->prepare(
				"SELECT option_name FROM {$wpdb->options} WHERE option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s OR option_name LIKE %s ORDER BY option_name",
				$wpdb->esc_like( 'dh_' ) . '%',
				$wpdb->esc_like( 'dh-' ) . '%',
				$wpdb->esc_like( 'divi_hacks_' ) . '%',
				$wpdb->esc_like( 'divi-hacks-' ) . '%',
				$wpdb->esc_like( 'theme_mods_' ) . '%'
			)
		);
		$found = array();
		foreach ( $names as $name ) {
			if ( 0 !== strpos( $name, 'theme_mods_' ) ) {
				$found[] = array( 'source' => 'wp_options', 'key' => $name );
				continue;
			}
			$mods = get_option( $name, array() );
			foreach ( array_keys( is_array( $mods ) ? $mods : array() ) as $key ) {
				if ( isset( $known[ $key ] ) || preg_match( '/^(?:dh[-_]|divi[-_]hacks[-_])/i', (string) $key ) ) {
					$found[] = array( 'source' => $name, 'key' => $key );
				}
			}
		}
		return $found;
	}

	/** Match the legacy registry's switch check without exposing saved values. */
	public static function enabled_switches( array $catalog ): array {
		$rows = array();
		foreach ( $catalog['switches'] as $switch ) {
			if ( ! empty( $switch['auto_on'] ) || '1' != get_option( $switch['option'], '0' ) ) {
				continue;
			}
			$rows[] = array(
				$switch['title'],
				$switch['option'],
				$switch['frontend'] && $switch['body_class'] ? $switch['body_class'] : '—',
				self::decision_text( $switch['decisions'] ?? array(), $catalog ),
			);
		}
		return $rows;
	}

	/** Auto-on entries belong in the report even when they have no saved switch. */
	public static function auto_on_features( array $catalog ): array {
		$rows = array();
		foreach ( $catalog['switches'] as $switch ) {
			if ( ! empty( $switch['auto_on'] ) ) {
				$rows[] = array( $switch['title'], $switch['option'], self::decision_text( $switch['decisions'] ?? array(), $catalog ) );
			}
		}
		return $rows;
	}

	private static function decision_text( array $ids, array $catalog ): string {
		$actions = array();
		foreach ( array_unique( $ids ) as $id ) {
			$decision = $catalog['decisions'][ $id ] ?? null;
			if ( $decision ) {
				$actions[] = $decision['route'] . ' — ' . $decision['action'];
			}
		}
		return implode( ' ', $actions );
	}

	private static function setting_rows( array $catalog ): array {
		$rows = array();
		foreach ( self::setting_names( $catalog ) as $setting ) {
			$action = self::decision_text( $catalog['setting_decisions'][ $setting['key'] ] ?? array(), $catalog );
			$rows[] = array(
				$setting['source'],
				$setting['key'],
				$action ?: __( 'Check which legacy feature owns this setting. If it is still used, record its behavior and replace it before cutover. The saved value is excluded from the report.', '5d-powers-for-divi' ),
			);
		}
		return $rows;
	}

	/** Describe existing import paths without running them or changing their settings. */
	public static function migration_preview( bool $pro_active ): array {
		$rows = array();
		$collapse = get_option( 'dh_collapse-mobile-submenus', null );
		$menu_style = get_theme_mod( 'dh_custom_mobile_menu', null );
		if ( null !== $collapse || null !== $menu_style ) {
			$menu_style_labels = array(
				'divi-hacks-mobile-menu-fullscreen' => __( 'Full screen', '5d-powers-for-divi' ),
				'divi-hacks-mobile-menu-slide-in'   => __( 'Slide in', '5d-powers-for-divi' ),
				'default-mobile-menu'             => __( 'Native menu', '5d-powers-for-divi' ),
			);
			$layout = is_string( $menu_style ) && isset( $menu_style_labels[ $menu_style ] )
				? $menu_style_labels[ $menu_style ]
				: ( null === $menu_style ? __( 'No legacy layout saved', '5d-powers-for-divi' ) : __( 'Unmapped legacy layout', '5d-powers-for-divi' ) );
			$rows['mobile-menu'] = array(
				__( 'Mobile Menu', '5d-powers-for-divi' ),
				sprintf(
					/* translators: 1: legacy menu layout, 2: submenu collapse status. */
					__( '%1$s. Collapse submenus: %2$s.', '5d-powers-for-divi' ),
					$layout,
					null === $collapse ? __( 'No value saved', '5d-powers-for-divi' ) : ( empty( $collapse ) ? __( 'Off', '5d-powers-for-divi' ) : __( 'On', '5d-powers-for-divi' ) )
				),
				self::import_status( 'divi_powers_mobile_menu', $pro_active ),
				self::replacement_summary( 'mobile_menu', $pro_active ),
				__( 'Compare the layout and submenu behavior. The existing importer carries over these choices and uses default styling. Review legacy colors, icons, and spacing separately.', '5d-powers-for-divi' ),
			);
		}

		$preloader_enabled = get_theme_mod( 'dh_preloader_enabler_switch', null );
		if ( null !== $preloader_enabled || null !== get_theme_mod( 'dh_preloader_icon', null ) || false !== get_option( 'dh_preloader_bg_color', false ) ) {
			$rows['preloader'] = array(
				__( 'Preloader', '5d-powers-for-divi' ),
				null === $preloader_enabled ? __( 'Legacy appearance saved; no enable switch found.', '5d-powers-for-divi' ) : ( empty( $preloader_enabled ) ? __( 'Legacy preloader disabled.', '5d-powers-for-divi' ) : __( 'Legacy preloader enabled.', '5d-powers-for-divi' ) ),
				self::import_status( 'divi_powers_preloader', $pro_active ),
				self::replacement_summary( 'preloader', $pro_active ),
				__( 'Compare the built-in loader, colors, and transition. Review custom loader HTML or CSS separately.', '5d-powers-for-divi' ),
			);
		}
		return $rows;
	}

	/** Only report the replacement's public layout and toggle choices. */
	private static function replacement_summary( string $feature, bool $pro_active ): string {
		$settings = get_option( 'divi_powers_' . $feature, false );
		if ( ! $pro_active || ! is_array( $settings ) ) {
			return __( 'No active replacement settings to compare.', '5d-powers-for-divi' );
		}
		$enabled = empty( $settings['enabled'] ) ? __( 'Off', '5d-powers-for-divi' ) : __( 'On', '5d-powers-for-divi' );
		if ( 'mobile_menu' === $feature ) {
			$layouts = array(
				'native'     => __( 'Native menu', '5d-powers-for-divi' ),
				'slide'      => __( 'Slide in', '5d-powers-for-divi' ),
				'fullscreen' => __( 'Full screen', '5d-powers-for-divi' ),
			);
			$style = $settings['style'] ?? 'native';
			return sprintf(
				/* translators: 1: Divi Powers toggle, 2: menu layout, 3: collapse toggle. */
				__( 'Power: %1$s. Layout: %2$s. Collapse submenus: %3$s.', '5d-powers-for-divi' ),
				$enabled,
				is_string( $style ) && isset( $layouts[ $style ] ) ? $layouts[ $style ] : __( 'Other layout', '5d-powers-for-divi' ),
				! empty( $settings['collapse_submenus'] ?? 1 ) ? __( 'On', '5d-powers-for-divi' ) : __( 'Off', '5d-powers-for-divi' )
			);
		}
		return sprintf(
			/* translators: %s: whether the replacement preloader is enabled. */
			__( 'Power: %s.', '5d-powers-for-divi' ),
			$enabled
		);
	}

	private static function import_status( string $option, bool $pro_active ): string {
		if ( ! $pro_active ) {
			return __( 'Replacement requires Pro', '5d-powers-for-divi' );
		}
		return false !== get_option( $option, false )
			? __( 'Divi Powers settings already exist', '5d-powers-for-divi' )
			: __( 'Existing Pro importer available', '5d-powers-for-divi' );
	}

	/** Classify usage candidates per record; unknown features stay pending review. */
	public static function content_migration_notes( array $matches, array $divider_classes = array(), string $content_type = '', array $guides = array() ): string {
		$notes = array();
		$aliases = array( '[user-display-name', '[user-first-name', '[user-last-name', '[user-username', '[user-email', '[user-avatar' );
		if ( array_intersect( $aliases, $matches ) ) {
			$options = get_option( Divi_Powers_Plugin::OPTION_KEY, array() );
			$enabled = $options['current_user_shortcodes'] ?? Divi_Powers_Plugin::defaults()['current_user_shortcodes'];
			$notes[] = $enabled
				? __( 'Free supports the detected current-user aliases. Compare signed-in and signed-out output on staging.', '5d-powers-for-divi' )
				: __( 'Free supports the detected current-user aliases. The Current User Shortcodes Power is disabled.', '5d-powers-for-divi' );
		}
		$divider_variables = array(
			'--bottom-divider-color', '--bottom-divider-height', '--bottom-divider-width', '--bottom-divider-margin',
			'--top-divider-color', '--top-divider-height', '--top-divider-width', '--top-divider-margin',
		);
		$divider_flips = array( 'top-flip-x', 'top-flip-y', 'top-flip-xy', 'bottom-flip-x', 'bottom-flip-y', 'bottom-flip-xy' );
		if ( array_intersect( $divider_classes, $matches ) ) {
			$notes[] = __( 'Custom Dividers can attach a shape to the top or bottom of a section, row, column, or module. Preserve the element that owns the divider, its edge and flip, and its color, height, width, and margin.', '5d-powers-for-divi' );
			if ( 'et_header_layout' === $content_type ) {
				$notes[] = __( 'Keep the replacement in the Theme Builder header so it follows that header across its assigned pages.', '5d-powers-for-divi' );
			}
		} elseif ( array_intersect( $divider_variables, $matches ) ) {
			$notes[] = __( 'Divider CSS variables detected. Confirm which element renders a divider before converting this layout.', '5d-powers-for-divi' );
		} elseif ( array_intersect( $divider_flips, $matches ) ) {
			$notes[] = __( 'Legacy divider flip class detected. Confirm which divider it modifies before converting this layout.', '5d-powers-for-divi' );
		}
		if ( array_intersect( array( 'custom-lightbox-popups', 'custom-reveals', 'tooltips' ), $guides ) ) {
			$notes[] = __( 'Match each trigger to its content by the shared class suffix. Verify the interaction and its responsive behavior together.', '5d-powers-for-divi' );
		}
		return implode( ' ', $notes );
	}

	private static function content_pattern( array $catalog ): string {
		$tokens = array_merge( $catalog['classes'], $catalog['variables'] );
		$literal = static function ( $value ) {
			return preg_quote( $value, '~' );
		};
		return '~(?<![\w-])(?:' . implode( '|', array_map( $literal, $tokens ) ) . ')(?![\w-])|\[(?:'
			. implode( '|', array_map( $literal, $catalog['shortcodes'] ) ) . ')(?=[\s\]/])~';
	}

	private static function detect( string $value, string $pattern ): array {
		preg_match_all( $pattern, $value, $matches );
		return array_values( array_unique( $matches[0] ) );
	}

	/** Read class fields in rendered HTML, Divi 4 shortcodes, and saved Divi 5 JSON. */
	private static function class_fields( string $value, bool $menu_meta = false ): array {
		$value = str_replace( '\\"', '"', html_entity_decode( $value, ENT_QUOTES, 'UTF-8' ) );
		preg_match_all(
			'~(?<![\w-])(?:class|module_class(?:_\d+)?)\s*=\s*(?:"([^"]+)"|\'([^\']+)\')|"(?:class|className)"\s*:\s*"([^"]+)"~',
			$value,
			$matches,
			PREG_SET_ORDER
		);
		$fields = array();
		foreach ( $matches as $match ) {
			$fields[] = $match[3] ?? ( $match[2] ?? $match[1] );
		}
		if ( $menu_meta ) {
			preg_match_all( '~s:\d+:"([\w\s-]+)"~', $value, $menu_classes );
			$fields = array_merge( $fields, $menu_classes[1], array( $value ) );
		}
		return preg_split( '/\s+/', implode( ' ', $fields ), -1, PREG_SPLIT_NO_EMPTY );
	}

	private static function class_family( string $token, array $families ): string {
		foreach ( $families as $prefix => $guide ) {
			$suffix_pattern = in_array( $prefix, array( 'showit-', 'hideit-' ), true ) ? '/^[0-9:+-]+$/D' : '/^[\w-]+$/D';
			if ( 0 === strpos( $token, $prefix ) && preg_match( $suffix_pattern, substr( $token, strlen( $prefix ) ) ) ) {
				return $guide;
			}
		}
		return '';
	}

	private static function documented_classes( string $value, array $class_tokens, array $families, bool $menu_meta = false ): array {
		$found = array();
		foreach ( self::class_fields( $value, $menu_meta ) as $token ) {
			if ( isset( $class_tokens[ $token ] ) || self::class_family( $token, $families ) ) {
				$found[] = $token;
			}
		}
		return $found;
	}

	private static function guide_slugs( array $matches, array $catalog ): array {
		$guides = array();
		foreach ( $matches as $token ) {
			$guides = array_merge( $guides, $catalog['documented_classes'][ $token ] ?? array() );
			$guide  = self::class_family( $token, $catalog['class_families'] ?? array() );
			if ( $guide ) {
				$guides[] = $guide;
			}
		}
		return array_values( array_unique( $guides ) );
	}

	/** Bounded keyset scan of saved posts and their Divi or menu-related metadata. */
	public static function content_batch( array $catalog, int $after, int $through = PHP_INT_MAX ): array {
		global $wpdb;
		$filter = self::CONTENT_FILTER;
		$posts = $wpdb->get_results(
			$wpdb->prepare(
				"SELECT ID, post_title, post_name, post_type, post_content, (post_password <> '') AS has_password FROM {$wpdb->posts} WHERE ID > %d AND ID <= %d AND {$filter} ORDER BY ID LIMIT %d",
				$after,
				$through,
				self::BATCH + 1
			)
		);
		$has_more = count( $posts ) > self::BATCH;
		$posts    = array_slice( $posts, 0, self::BATCH );
		$pattern  = self::content_pattern( $catalog );
		$classes  = array_fill_keys( $catalog['class_field_tokens'] ?? array(), true );
		$families = $catalog['class_families'] ?? array();
		$rows     = array();
		$legacy_password_screen = '1' == get_option( 'dh_password-protected' );
		foreach ( $posts as $post ) {
			$after = (int) $post->ID;
			$found = array_merge( self::detect( $post->post_content, $pattern ), self::documented_classes( $post->post_content, $classes, $families ) );
			if ( $legacy_password_screen && ! empty( $post->has_password ) ) {
				$found[] = 'post_password';
			}
			if ( 'nav_menu_item' === $post->post_type ) {
				$label_matches = self::detect( html_entity_decode( $post->post_title, ENT_QUOTES, 'UTF-8' ), $pattern );
				$found = array_merge( $found, array_filter( $label_matches, static function ( $match ) {
					return '[' === $match[0];
				} ) );
			}
			if ( 'page' === $post->post_type && preg_match( '/^archive_(?:author|category|cpt|tag)_.+$/D', $post->post_name ) ) {
				$found[] = $post->post_name;
			}
			foreach ( get_post_meta( $after ) as $key => $values ) {
				if ( isset( $catalog['post_meta_decisions'][ $key ] ) ) {
					if ( ! empty( $values[0] ) && is_scalar( $values[0] ) && '' !== trim( (string) $values[0] ) ) {
						$found[] = $key;
					}
					continue;
				}
				if ( ! preg_match( '/^(?:_?et_|_?divi|_menu_item_classes|dh[-_])/i', $key ) ) {
					continue;
				}
				foreach ( $values as $value ) {
					$value = (string) $value;
					$found = array_merge( $found, self::detect( $value, $pattern ), self::documented_classes( $value, $classes, $families, '_menu_item_classes' === $key ) );
				}
			}
			if ( $found ) {
				$rows[] = array( 'id' => $after, 'title' => $post->post_title, 'type' => $post->post_type, 'matches' => array_values( array_unique( $found ) ) );
			}
		}
		return array( 'rows' => $rows, 'scanned' => count( $posts ), 'after' => $after, 'more' => $has_more );
	}

	private static function scan_bounds(): array {
		global $wpdb;
		$filter = self::CONTENT_FILTER;
		$row    = $wpdb->get_row( "SELECT COUNT(*) AS total, MAX(ID) AS through_id FROM {$wpdb->posts} WHERE {$filter}", ARRAY_A );
		return array( 'total' => (int) ( $row['total'] ?? 0 ), 'through' => (int) ( $row['through_id'] ?? 0 ) );
	}

	public static function ajax_batch() {
		if ( ! current_user_can( 'manage_options' ) || ! check_ajax_referer( self::PAGE, 'nonce', false ) ) {
			wp_send_json_error( null, 403 );
		}
		$after   = isset( $_POST['after'] ) && is_scalar( $_POST['after'] ) ? absint( $_POST['after'] ) : 0;
		$through = isset( $_POST['through'] ) && is_scalar( $_POST['through'] ) ? absint( $_POST['through'] ) : 0;
		$catalog = json_decode( file_get_contents( __DIR__ . '/divi-hacks-scan-catalog.json' ), true );
		if ( ! is_array( $catalog ) || $after >= $through ) {
			wp_send_json_error( null, 400 );
		}
		$batch = self::content_batch( $catalog, $after, $through );
		global $wpdb;
		if ( ! empty( $wpdb->last_error ) ) {
			wp_send_json_error( null, 500 );
		}
		ob_start();
		$records = self::content_rows( $batch['rows'], $catalog );
		self::table_rows( $records );
		$batch['records'] = self::wizard_records( $records );
		$batch['html']    = ob_get_clean();
		$batch['matched'] = count( $batch['rows'] );
		unset( $batch['rows'] );
		wp_send_json_success( $batch );
	}

	private static function content_rows( array $rows, array $catalog ): array {
		foreach ( $rows as &$row ) {
			$guides = self::guide_slugs( $row['matches'], $catalog );
			$is_template = in_array( $row['type'], array( 'et_header_layout', 'et_body_layout', 'et_footer_layout' ), true );
			$edit_url   = $is_template ? admin_url( 'admin.php?page=et_theme_builder' ) : get_edit_post_link( $row['id'], 'raw' );
			$edit_label = $is_template ? __( 'Open Theme Builder', '5d-powers-for-divi' ) : __( 'Edit in WordPress', '5d-powers-for-divi' );
			$features = self::match_features( $row['matches'], $catalog );
			$steps = self::location_steps( $row['matches'], $row['type'] );
			$actions = self::layout_actions( $row['matches'], $catalog );
			if ( 'nav_menu_item' === $row['type'] ) {
				$menus = wp_get_object_terms( $row['id'], 'nav_menu', array( 'fields' => 'ids' ) );
				$edit_url = admin_url( 'nav-menus.php' );
				if ( ! is_wp_error( $menus ) && $menus ) {
					$edit_url = add_query_arg( array( 'action' => 'edit', 'menu' => (int) reset( $menus ) ), $edit_url );
				}
				$edit_label = __( 'Open in Appearance → Menus', '5d-powers-for-divi' );
				if ( ! empty( preg_grep( '/^\\[/', $row['matches'] ) ) ) {
					$actions[ __( 'Replace the menu label shortcode', '5d-powers-for-divi' ) ] = __( 'Open this menu item and review its Navigation Label. For a Divi Library layout, rebuild the content inside a Divi 5 Dropdown and verify pointer, keyboard, and phone behavior. For other dynamic labels, verify that a supported replacement renders the expected text before disabling the legacy shortcode.', '5d-powers-for-divi' );
				}
			}
			if ( ! $edit_url && 'et_pb_layout' === $row['type'] ) {
				$edit_url = add_query_arg( 's', $row['title'], admin_url( 'edit.php?post_type=et_pb_layout' ) );
				$edit_label = __( 'Find in Divi Library', '5d-powers-for-divi' );
			}
			$row = array(
				'location' => array(
					'title' => $row['title'] ?: __( 'Untitled', '5d-powers-for-divi' ),
					'id'    => $row['id'],
					'url'   => $edit_url,
					'label' => $edit_label,
				),
				'actions' => $actions,
				'features' => $features,
				'steps' => $steps,
				'evidence' => array(
					'matches' => implode( ', ', $row['matches'] ),
					'notes'   => self::content_migration_notes( $row['matches'], $catalog['divider_classes'], $row['type'], $guides ),
					'guides'  => $guides,
				),
			);
		}
		return $rows;
	}

	/** Give a supported replacement or a verification task for the detected behavior. */
	private static function layout_actions( array $matches, array $catalog ): array {
		$actions = array();
		if ( in_array( 'horizontal-modules', $matches, true ) ) {
			$actions[ __( 'Modules side by side', '5d-powers-for-divi' ) ] = __( 'Find the row with horizontal-modules. For each column whose modules sit side by side, set Layout to Flex, direction to Row, and Align Items to Center. Preserve the row’s column widths and match its module gaps. If the row also uses stack-mobile, set those columns to Column direction on tablet and phone. Compare all three views.', '5d-powers-for-divi' );
		}
		if ( in_array( 'mobile-reverse', $matches, true ) ) {
			$actions[ __( 'Reverse columns on mobile', '5d-powers-for-divi' ) ] = __( 'Open the row with mobile-reverse in the Visual Builder. Set its Layout to Flex and use Column Reverse on tablet and phone. Preserve the desktop layout and verify the reading order at both breakpoints.', '5d-powers-for-divi' );
		}
		if ( in_array( 'full-height-minus-both-headers', $matches, true ) ) {
			$actions[ __( 'Fill the area below the headers', '5d-powers-for-divi' ) ] = __( 'Open the matching element’s Sizing settings. Measure the two visible header bars at each breakpoint and set Min Height to the viewport height minus their combined height, for example calc(100dvh - 120px) when both bars total 120px. Verify that the element still grows with its content.', '5d-powers-for-divi' );
		}
		if ( ! array_diff( array( 'slant-bottom-onbottom', 'bottom-flip-y' ), $matches ) ) {
			$actions[ __( 'Match the vertically flipped bottom slant', '5d-powers-for-divi' ) ] = __( 'Keep slant-bottom-onbottom and bottom-flip-y on the original element. The divider extends down, with its full height on the left and a point at the upper right. Compare its color and dimensions on each assigned header template.', '5d-powers-for-divi' );
		}
		$decisions = self::match_features( $matches, $catalog );
		$unmapped = $decisions['unknown'] ?? array();
		unset( $decisions['unknown'] );
		foreach ( $decisions as $id => $tokens ) {
			$decision = $catalog['decisions'][ $id ];
			$heading = $decision['route'] . ' — ' . $decision['title'];
			$actions[ $heading ] = $decision['action'] . ' ' . sprintf(
				/* translators: %s: legacy classes, shortcodes, or variables detected in saved content. */
				__( 'Detected: %s.', '5d-powers-for-divi' ),
				implode( ', ', $tokens )
			);
		}
		if ( $unmapped ) {
			$actions[ __( 'Verify these remaining references', '5d-powers-for-divi' ) ] = sprintf(
				/* translators: %s: unresolved legacy classes, shortcodes, or variables. */
				__( 'Search this record for %s. Check on staging whether these references still change anything with the corresponding Divi Hacks feature turned off. Keep references that are also used by site CSS or scripts. Rebuild any behavior you still need before cutover.', '5d-powers-for-divi' ),
				implode( ', ', $unmapped )
			);
		}
		return $actions;
	}


	private static function match_features( array $matches, array $catalog ): array {
		$unmapped = array();
		$decisions = array();
		$sitewide = array_fill_keys( $catalog['switch_only_features'] ?? array(), true );
		$body_classes = array_fill_keys( array_column( $catalog['switches'], 'body_class' ), true );
		foreach ( $matches as $token ) {
			$ids = $catalog['token_decisions'][ $token ] ?? array();
			if ( preg_match( '/^archive_(author|category|cpt|tag)_.+$/D', $token, $slug ) && isset( $catalog['archive_slug_decisions'][ $slug[1] ] ) ) {
				$ids[] = $catalog['archive_slug_decisions'][ $slug[1] ];
			}
			$family = self::class_family( $token, $catalog['class_families'] ?? array() );
			if ( isset( $catalog['guide_decisions'][ $family ] ) ) {
				$ids[] = $catalog['guide_decisions'][ $family ];
			}
			if ( ! $ids ) {
				$unmapped[] = $token;
			}
			foreach ( $ids as $id ) {
				if ( isset( $body_classes[ $token ] ) && ! isset( $sitewide[ $id ] ) ) {
					continue;
				}
				$decisions[ $id ][] = $token;
			}
		}
		if ( $unmapped ) {
			$decisions['unknown'] = $unmapped;
		}
		return $decisions;
	}

	private static function location_steps( array $matches, string $type ): array {
		$steps = array();
		if ( in_array( 'horizontal-modules', $matches, true ) ) {
			$steps['P01'] = __( 'Set the inner column layout to Flex → Row and match the original alignment and gaps. Where stack-mobile is present, use Column on tablet and phone.', '5d-powers-for-divi' );
		}
		if ( in_array( 'full-height-minus-both-headers', $matches, true ) ) {
			$steps['P31'] = __( 'Set a responsive minimum height equal to the viewport minus both visible header bars. Check that the element still grows with its content.', '5d-powers-for-divi' );
		}
		if ( ! array_diff( array( 'slant-bottom-onbottom', 'bottom-flip-y' ), $matches ) ) {
			$steps['P43'] = __( 'Keep the bottom slant on its original element with the vertical flip. Compare the shape at desktop and phone widths.', '5d-powers-for-divi' );
		}
		if ( 'nav_menu_item' === $type && array_intersect( array( '[dh_module', '[dh_content' ), $matches ) ) {
			$steps['P58'] = __( 'Review the Navigation Label. If it inserts a Divi Library layout, rebuild that content in a Divi 5 Dropdown and test it with keyboard, pointer, and touch.', '5d-powers-for-divi' );
		}
		return $steps;
	}

	private static function wizard_records( array $records ): array {
		return array_map( static function ( $record ) {
			$record['location']['url'] = esc_url_raw( $record['location']['url'] ?: '' );
			return array_intersect_key( $record, array_flip( array( 'location', 'features', 'steps' ) ) );
		}, $records );
	}

	private static function configured_features( array $settings, array $catalog ): array {
		$configured = array();
		$page_options = array(
			'P10' => 'dh-maintenance-mode-page',
			'P13' => 'dh-404-page',
			'P14' => 'dh-login-page',
			'P16' => 'dh_exit_popup_layout',
			'E08' => 'dh-search-page',
			'E09' => 'dh-author-page',
			'E10' => 'dh-cptarchive-page',
			'E11' => 'dh-tag-page',
			'E12' => 'dh-category-page',
			'E13' => 'dh-archive-page',
		);
		foreach ( $page_options as $id => $key ) {
			$selected = get_option( $key, '' );
			if ( is_scalar( $selected ) && ctype_digit( (string) $selected ) && (int) $selected > 0 ) {
				$post = get_post( (int) $selected );
				if ( $post && ! in_array( $post->post_status, array( 'trash', 'auto-draft' ), true ) ) {
					$configured[ $id ] = true;
				}
			}
		}
		$theme_switches = array(
			'E14' => 'dh_preloader_enabler_switch',
			'E28' => 'dh_text_logo_enabler_switch',
			'P24' => 'dh_scrollbars_enabler_switch',
			'P39' => 'dh_white_label_switch',
		);
		foreach ( $theme_switches as $id => $key ) {
			if ( in_array( get_theme_mod( $key ), array( true, 1, '1', 'On', 'on' ), true ) ) {
				$configured[ $id ] = true;
			}
		}
		$mobile_menu = get_theme_mod( 'dh_custom_mobile_menu' );
		if ( in_array( $mobile_menu, array( 'divi-hacks-mobile-menu-slide-in', 'divi-hacks-mobile-menu-fullscreen' ), true ) ) {
			$configured['P03'] = true;
		}
		$menu_animation = get_theme_mod( 'dh_custom_menu_animations' );
		if ( is_string( $menu_animation ) && preg_match( '/^divi-hacks-animenu-\d+$/D', $menu_animation ) ) {
			$configured['P52'] = true;
		}
		if ( '1' == get_option( 'dh_reveal-main-footer' ) ) {
			$configured['P40'] = true;
		}
		$css_fields = array( 'dh_desktop_styles', 'dh_tablet_styles', 'dh_mobile_styles', 'dh_phone_styles' );
		foreach ( $css_fields as $key ) {
			$value = get_theme_mod( $key, '' );
			if ( is_string( $value ) && '' !== trim( $value ) ) {
				$configured['P60'] = true;
			}
		}
		$admin_css = get_option( 'dh_admin-dashboard-custom-css', '' );
		if ( is_string( $admin_css ) && '' !== trim( $admin_css ) ) {
			$configured['E27'] = true;
		}
		$footer_widgets = wp_get_sidebars_widgets()['sidebar-2'] ?? array();
		foreach ( $footer_widgets as $widget ) {
			if ( preg_match( '/^(text|custom_html|block)-(\d+)$/D', $widget, $matches ) ) {
				$widgets = get_option( 'widget_' . $matches[1], array() );
				$contents = $widgets[ $matches[2] ] ?? array();
				$text = $contents['text'] ?? $contents['content'] ?? '';
				if ( is_string( $text ) && preg_match( '/(?<!\[)\[dh_module(?=[\s\]\/])/', $text ) ) {
					$configured['P28'] = true;
				}
			}
		}
		if ( '1' == get_option( 'dh_rss-replace-instagram' ) && function_exists( 'et_get_option' ) && et_get_option( 'divi_rss_url' ) ) {
			$configured['P45'] = true;
		}
		$active_theme_settings = 'theme_mods_' . get_option( 'stylesheet' );
		foreach ( $settings as $setting ) {
			$key = $setting['key'];
			$ids = $catalog['setting_decisions'][ $key ] ?? array();
			if ( ! array_intersect( array( 'P70', 'P14' ), $ids ) ) {
				continue;
			}
			$value = 'wp_options' === $setting['source'] ? get_option( $key ) :
				( $active_theme_settings === $setting['source'] ? get_theme_mod( $key ) : '' );
			if ( ! is_scalar( $value ) || in_array( strtolower( trim( (string) $value ) ), array( '', '0', 'off', 'none', 'inherit', 'default', 'false' ), true ) ) {
				continue;
			}
			if ( in_array( 'P70', $ids, true ) && preg_match( '/^dh_(?:custom_h[1-6]$|(?:mh|sh|th)_.*_styles$|logo_styles$)/', $key ) ) {
				$configured['P70'] = true;
			}
			if ( in_array( 'P14', $ids, true ) && 'dh_login_style' === $key ) {
				$configured['P14'] = true;
			}
		}
		return $configured;
	}

	private static function wizard_features( array $catalog ): array {
		$features = $catalog['decisions'];
		$features['unknown'] = array(
			'title' => __( 'Other legacy references', '5d-powers-for-divi' ),
			'route' => __( 'Verify', '5d-powers-for-divi' ),
			'action' => __( 'Check whether these references still affect the site. Keep them if other CSS or scripts depend on them.', '5d-powers-for-divi' ),
		);
		$switch_keys = array_fill_keys( array_column( $catalog['switches'], 'option' ), true );
		$switch_keys += array_fill_keys( self::LEGACY_CSS_SWITCHES, true );
		foreach ( $catalog['switches'] as $switch ) {
			if ( empty( $switch['auto_on'] ) && '1' == get_option( $switch['option'], '0' ) ) {
				foreach ( $switch['decisions'] as $id ) {
					$features[ $id ]['enabled'][] = $switch['option'];
				}
			}
		}
		$settings = self::setting_names( $catalog );
		foreach ( self::configured_features( $settings, $catalog ) as $id => $configured ) {
			$features[ $id ]['configured'] = $configured;
		}
		foreach ( $catalog['switch_only_features'] as $id ) {
			$features[ $id ]['switchOnly'] = true;
		}
		foreach ( $settings as $setting ) {
			$key = $setting['key'];
			if ( isset( $switch_keys[ $key ] ) || preg_match( '/^divi[_-]hacks[_-]license(?:[_-]|$)/i', $key ) ) {
				continue;
			}
			foreach ( $catalog['setting_decisions'][ $key ] ?? array( 'unknown' ) as $id ) {
				$features[ $id ]['settings'][] = $key;
			}
		}
		$packs = array(
			'P36' => 'image-shapes',
			'P35' => 'module-shapes',
			'P15' => 'tabs',
			'P21' => 'menu-styles',
			'P65' => 'menu-columns',
			'P34' => 'text-effects',
			'P48' => 'image-filters',
			'E20' => 'module-decoration',
			'E19' => 'blurb-styles',
			'P47' => 'blurb-styles',
			'E18' => 'testimonial-styles',
			'P26' => 'table-styles',
			'P32' => 'parallax-overlay',
			'P33' => 'background-blur',
			'P43' => 'custom-dividers',
		);
		$saved = self::css_packs();
		$labels = self::css_pack_labels();
		foreach ( $packs as $id => $pack ) {
			$features[ $id ]['pack'] = $pack;
			$features[ $id ]['packLabel'] = $labels[ $pack ];
			$features[ $id ]['carried'] = in_array( $pack, $saved, true );
			$value = get_option( self::LEGACY_CSS_SWITCHES[ $pack ], null );
			if ( null !== $value ) {
				$features[ $id ]['styleSwitch'] = '1' == $value;
			}
		}
		if ( is_callable( 'dh_switch_setting_set' ) ) {
			foreach ( self::standalone_switches( $catalog ) as $id => $option ) {
				if ( '1' == get_option( $option, '0' ) ) {
					$features[ $id ]['standaloneSwitch'] = $option;
				}
			}
		}
		$pro = Divi_Powers_Plugin::is_pro_active();
		foreach ( self::migration_preview( $pro ) as $slug => $preview ) {
			$id = 'mobile-menu' === $slug ? 'P03' : 'E14';
			$features[ $id ]['import'] = array(
				'details' => array_values( array_slice( $preview, 1 ) ),
				'url'     => $pro ? admin_url( 'admin.php?page=divi-powers-' . $slug ) : '',
			);
		}
		// The submenu option uses the same replacement settings as the Mobile Menu.
		foreach ( array( 'enabled', 'settings' ) as $key ) {
			$features['P03'][ $key ] = array_values( array_unique( array_merge( $features['P03'][ $key ] ?? array(), $features['P59'][ $key ] ?? array() ) ) );
			unset( $features['P59'][ $key ] );
		}
		if ( $pro ) {
			$features['P14']['replacement'] = admin_url( 'admin.php?page=divi-powers-custom-login' );
			$features['E04']['replacement'] = $features['P14']['replacement'];
		}
		if ( class_exists( 'Divi_Powers_Password_Screen' ) ) {
			$features['P27']['replacement'] = apply_filters( 'divi_powers_password_screen_settings_url', Divi_Powers_Password_Screen::url() );
		}
		return $features;
	}

	private static function enqueue_progress_script( array $catalog, array $records ) {
		wp_enqueue_script( 'divi-powers-hacks-wizard', DIVI_POWERS_URL . 'assets/js/hacks-wizard.js', array( 'wp-i18n' ), DIVI_POWERS_VERSION, true );
		wp_enqueue_script( 'divi-powers-hacks-scan', DIVI_POWERS_URL . 'assets/js/hacks-scan.js', array( 'divi-powers-hacks-wizard' ), DIVI_POWERS_VERSION, true );
		wp_localize_script(
			'divi-powers-hacks-wizard',
			'diviPowersHacksScan',
			array(
				'url'       => admin_url( 'admin-ajax.php' ),
				'features'  => self::wizard_features( $catalog ),
				'records'   => self::wizard_records( $records ),
				'scope'     => admin_url() . ':' . get_current_user_id(),
				'cssAction' => self::CSS_ACTION,
				'switchAction' => self::SWITCH_ACTION,
				'legacySettingsUrl' => admin_url( 'admin.php?page=divi-hacks-settings' ),
				'themeBuilderUrl' => admin_url( 'admin.php?page=et_theme_builder' ),
				'legacyActive' => function_exists( 'dh_switch_plugin_styles' ),
				'nonce'     => wp_create_nonce( self::PAGE ),
				/* translators: 1: scanned records, 2: total records, 3: matching records. */
				'progress'  => __( 'Scanned %1$d of %2$d content records. Matches in %3$d records.', '5d-powers-for-divi' ),
				/* translators: 1: scanned records, 2: matching records. */
				'complete'  => __( 'Scan complete. Checked %1$d content records. Matches in %2$d records.', '5d-powers-for-divi' ),
				'failed'    => __( 'The scan paused. Retry to continue from the last completed batch.', '5d-powers-for-divi' ),
			)
		);
	}

	public static function render() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You do not have permission to scan this site.', '5d-powers-for-divi' ) );
		}
		$catalog = json_decode( file_get_contents( __DIR__ . '/divi-hacks-scan-catalog.json' ), true );
		$url = admin_url( 'admin.php?page=' . self::PAGE );
		wp_enqueue_style( 'divi-powers-hacks-scan', DIVI_POWERS_URL . 'assets/css/hacks-scan.css', array(), DIVI_POWERS_VERSION );
		?>
		<div class="wrap dp-hacks-migrator">
			<header class="dp-hacks-header">
				<div>
					<h1><?php esc_html_e( 'Divi Hacks Migrator', '5d-powers-for-divi' ); ?></h1>
					<p><?php esc_html_e( 'See which Divi Hacks your site uses and choose what to do with each one.', '5d-powers-for-divi' ); ?></p>
				</div>
				<?php if ( is_array( $catalog ) ) : ?>
					<a class="button button-primary dp-hacks-scan-button" href="<?php echo esc_url( wp_nonce_url( add_query_arg( 'scan', '1', $url ), self::PAGE ) ); ?>">
						<?php esc_html_e( 'Scan site', '5d-powers-for-divi' ); ?>
					</a>
				<?php endif; ?>
			</header>
			<?php if ( ! is_array( $catalog ) ) : ?>
				<p><?php esc_html_e( 'The Divi Hacks source catalog is unavailable.', '5d-powers-for-divi' ); ?></p>
			<?php else : ?>
				<details class="dp-hacks-panel dp-hacks-docs">
					<summary><?php esc_html_e( 'Migration paths for all Divi Hacks features', '5d-powers-for-divi' ); ?></summary>
					<?php
					$decision_rows = array();
					foreach ( $catalog['decisions'] ?? array() as $decision ) {
						$decision_rows[] = array( $decision['title'], $decision['route'], $decision['action'] );
					}
					self::table(
						array( __( 'Legacy feature', '5d-powers-for-divi' ), __( 'Migration path', '5d-powers-for-divi' ), __( 'What to do', '5d-powers-for-divi' ) ),
						$decision_rows
					);
					?>
				</details>
				<details class="dp-hacks-panel dp-hacks-docs">
					<summary><?php esc_html_e( 'Original Divi Hacks documentation', '5d-powers-for-divi' ); ?></summary>
					<ul>
						<?php foreach ( $catalog['documentation'] ?? array() as $feature ) : ?>
							<li><a target="_blank" rel="noopener noreferrer" href="<?php echo esc_url( $feature['url'] ); ?>"><?php echo esc_html( $feature['title'] ); ?></a></li>
						<?php endforeach; ?>
					</ul>
				</details>
				<?php if ( isset( $_GET['scan'] ) ) : ?>
					<?php
					check_admin_referer( self::PAGE );
					$after = isset( $_GET['after'] ) && is_scalar( $_GET['after'] ) ? absint( $_GET['after'] ) : 0;
					$scan = 0 === $after ? self::scan_bounds() : null;
					$batch = self::content_batch( $catalog, $after, $scan['through'] ?? PHP_INT_MAX );
					if ( null !== $scan ) :
						$records = self::content_rows( $batch['rows'], $catalog );
						self::enqueue_progress_script( $catalog, $records );
						?>
						<div id="divi-powers-hacks-progress" class="dp-hacks-panel dp-hacks-progress" data-after="<?php echo esc_attr( (string) $batch['after'] ); ?>"
							data-through="<?php echo esc_attr( (string) $scan['through'] ); ?>" data-more="<?php echo $batch['more'] ? '1' : '0'; ?>"
							data-scanned="<?php echo esc_attr( (string) $batch['scanned'] ); ?>" data-matched="<?php echo esc_attr( (string) count( $batch['rows'] ) ); ?>"
							data-total="<?php echo esc_attr( (string) $scan['total'] ); ?>">
							<div class="dp-hacks-progress-heading">
								<h2><?php esc_html_e( 'Scan progress', '5d-powers-for-divi' ); ?></h2>
								<span data-scan-percent aria-hidden="true"><?php echo esc_html( sprintf( '%d%%', $batch['more'] ? min( 99, floor( 100 * $batch['scanned'] / max( 1, $scan['total'] ) ) ) : 100 ) ); ?></span>
							</div>
							<progress aria-label="<?php esc_attr_e( 'Content scan progress', '5d-powers-for-divi' ); ?>" max="<?php echo esc_attr( (string) max( 1, $scan['total'] ) ); ?>" value="<?php echo esc_attr( (string) ( $batch['more'] ? min( $batch['scanned'], $scan['total'] ) : max( 1, $scan['total'] ) ) ); ?>"></progress>
							<p role="status"><?php echo esc_html( sprintf( __( 'Scanned %1$d of %2$d content records.', '5d-powers-for-divi' ), $batch['scanned'], $scan['total'] ) ); ?></p>
							<button type="button" class="button" hidden><?php esc_html_e( 'Retry scan', '5d-powers-for-divi' ); ?></button>
						</div>
					<?php endif; ?>
					<?php
					if ( 0 === $after ) :
						?>
						<section id="dp-hacks-wizard" hidden aria-labelledby="dp-hacks-wizard-title"></section>
						<div id="dp-hacks-fallback">
						<h2><?php esc_html_e( 'Review supported settings', '5d-powers-for-divi' ); ?></h2>
						<p><?php esc_html_e( 'Open the replacement settings for any feature listed here. Compare its behavior on staging before turning off the corresponding legacy setting.', '5d-powers-for-divi' ); ?></p>
						<?php
						self::table(
							array( __( 'Legacy feature', '5d-powers-for-divi' ), __( 'Detected settings', '5d-powers-for-divi' ), __( 'Replacement status', '5d-powers-for-divi' ), __( 'Saved Divi Powers settings', '5d-powers-for-divi' ), __( 'What to verify', '5d-powers-for-divi' ) ),
							self::migration_preview( Divi_Powers_Plugin::is_pro_active() )
						);
						?>
						<?php if ( Divi_Powers_Plugin::is_pro_active() ) : ?>
							<p>
								<a class="button" target="_blank" rel="noopener noreferrer" href="<?php echo esc_url( admin_url( 'admin.php?page=divi-powers-mobile-menu' ) ); ?>"><?php esc_html_e( 'Review Mobile Menu', '5d-powers-for-divi' ); ?></a>
								<a class="button" target="_blank" rel="noopener noreferrer" href="<?php echo esc_url( admin_url( 'admin.php?page=divi-powers-preloader' ) ); ?>"><?php esc_html_e( 'Review Preloader', '5d-powers-for-divi' ); ?></a>
							</p>
						<?php endif; ?>
						<?php self::render_css_packs(); ?>
						<details class="dp-hacks-panel">
						<summary><?php esc_html_e( 'Legacy settings and switches', '5d-powers-for-divi' ); ?></summary>
						<h3><?php esc_html_e( 'Enabled legacy switches', '5d-powers-for-divi' ); ?></h3>
						<p><?php esc_html_e( 'These switches match the Divi Hacks enabled condition. Expected body classes are based on the legacy registry. Theme or page context can affect the classes rendered on a given URL.', '5d-powers-for-divi' ); ?></p>
						<p>
							<?php
							echo esc_html(
								false !== has_filter( 'body_class', 'dh_switch_classes' )
									? __( 'The legacy body-class filter is registered in this WordPress request.', '5d-powers-for-divi' )
									: __( 'The legacy body-class filter was not registered in this WordPress request.', '5d-powers-for-divi' )
							);
							?>
						</p>
						<?php
						self::table(
							array( __( 'Hack', '5d-powers-for-divi' ), __( 'Legacy switch', '5d-powers-for-divi' ), __( 'Expected frontend body class', '5d-powers-for-divi' ), __( 'What to do', '5d-powers-for-divi' ) ),
							self::enabled_switches( $catalog )
						);
						?>
						<h3><?php esc_html_e( 'Auto-on features', '5d-powers-for-divi' ); ?></h3>
						<p><?php esc_html_e( 'Divi Hacks marks these features as auto-on. Their presence in this list does not confirm they are used on this site. Some apply only when a relevant shortcode, class, or setting is present.', '5d-powers-for-divi' ); ?></p>
						<?php
						self::table(
							array( __( 'Hack', '5d-powers-for-divi' ), __( 'Legacy registry key', '5d-powers-for-divi' ), __( 'What to do if used', '5d-powers-for-divi' ) ),
							self::auto_on_features( $catalog )
						);
						?>
						<h3><?php esc_html_e( 'Stored settings', '5d-powers-for-divi' ); ?></h3>
						<?php self::table( array( __( 'Source', '5d-powers-for-divi' ), __( 'Setting', '5d-powers-for-divi' ), __( 'What to do if used', '5d-powers-for-divi' ) ), self::setting_rows( $catalog ) ); ?>
						</details>
					<?php endif; ?>
					<h2><?php esc_html_e( 'Layout changes to review', '5d-powers-for-divi' ); ?></h2>
					<p class="dp-hacks-description"><?php esc_html_e( 'Expand Detected references for the exact class or shortcode. Follow the migration path for each detected feature. The scan reports references and suggested actions. It does not edit layouts.', '5d-powers-for-divi' ); ?></p>
					<?php if ( null === $scan ) : ?>
						<p><?php echo esc_html( sprintf( __( 'Checked %d content records in this batch.', '5d-powers-for-divi' ), $batch['scanned'] ) ); ?></p>
					<?php endif; ?>
					<?php
					self::table(
						array( __( 'Where to edit', '5d-powers-for-divi' ), __( 'What to do', '5d-powers-for-divi' ) ),
						$records ?? self::content_rows( $batch['rows'], $catalog ),
						null !== $scan ? 'divi-powers-hacks-results' : ''
					);
					?>
					<?php if ( null !== $scan && ! $batch['rows'] ) : ?>
						<p id="divi-powers-hacks-empty"<?php echo $batch['more'] ? ' hidden' : ''; ?>><?php esc_html_e( 'No matches found.', '5d-powers-for-divi' ); ?></p>
					<?php endif; ?>
					<?php if ( 0 === $after ) : ?>
						</div>
					<?php endif; ?>
					<?php if ( $batch['more'] ) : ?>
						<p id="divi-powers-hacks-next"><a class="button" href="<?php echo esc_url( wp_nonce_url( add_query_arg( array( 'scan' => '1', 'after' => $batch['after'] ), $url ), self::PAGE ) ); ?>"><?php esc_html_e( 'Scan next batch', '5d-powers-for-divi' ); ?></a></p>
					<?php endif; ?>
				<?php endif; ?>
			<?php endif; ?>
		</div>
		<?php
	}

	private static function table( array $headers, array $rows, string $id = '' ) {
		if ( ! $rows && ! $id ) {
			echo '<p>' . esc_html__( 'No matches found.', '5d-powers-for-divi' ) . '</p>';
			return;
		}
		echo '<table class="widefat dp-hacks-table"' . ( $id ? ' id="' . esc_attr( $id ) . '"' : '' ) . '><thead><tr>';
		foreach ( $headers as $header ) {
			echo '<th scope="col">' . esc_html( $header ) . '</th>';
		}
		echo '</tr></thead><tbody>';
		self::table_rows( $rows );
		echo '</tbody></table>';
	}

	private static function table_rows( array $rows ) {
		foreach ( $rows as $row ) {
			if ( isset( $row['location'], $row['actions'], $row['evidence'] ) ) {
				self::layout_row( $row );
				continue;
			}
			echo '<tr>';
			foreach ( $row as $cell ) {
				echo '<td>' . esc_html( (string) $cell ) . '</td>';
			}
			echo '</tr>';
		}
	}

	private static function layout_row( array $row ) {
		$location = $row['location'];
		$evidence = $row['evidence'];
		?>
		<tr>
			<th scope="row">
				<strong><?php echo esc_html( $location['title'] ); ?></strong>
				<div class="dp-hacks-record"><?php echo esc_html( sprintf( __( 'Record #%d', '5d-powers-for-divi' ), $location['id'] ) ); ?></div>
				<?php if ( $location['url'] ) : ?>
					<p><a class="button dp-hacks-edit-link" target="_blank" rel="noopener noreferrer" href="<?php echo esc_url( $location['url'] ); ?>"><?php echo esc_html( $location['label'] ); ?></a></p>
				<?php endif; ?>
			</th>
			<td>
				<?php foreach ( $row['actions'] as $heading => $description ) : ?>
					<p><strong><?php echo esc_html( $heading ); ?></strong><br><?php echo esc_html( $description ); ?></p>
				<?php endforeach; ?>
				<details class="dp-hacks-evidence">
					<summary><?php esc_html_e( 'Detected references', '5d-powers-for-divi' ); ?></summary>
					<p><code><?php echo esc_html( $evidence['matches'] ); ?></code></p>
					<?php if ( $evidence['notes'] ) : ?>
						<p><?php echo esc_html( $evidence['notes'] ); ?></p>
					<?php endif; ?>
					<?php foreach ( $evidence['guides'] as $guide ) : ?>
						<a target="_blank" rel="noopener noreferrer" href="<?php echo esc_url( 'https://divihacks.com/docs/' . rawurlencode( $guide ) . '/' ); ?>"><?php echo esc_html( ucwords( str_replace( '-', ' ', $guide ) ) ); ?></a><br>
					<?php endforeach; ?>
				</details>
			</td>
		</tr>
		<?php
	}
}
