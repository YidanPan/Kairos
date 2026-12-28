//! Windows 11 desktop blur clipped independently of both the WebView and HWND.
//! A full-window system backdrop paints a rectangle even outside SetWindowRgn.

use windows::{
    core::{Interface, Result},
    System::{DispatcherQueue, DispatcherQueueController},
    Win32::{
        Foundation::HWND,
        Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_USE_HOSTBACKDROPBRUSH},
        System::WinRT::{
            Composition::ICompositorDesktopInterop, CreateDispatcherQueueController,
            DispatcherQueueOptions, DQTAT_COM_STA, DQTYPE_THREAD_CURRENT,
        },
    },
    UI::Composition::{
        CompositionRoundedRectangleGeometry, Compositor, Desktop::DesktopWindowTarget, SpriteVisual,
    },
};
use windows_numerics::Vector2;

pub(super) struct Backdrop {
    sprite: SpriteVisual,
    clip: CompositionRoundedRectangleGeometry,
    // Keep the composition tree and its dispatcher alive for the whole panel lifetime.
    _target: DesktopWindowTarget,
    _queue: Option<DispatcherQueueController>,
}

impl Backdrop {
    pub(super) fn new(hwnd: HWND) -> Result<Self> {
        let enabled = 1i32;
        // SAFETY: setup runs on the owning UI thread with a live HWND. DWM
        // reads one BOOL synchronously. An unsupported host falls back to CSS.
        unsafe {
            DwmSetWindowAttribute(
                hwnd,
                DWMWA_USE_HOSTBACKDROPBRUSH,
                std::ptr::from_ref(&enabled).cast(),
                std::mem::size_of_val(&enabled) as u32,
            )?;
        }
        let queue = if DispatcherQueue::GetForCurrentThread().is_ok() {
            None
        } else {
            // SAFETY: use the existing STA UI thread and its message loop.
            Some(unsafe {
                CreateDispatcherQueueController(DispatcherQueueOptions {
                    dwSize: std::mem::size_of::<DispatcherQueueOptions>() as u32,
                    threadType: DQTYPE_THREAD_CURRENT,
                    apartmentType: DQTAT_COM_STA,
                })?
            })
        };
        let compositor = Compositor::new()?;
        let interop: ICompositorDesktopInterop = compositor.cast()?;
        // SAFETY: the live panel owns this target. Keep it below the WebView.
        let target = unsafe { interop.CreateDesktopWindowTarget(hwnd, false)? };
        let sprite = compositor.CreateSpriteVisual()?;
        sprite.SetIsVisible(false)?;
        sprite.SetRelativeSizeAdjustment(Vector2 { X: 1., Y: 1. })?;
        sprite.SetBrush(&compositor.CreateHostBackdropBrush()?)?;
        let clip = compositor.CreateRoundedRectangleGeometry()?;
        sprite.SetClip(&compositor.CreateGeometricClipWithGeometry(&clip)?)?;
        target.SetRoot(&sprite)?;
        Ok(Self {
            sprite,
            clip,
            _target: target,
            _queue: queue,
        })
    }

    pub(super) fn resize(&self, width: u32, height: u32, radius: f32) -> Result<()> {
        self.clip.SetSize(Vector2 {
            X: width as f32,
            Y: height as f32,
        })?;
        self.clip.SetCornerRadius(Vector2 {
            X: radius,
            Y: radius,
        })
    }

    pub(super) fn show(&self, enabled: bool) -> bool {
        self.sprite.SetIsVisible(enabled).is_ok() && enabled
    }
}
