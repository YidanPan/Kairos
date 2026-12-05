use serde::Deserialize;
use tauri::{
    menu::{AboutMetadata, Menu, PredefinedMenuItem as Item, Submenu},
    AppHandle,
};

use super::Locale;

#[derive(Deserialize)]
pub(super) struct MenuStrings {
    menu_about: String,
    menu_services: String,
    menu_hide: String,
    menu_hide_others: String,
    menu_quit: String,
    menu_file: String,
    menu_edit: String,
    menu_view: String,
    menu_window: String,
    menu_help: String,
    menu_close: String,
    menu_undo: String,
    menu_redo: String,
    menu_cut: String,
    menu_copy: String,
    menu_paste: String,
    menu_select_all: String,
    menu_fullscreen: String,
    menu_minimize: String,
    menu_zoom: String,
}

pub(crate) fn set_app_menu(app: &AppHandle, locale: Locale) -> tauri::Result<()> {
    let text = &locale.strings().mac;
    let package = app.package_info();
    let about = AboutMetadata {
        name: Some(package.name.clone()),
        version: Some(package.version.to_string()),
        copyright: app.config().bundle.copyright.clone(),
        authors: app.config().bundle.publisher.clone().map(|name| vec![name]),
        ..Default::default()
    };
    let application = Submenu::with_items(
        app,
        &package.name,
        true,
        &[
            &Item::about(app, Some(&text.menu_about), Some(about))?,
            &Item::separator(app)?,
            &Item::services(app, Some(&text.menu_services))?,
            &Item::separator(app)?,
            &Item::hide(app, Some(&text.menu_hide))?,
            &Item::hide_others(app, Some(&text.menu_hide_others))?,
            &Item::separator(app)?,
            &Item::quit(app, Some(&text.menu_quit))?,
        ],
    )?;
    let file = Submenu::with_items(
        app,
        &text.menu_file,
        true,
        &[&Item::close_window(app, Some(&text.menu_close))?],
    )?;
    let edit = Submenu::with_items(
        app,
        &text.menu_edit,
        true,
        &[
            &Item::undo(app, Some(&text.menu_undo))?,
            &Item::redo(app, Some(&text.menu_redo))?,
            &Item::separator(app)?,
            &Item::cut(app, Some(&text.menu_cut))?,
            &Item::copy(app, Some(&text.menu_copy))?,
            &Item::paste(app, Some(&text.menu_paste))?,
            &Item::select_all(app, Some(&text.menu_select_all))?,
        ],
    )?;
    let view = Submenu::with_items(
        app,
        &text.menu_view,
        true,
        &[&Item::fullscreen(app, Some(&text.menu_fullscreen))?],
    )?;
    let window = Submenu::with_items(
        app,
        &text.menu_window,
        true,
        &[
            &Item::minimize(app, Some(&text.menu_minimize))?,
            &Item::maximize(app, Some(&text.menu_zoom))?,
            &Item::separator(app)?,
            &Item::close_window(app, Some(&text.menu_close))?,
        ],
    )?;
    let help = Submenu::new(app, &text.menu_help, true)?;
    app.set_menu(Menu::with_items(
        app,
        &[&application, &file, &edit, &view, &window, &help],
    )?)?;
    window.set_as_windows_menu_for_nsapp()?;
    help.set_as_help_menu_for_nsapp()?;
    Ok(())
}
