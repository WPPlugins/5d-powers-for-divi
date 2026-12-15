<?php
/**
 * Design controls for the existing protected-post password form.
 *
 * @package DiviPowers
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Divi_Powers_Password_Screen {
	private const OPTION = 'divi_powers_password_screen';
	private const PAGE = 'divi-powers-password-screen';

	private static function defaults(): array {
		return array(
			'background' => '#ffffff',
			'text'       => '#231c32',
			'button'     => '#6035ba',
			'button_text' => '#ffffff',
			'width'      => 480,
			'radius'     => 16,
		);
	}

	public static function register(): void {
		add_action( 'admin_menu', array( self::class, 'add_menu' ), 20 );
		add_action( 'admin_init', array( self::class, 'register_settings' ) );
		add_action( 'wp_enqueue_scripts', array( self::class, 'enqueue_styles' ) );
	}

	public static function url(): string {
		return admin_url( 'admin.php?page=' . self::PAGE );
	}

	public static function add_menu(): void {
		$title = __( 'Password Screen', '5d-powers-for-divi' );
		add_submenu_page( 'divi-powers', $title, $title, 'manage_options', self::PAGE, array( self::class, 'render' ) );
	}

	public static function register_settings(): void {
		register_setting( self::OPTION, self::OPTION, array( 'type' => 'array', 'sanitize_callback' => array( self::class, 'sanitize' ) ) );
	}

	public static function sanitize( $input ): array {
		$input = is_array( $input ) ? $input : array();
		$output = array( 'enabled' => ! empty( $input['enabled'] ) );
		foreach ( self::defaults() as $key => $default ) {
			$value = $input[ $key ] ?? $default;
			if ( is_int( $default ) ) {
				$min = 'width' === $key ? 260 : 0;
				$max = 'width' === $key ? 900 : 48;
				$output[ $key ] = is_numeric( $value ) ? max( $min, min( $max, (int) $value ) ) : $default;
			} else {
				$output[ $key ] = is_string( $value ) ? ( sanitize_hex_color( $value ) ?: $default ) : $default;
			}
		}
		return $output;
	}

	public static function enqueue_styles(): void {
		$settings = self::sanitize( get_option( self::OPTION, array() ) );
		if ( ! $settings['enabled'] ) {
			return;
		}
		$handle = 'divi-powers-password-screen';
		wp_enqueue_style( $handle, DIVI_POWERS_URL . 'assets/css/password-screen.css', array(), DIVI_POWERS_VERSION );
		$variables = '';
		foreach ( self::defaults() as $key => $default ) {
			$variables .= '--dp-password-' . str_replace( '_', '-', $key ) . ':' . $settings[ $key ] . ( is_int( $default ) ? 'px' : '' ) . ';';
		}
		wp_add_inline_style( $handle, '.et_password_protected_form,.post-password-form{' . $variables . '}' );
	}

	public static function render(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		$settings = self::sanitize( get_option( self::OPTION, array() ) );
		$colors = array(
			'background'  => __( 'Form background', '5d-powers-for-divi' ),
			'text'        => __( 'Form text', '5d-powers-for-divi' ),
			'button'      => __( 'Button background', '5d-powers-for-divi' ),
			'button_text' => __( 'Button text', '5d-powers-for-divi' ),
		);
		?>
		<div class="wrap divi-powers-admin dp-settings-page">
			<header class="divi-powers-hero">
				<div>
					<span class="divi-powers-eyebrow">Divi Powers</span>
					<h1><?php esc_html_e( 'Password Screen', '5d-powers-for-divi' ); ?></h1>
					<p><?php esc_html_e( 'Style the form visitors see on password-protected pages and posts. WordPress still checks the page password.', '5d-powers-for-divi' ); ?></p>
				</div>
				<span class="divi-powers-version"><?php echo esc_html( Divi_Powers_Plugin::version_label() ); ?></span>
			</header>
			<form method="post" action="options.php">
				<?php settings_fields( self::OPTION ); ?>
				<table class="form-table">
					<tr><th scope="row"><?php esc_html_e( 'Password Screen', '5d-powers-for-divi' ); ?></th>
						<td><label><input type="checkbox" name="<?php echo esc_attr( self::OPTION ); ?>[enabled]" value="1" <?php checked( $settings['enabled'] ); ?>> <?php esc_html_e( 'Apply custom styles', '5d-powers-for-divi' ); ?></label></td></tr>
					<?php foreach ( $colors as $key => $label ) : ?>
						<tr><th scope="row"><label for="dp-password-<?php echo esc_attr( $key ); ?>"><?php echo esc_html( $label ); ?></label></th>
							<td><input id="dp-password-<?php echo esc_attr( $key ); ?>" type="color" name="<?php echo esc_attr( self::OPTION . '[' . $key . ']' ); ?>" value="<?php echo esc_attr( $settings[ $key ] ); ?>"></td></tr>
					<?php endforeach; ?>
					<tr><th scope="row"><label for="dp-password-width"><?php esc_html_e( 'Maximum form width (px)', '5d-powers-for-divi' ); ?></label></th>
						<td><input id="dp-password-width" type="number" name="<?php echo esc_attr( self::OPTION ); ?>[width]" min="260" max="900" value="<?php echo esc_attr( $settings['width'] ); ?>"></td></tr>
					<tr><th scope="row"><label for="dp-password-radius"><?php esc_html_e( 'Corner radius (px)', '5d-powers-for-divi' ); ?></label></th>
						<td><input id="dp-password-radius" type="number" name="<?php echo esc_attr( self::OPTION ); ?>[radius]" min="0" max="48" value="<?php echo esc_attr( $settings['radius'] ); ?>"></td></tr>
				</table>
				<?php submit_button(); ?>
			</form>
		</div>
		<?php
	}
}
