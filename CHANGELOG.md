# 5D Powers for Divi changelog

## 0.23.18

* Copy a prompt from the AI Connection drawer and customize it in your preferred assistant. Move between editable fields with Next placeholder.
* Start with a website mockup, review the image and ask a connected assistant to build an editable Divi draft.
* Upload a JPEG, PNG or WebP file directly to the WordPress Media Library without choosing a page. You can still attach the image to a post you can edit.
* Check your account's connection activity from the drawer. The optional on-site Builder AI settings are separate from the remote connection.

## 0.23.18-beta.3
* Upload images directly to the Media Library through the AI connection. Omit post_id or use 0 to leave the image unattached. Attaching to a post still requires permission to edit it.

## 0.23.18-beta.2

* Start with a website mockup, approve the image and build an editable Divi draft. Customize prompt starters using double-click or Next placeholder.

## 0.23.18-beta.1

* Copy prompts for any assistant, connect remote MCP clients and check authorization in the drawer. Remove the Builder AI promotion from Page Settings.

## 0.23.17

* Save inline text and Text Accents on the first Command-S or Ctrl-S. Keep typing and formatting separate in Undo and Redo.
* Preserve stacked effects, animation settings and responsive styles when editing or removing an accent.
* Improve wrapped accents and Circle sizing. New circles default to 150% scale with a 200% maximum.
* Find Divi Powers by its funnel icon in the WordPress menu. Update the AI Connection and Password Screen settings layout.

## 0.23.17-beta.41

- Use the Divi Powers menu name and funnel icon. Align AI Connection and Password Screen with the shared settings design.

## 0.23.17-beta.40

* Save inline Text edits on the first Command-S or Ctrl-S in the Visual Builder.

## 0.23.17-beta.38

* Preserve accent-setting Undo after saving by traversing only complete duplicate layout snapshots; keep unrelated page, template and component changes separate.

## 0.23.17-beta.37

* Undo and redo recorded inline accent settings before traversing native text history, preserving the connected module and responsive setting scope.

## 0.23.17-beta.36

* Bind accent saves to the connected Text editor after history changes and restore selection before tile-grid saves.

## 0.23.17-beta.35

* Preserve nested animation and phrase metadata when removing an accent class.

## 0.23.17-beta.34

* Commit pending native typing before Redo even while TinyMCE reports no Redo availability; preserve new replacement text and ordinary Redo.

## 0.23.17-beta.31

* Finish module accent settings through the same selection and focus path as Done before saving.

## 0.23.17-beta.29

* Retain the active settings control when restoring a selection during slider and color changes.

## 0.23.17-beta.28

* Keep keyboard focus in the same Text module if Divi redraws its toolbar after closing Text Accents.

## 0.23.17-beta.27

* Preserve inline text after repeated Undo and Redo when updating module-level accent settings.

## 0.23.17-beta.26

* Refresh variable-driven Text Accent colors immediately when Divi changes the native color mode on a module or its parent.

## 0.23.17-beta.25

* Route Save after pending accent Undo and Redo through the existing Divi Save button while the editor redraws.

## 0.23.17-beta.24

* Save pending Animate Phrase and Typewriter changes when using Command-S, Ctrl-S or the Divi Save button before Done.

## 0.23.17-beta.23

* Keep inline typing and Text Accents formatting in separate Undo steps.
* Preserve native typing Redo across the matching Divi accent history refresh, scoped to the same canvas, Text module and responsive content source.

## 0.23.17-beta.22

* Prevent oversized circles from adding horizontal scrolling in Safari.
* Handle Undo for pending tile replacements before Done.

## 0.23.17-beta.14

* Hand-drawn Circle now defaults to 150% scale and supports up to 200%. Previously saved scale values are preserved.

## 0.23.17-beta.13

* Move focus into Text Accents when opening it with the pencil so Escape returns to the toolbar.

## 0.23.17-beta.12

* Return focus to the edited text when Divi removes the toolbar after Escape or Done.

## 0.23.17-beta.11

* Refresh inherited Text Accents colors when a theme class or color scheme changes.

## 0.23.17-beta.10

* Handle Escape earlier while the Text Accents picker is open and return focus to its toolbar button.

## 0.23.17-beta.9

* Restore the selected phrase before inline accent module-setting updates and when leaving the settings panel. Prevent an empty Windows document selection from reaching Divi's inline-toolbar positioning during color and slider edits.

## 0.23.17-beta.8

* Keep the Text Accents tiles open after removing an accent. Commit the edit when the picker closes or the page is saved.

## 0.23.17-beta.7

* Handle Command-S and Ctrl-S earlier when Text Accents is open so Divi can save the completed edit. Leave shortcuts outside the picker unchanged.

## 0.23.17-beta.6

* Commit completed Text Accents edits when returning to the tiles, including after removing one of several accents. Leave keyboard saving to Divi.

## 0.23.17-beta.5

* Commit Text Accents changes before using Divi’s Save button for Command-S or Ctrl-S from the open picker.
* Reset phone or tablet underline thickness to its inherited value without changing other settings.

## 0.23.17-beta.4

* Draw underline and marker accents on each line when Keep Phrase Together wraps inside a narrow column.
* Test keyboard Undo and Redo for inline Text Accents when Divi refreshes the editor. Preserve native typing history and avoid rewriting bold when adjusting letter spacing.

## 0.23.16

* Replay interactive phrase animations when hovering over plain accented text. Keep keyboard focus support on links and buttons.
* Click the purple pencil on an accented phrase to open all nine Text Accents tiles. Save inline changes without retyping text.
* Keep responsive Custom Style settings when reopening a phrase, including bold text at weight 700.
* Resize underlines and marker highlights as Typewriter adds and removes letters.
* Give dismissible banners the same Shared Dismissal ID to remember a close across pages in the same browser. Leave it blank for page-specific dismissal.
* Preserve banner spacing and a single close button in the Visual Builder. Reset dismissed banners without revealing unrelated hidden elements.
* Respect Stop Showing After Signup when a Divi Email Optin module is itself the popup target.

## 0.23.15

* Combine delay and scroll with AND or OR, set separate desktop and mobile rules, and add desktop exit intent with a minimum wait.
* Remember popup dismissal by Power ID on one page or across the site. Control manual reopening, stop prompts after Divi Email Optin success and exclude WooCommerce cart, checkout and account pages.
* Existing trigger settings remain unchanged. Browser storage stays on the current site and device.

## 0.23.14

* Add a Typewriter effect to selected words in a Divi Text module. Enter one phrase per line, preview with Replay, and adjust typing speed and pause.
* Loop and shuffle phrases in the inline editor. Shuffle shows each distinct phrase once per pass. Visitors who prefer reduced motion see the original words.
* The Text Accents picker now shows visual previews, active effects, and inline controls.

## 0.23.14-beta.4

* Typewriter can shuffle phrase order and reshuffle after each pass when looping. Added support for a linked pause and resume button.

## 0.23.14-beta.3

* Added a Typewriter tile to Text Accents with phrase rotation, adjustable timing, replay, optional looping, and reduced-motion support.

## 0.23.14-beta.2

- Refined the inline Text Accents picker with sliders, active formatting indicators, and a compact toolbar.

## 0.23.14-beta.1

- Added a three-column Text Accents picker with visual previews and accent settings in the inline editor.

## 0.23.13

- Added the Divi Hacks Migrator with a guided scan, affected locations, and feature-specific migration actions.
- Added opt-in compatibility styles for supported legacy classes, including Custom Dividers.
- Added native Divi 5 Custom Dividers and styling for the WordPress page password form.

## 0.23.13-beta.24

- Open the Pro Password Screen layout settings from the Migrator when Custom Login is enabled.

## 0.23.13-beta.23

- Add Password Screen styling for the existing WordPress and Divi protected-post forms.
- Use Skip and Next in the Migrator. Unlock Next after a successful change or when an editor or settings link is opened.

## 0.23.13-beta.22

- Require usage evidence for hacks that need a class, per-page field, or additional configuration.
- Keep enabled switch-only hacks in the migration checklist.

## 0.23.13-beta.21

- Lead with where a hack was detected and show only its available actions. Move detailed evidence into an expandable section.
- Allow disabling and undoing standalone legacy switches from their cards.

## 0.23.13-beta.20

- Group scan results by hack in a guided checklist with per-location review progress.
- Put compatibility actions and supported import details on their feature cards. Open destinations in a new tab.

## 0.23.13-beta.19

- Show feature-specific migration paths on content matches, legacy switches, and saved settings.
- Add the full migration reference, including native controls, Divi Powers replacements, compatibility styles, and retired behavior.

## 0.23.13-beta.18

- Detect legacy shortcodes in WordPress menu labels and link results to the assigned menu.
- Clarify migration steps for embedded menus and rows with multiple horizontal-module columns.

## 0.23.13-beta.17

- Load the divider shape catalog before the Visual Builder registers its controls. Place the divider controls in the 5D Powers for Divi settings group.

## 0.23.13-beta.16

- Added Custom Dividers controls and opt-in migration compatibility for legacy divider classes and variables.

## 0.23.12

- Updated the phrase edit icon, added draggable toolbar and accent panel handles, and made Custom Style groups collapsible.

- Added a Visual Builder edit shortcut for selecting an entire accented phrase and opening the inline toolbar.

- Added inline phrase animations with preview, timing, and reduced-motion support.

- Added Keep Phrase Together, responsive text shadow controls, and Straight, Dry Brush, and Double Pass highlight styles.

- Keep circled phrases together when they fit on a line, with wrapping inside one oval for longer phrases.

- Draw one circle around wrapped phrases and style the Text Accents tabs to match the builder.

- Enabled the Text Accents tabs in responsive mode and synced Custom Style with the Visual Builder breakpoint.

- Added tablet and phone overrides for Text Accents and inline phrase styles.
- Renamed the phrase editor to Custom Style and added breakpoint-specific CSS declarations.

- Added inline Text Accents for the Divi 5 Text module: gradient, hand-drawn underline, marker highlight, outline, and hand-drawn circle.

## 0.23.11

- Added WordPress draft, pending review, working copy, live update, and revision restore actions for Divi 5 MCP clients.
- Made AI Connection the main setup path and kept Builder AI available as an optional legacy workflow.
- Updated the Builder hub and connection guide to describe the direct site connection.
- Bound OAuth grants to this site's MCP endpoint and added authorization issuer redirects.
- Added the 2026-07-28 MCP request format while retaining the older connection path and existing staged calls.
- Required WordPress publish permission before restoring a revision on a live page.
- Added a one-time admin reminder to refresh existing AI clients after the workflow tool list changes, and moved refresh directions out of advanced settings.

## 0.23.10 — 2026-10-16

- Integrated the optional direct ChatGPT site connection into Free, exposing guarded native Divi layout and Media Library upload tools without a separate connector or Pro. Fresh installs leave remote access disabled and read-only access selected until an administrator opts in and approves OAuth.
- Preserved the standalone AI Connector settings, endpoint and existing approved connections for a controlled migration. Active standalone connectors and Pro retain endpoint ownership. The update does not copy or create OAuth clients or grants.

## 0.23.9 — 2026-10-15

- Added a shared JPEG, PNG, and WebP Media Library upload service for compatible Divi Powers connectors, including Free sites using the separate AI Connector. Uploads require an authorized read/write connection and WordPress permissions; page placement remains a separate step.
- Fixed configured depth for 3D Layers in a layered scene.
- Restored 3D depth and glare previews in the Divi Builder, including cleanup when motion is switched off.
- Matched scene perspective in the Builder when its first child is the moving target.

## 0.23.8 — 2026-09-29

- Kept Logo & Image Scroller item widths in sync with Divi's desktop, tablet, and phone settings when the browser is resized.

## 0.23.7 — 2026-09-14

- Sanitized legacy WooCommerce return paths before comparison and kept request data out of filtered home URLs.
- Fixed the Free funnel install and rebuild nonce used by Getting Started and included the target funnel ID when rebuilding.
- Resolved bundled starter-page admin links through WordPress so subdirectory installations retain their path prefix.
- Kept the prompt-only input hidden in confirmation mode.

## 0.23.6 — 2026-09-14

- Replaced blocking browser-native confirmations and prompts with an accessible, focus-managed plugin dialog.
- Prevented rebuild, funnel recovery, Design Library bulk-add, Builder layout replacement, and Power Map rename actions from freezing browser-extension sessions.

## 0.23.5 — 2026-09-14

- Updated the bundled starter-funnel copy to use current Design Library terminology.
- Ensured tooltip and popover width settings override Divi's generated row sizing.
- Clarified that live support chat appears only when it has been configured.

## 0.23.4 — 2026-09-14

- Updated the bundled starter tour to link directly to the Design Library with current wording.

## 0.23.3 — 2026-09-14

- Rewrote the customer-facing admin pages with clearer, consistent Free terminology and action labels.
- Replaced the upgrade tier summaries with an accessible Free-versus-Pro feature comparison.
- Clarified Builder AI privacy, OpenAI billing, support-data handling, checkout setup, and Design Library bulk actions.
- Updated the included starter page and example funnel copy to match the current Free feature set.

## 0.23.2 — 2026-09-14

- Prepared the assigned WooCommerce product and checkout-profile cart behavior before a starter-funnel route redirects to checkout.

## 0.23.1 — 2026-09-14

- Stored long-running Builder AI jobs in secret-derived physical directories and added Apache/IIS access guards plus bounded cleanup of prior raw-ID paths.
- Restricted online design content and previews to approved HTTPS hosts, capped remote response sizes and catalog entries, and expanded active-content rejection.
- Added bounded, no-redirect OpenAI and Mailchimp requests and complete dialog semantics for modal presentations.
- Limited automatic repairs and historical record migration to authorized administration requests.
- Required a published page, live funnel, and saved analytics opt-in before accepting local funnel events.
- Carried forward Pro fixes for journey cart isolation, connector-aware funnel reordering, copy fallback, and drawer focus.

## 0.23.0 — 2026-09-13

- Removed the remotely callable MCP/OAuth administration layer from the WordPress.org package. Optional remote connectivity now belongs only to the separately distributed Pro add-on.
- Replaced the custom checkout wrapper with WooCommerce's native `[woocommerce_checkout]` renderer and added a bounded migration for generated pages.
- Escaped or allow-listed every remaining user-facing shortcode callback according to its final output context.
- Added categorized admin navigation, a searchable Feature Manager, and independently dismissible page overviews from the newer Pro interface.
- Preserved administrator-selected page templates while repairing or migrating generated starter and funnel pages.
- Updated package and dependency metadata for the `5d-powers-for-divi` WordPress.org slug.

## 0.22.8

- Aligned interface branding with 5D Powers for Divi and 5D Powers for Divi Pro.
- Removed obsolete beta product labels while preserving the optional Beta update channel.

## 0.22.7

- Renamed the display name to 5D Powers for Divi with a safe handoff from prior plugin directories.
- Added checkout-step duplication and multiple checkout steps with separate profiles.
- Moved Builder configuration and consent-screen styling to WordPress asset APIs.
- Filtered private preview HTML and block attributes before rendering.
- Migrated owned funnel and checkout profile types without changing record IDs.
- Removed bundled-design license gates; paid remote catalogs remain part of the separate Pro add-on.
