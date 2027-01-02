//! Backend opcional de captura con Windows Graphics Capture (WGC).
//! Captura directamente el HWND de la ventana del juego (sin ver el overlay y con mejor manejo de HDR).
//! La sesión se abre una vez y se reutiliza: abrir y cerrar una en cada lectura hace parpadear el cursor.
//! Si WGC no está disponible o falla en cualquier paso, devuelve `None` para que `sistema.rs` use GDI.

#[cfg(windows)]
mod imp {
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::{Mutex, MutexGuard};
    use std::thread;
    use std::time::{Duration, Instant};

    use windows::core::Interface;
    use windows::Graphics::Capture::{Direct3D11CaptureFramePool, GraphicsCaptureItem, GraphicsCaptureSession};
    use windows::Graphics::DirectX::Direct3D11::IDirect3DDevice;
    use windows::Graphics::DirectX::DirectXPixelFormat;
    use windows::Win32::Foundation::{HWND, RECT};
    use windows::Win32::Graphics::Direct3D::D3D_DRIVER_TYPE_HARDWARE;
    use windows::Win32::Graphics::Direct3D11::{
        D3D11CreateDevice, ID3D11Device, ID3D11DeviceContext, ID3D11Texture2D, D3D11_CPU_ACCESS_READ,
        D3D11_CREATE_DEVICE_BGRA_SUPPORT, D3D11_MAPPED_SUBRESOURCE, D3D11_MAP_READ, D3D11_SDK_VERSION,
        D3D11_TEXTURE2D_DESC, D3D11_USAGE_STAGING,
    };
    use windows::Win32::Graphics::Dxgi::IDXGIDevice;
    use windows::Win32::System::WinRT::Direct3D11::{
        CreateDirect3D11DeviceFromDXGIDevice, IDirect3DDxgiInterfaceAccess,
    };
    use windows::Win32::System::WinRT::Graphics::Capture::IGraphicsCaptureItemInterop;
    use windows::Win32::UI::WindowsAndMessaging::GetWindowRect;

    /// Indica si Windows Graphics Capture está soportado en este sistema.
    pub fn disponible() -> bool {
        GraphicsCaptureSession::IsSupported().unwrap_or(false)
    }

    /// Sesión de captura abierta sobre una ventana, que sirve para todas las lecturas mientras no cambie.
    struct Sesion {
        hwnd: isize,
        item: GraphicsCaptureItem,
        ancho: i32,
        alto: i32,
        device: ID3D11Device,
        context: ID3D11DeviceContext,
        pool: Direct3D11CaptureFramePool,
        session: GraphicsCaptureSession,
    }

    // SAFETY: el contexto D3D11 solo se usa con el cerrojo de `SESION` tomado, nunca desde dos hilos a la vez.
    unsafe impl Send for Sesion {}

    impl Drop for Sesion {
        fn drop(&mut self) {
            let _ = self.session.Close();
            let _ = self.pool.Close();
        }
    }

    static SESION: Mutex<Option<Sesion>> = Mutex::new(None);
    pub(super) static SESIONES_ABIERTAS: AtomicUsize = AtomicUsize::new(0);

    fn sesion() -> MutexGuard<'static, Option<Sesion>> {
        SESION.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// Cierra la sesión abierta, si la hay (al desactivar WGC).
    pub fn cerrar() {
        *sesion() = None;
    }

    fn abrir(hwnd_raw: isize) -> Option<Sesion> {
        let hwnd = HWND(hwnd_raw as *mut _);
        let (device, context) = crear_dispositivo_d3d()?;
        let dxgi: IDXGIDevice = device.cast().ok()?;
        let winrt_device: IDirect3DDevice = unsafe { CreateDirect3D11DeviceFromDXGIDevice(&dxgi).ok()?.cast().ok()? };

        let interop = windows::core::factory::<GraphicsCaptureItem, IGraphicsCaptureItemInterop>().ok()?;
        let item: GraphicsCaptureItem = unsafe { interop.CreateForWindow(hwnd).ok()? };
        let size = item.Size().ok()?;
        if size.Width <= 0 || size.Height <= 0 {
            return None;
        }

        let pool = Direct3D11CaptureFramePool::CreateFreeThreaded(
            &winrt_device,
            DirectXPixelFormat::B8G8R8A8UIntNormalized,
            2,
            size,
        )
        .ok()?;
        let session = pool.CreateCaptureSession(&item).ok()?;
        let _ = session.SetIsCursorCaptureEnabled(false);
        let _ = session.SetIsBorderRequired(false);
        session.StartCapture().ok()?;
        SESIONES_ABIERTAS.fetch_add(1, Ordering::Relaxed);
        Some(Sesion { hwnd: hwnd_raw, item, ancho: size.Width, alto: size.Height, device, context, pool, session })
    }

    /// Captura el rectángulo de pantalla `(x, y, ancho, alto)` directamente desde el `hwnd` del juego en BGRA.
    pub fn capturar_ventana_bgra(hwnd_raw: isize, x: i32, y: i32, ancho: i32, alto: i32) -> Option<Vec<u8>> {
        if hwnd_raw == 0 || ancho <= 0 || alto <= 0 || ancho > 16384 || alto > 16384 || !disponible() {
            return None;
        }
        let hwnd = HWND(hwnd_raw as *mut _);
        let mut win_rect = RECT::default();
        unsafe { GetWindowRect(hwnd, &mut win_rect).ok()? };

        let rel_x = x - win_rect.left;
        let rel_y = y - win_rect.top;
        if rel_x < 0 || rel_y < 0 {
            return None;
        }

        let mut guardada = sesion();
        // Otra ventana, o la misma con otro tamaño: hace falta una sesión nueva.
        let sirve = guardada.as_ref().is_some_and(|s| {
            s.hwnd == hwnd_raw && s.item.Size().is_ok_and(|t| t.Width == s.ancho && t.Height == s.alto)
        });
        if !sirve {
            *guardada = None;
            *guardada = abrir(hwnd_raw);
        }
        let s = guardada.as_ref()?;
        if rel_x + ancho > s.ancho || rel_y + alto > s.alto {
            return None;
        }

        // Los fotogramas en cola son de lecturas anteriores: se tiran y se espera a uno nuevo.
        while let Ok(viejo) = s.pool.TryGetNextFrame() {
            let _ = viejo.Close();
        }
        let inicio = Instant::now();
        let frame = loop {
            if let Ok(f) = s.pool.TryGetNextFrame() {
                break Some(f);
            }
            if inicio.elapsed() >= Duration::from_millis(160) {
                break None;
            }
            thread::sleep(Duration::from_millis(4));
        };

        // Sin fotograma nuevo (la imagen no ha cambiado) no se reutiliza uno viejo: `sistema.rs` lee con GDI.
        frame.and_then(|f| {
            let res = extraer_recorte_bgra(&s.device, &s.context, &f, rel_x as u32, rel_y as u32, ancho as u32, alto as u32);
            let _ = f.Close();
            res
        })
    }

    fn crear_dispositivo_d3d() -> Option<(ID3D11Device, ID3D11DeviceContext)> {
        let mut device = None;
        let mut context = None;
        unsafe {
            D3D11CreateDevice(
                None,
                D3D_DRIVER_TYPE_HARDWARE,
                windows::Win32::Foundation::HMODULE::default(),
                D3D11_CREATE_DEVICE_BGRA_SUPPORT,
                None,
                D3D11_SDK_VERSION,
                Some(&mut device),
                None,
                Some(&mut context),
            )
            .ok()?;
        }
        Some((device?, context?))
    }

    fn extraer_recorte_bgra(
        device: &ID3D11Device,
        context: &ID3D11DeviceContext,
        frame: &windows::Graphics::Capture::Direct3D11CaptureFrame,
        rx: u32,
        ry: u32,
        ancho: u32,
        alto: u32,
    ) -> Option<Vec<u8>> {
        let surface = frame.Surface().ok()?;
        let access: IDirect3DDxgiInterfaceAccess = surface.cast().ok()?;
        let src: ID3D11Texture2D = unsafe { access.GetInterface().ok()? };

        let mut desc = D3D11_TEXTURE2D_DESC::default();
        unsafe { src.GetDesc(&mut desc) };
        if rx + ancho > desc.Width || ry + alto > desc.Height {
            return None;
        }

        let staging_desc = D3D11_TEXTURE2D_DESC {
            Width: desc.Width,
            Height: desc.Height,
            MipLevels: 1,
            ArraySize: 1,
            Format: desc.Format,
            SampleDesc: desc.SampleDesc,
            Usage: D3D11_USAGE_STAGING,
            BindFlags: 0,
            CPUAccessFlags: D3D11_CPU_ACCESS_READ.0 as u32,
            MiscFlags: 0,
        };
        let mut staging = None;
        unsafe { device.CreateTexture2D(&staging_desc, None, Some(&mut staging)).ok()? };
        let staging = staging?;

        unsafe {
            context.CopyResource(&staging, &src);
            let mut mapped = D3D11_MAPPED_SUBRESOURCE::default();
            context.Map(&staging, 0, D3D11_MAP_READ, 0, Some(&mut mapped)).ok()?;
            let mut out = vec![0u8; (ancho as usize) * (alto as usize) * 4];
            let fila_bytes = (ancho as usize) * 4;
            let pitch = mapped.RowPitch as usize;
            let base = mapped.pData as *const u8;
            for fila in 0..(alto as usize) {
                let src_off = (ry as usize + fila) * pitch + (rx as usize) * 4;
                let dst_off = fila * fila_bytes;
                std::ptr::copy_nonoverlapping(base.add(src_off), out.as_mut_ptr().add(dst_off), fila_bytes);
            }
            context.Unmap(&staging, 0);
            Some(out)
        }
    }
}

#[cfg(not(windows))]
mod imp {
    pub fn disponible() -> bool {
        false
    }
    pub fn cerrar() {}
    pub fn capturar_ventana_bgra(_hwnd: isize, _x: i32, _y: i32, _ancho: i32, _alto: i32) -> Option<Vec<u8>> {
        None
    }
}

pub use imp::*;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rechaza_hwnd_nulo_o_dimensiones_invalidas() {
        assert!(capturar_ventana_bgra(0, 0, 0, 100, 100).is_none());
        assert!(capturar_ventana_bgra(1, 0, 0, 0, 100).is_none());
        assert!(capturar_ventana_bgra(1, 0, 0, 100, -5).is_none());
    }

    /// Abre una captura real sobre la ventana con el foco (no envía ratón ni teclas).
    #[cfg(windows)]
    #[test]
    #[ignore = "necesita una ventana en pantalla"]
    fn varias_lecturas_reutilizan_la_sesion() {
        use std::sync::atomic::Ordering;
        use windows::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowRect};
        let hwnd = unsafe { GetForegroundWindow() };
        let mut r = Default::default();
        unsafe { GetWindowRect(hwnd, &mut r).unwrap() };
        let antes = imp::SESIONES_ABIERTAS.load(Ordering::Relaxed);
        let leidas = (0..10)
            .filter(|_| capturar_ventana_bgra(hwnd.0 as isize, r.left + 40, r.top + 40, 64, 64).is_some())
            .count();
        let abiertas = imp::SESIONES_ABIERTAS.load(Ordering::Relaxed) - antes;
        cerrar();
        println!("lecturas: {leidas}/10, sesiones abiertas: {abiertas}");
        assert!(leidas > 0);
        assert_eq!(abiertas, 1);
    }
}
