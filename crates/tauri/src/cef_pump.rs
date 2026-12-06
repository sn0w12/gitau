use glib::ffi;
use std::{ffi::CStr, mem};

/// Destroys the GLib work source Chromium's `MessagePumpGlib` attaches even when CEF runs
/// with `external_message_pump`. Its `prepare` returns a zero timeout, so the main loop
/// never blocks and one core spins. The source lives in libcef, sits at the idle priority
/// and polls its own wakeup pipe; Chromium's other libcef source polls the X socket.
pub(crate) fn detach_chromium_work_source() {
    unsafe {
        let context = ffi::g_main_context_default();
        let probe = ffi::g_idle_source_new();
        let upper = ffi::g_source_attach(probe, context);
        ffi::g_source_destroy(probe);
        ffi::g_source_unref(probe);

        let mut found = false;
        for id in 1..upper {
            let source = ffi::g_main_context_find_source_by_id(context, id);
            if source.is_null() || (*source).source_funcs.is_null() {
                continue;
            }
            let Some(prepare) = (*(*source).source_funcs).prepare else {
                continue;
            };
            let mut info: libc::Dl_info = mem::zeroed();
            if libc::dladdr(prepare as *const libc::c_void, &mut info) == 0
                || info.dli_fname.is_null()
            {
                continue;
            }
            let path = CStr::from_ptr(info.dli_fname).to_string_lossy();
            if !path.contains("libcef")
                || ffi::g_source_get_priority(source) != ffi::G_PRIORITY_DEFAULT_IDLE
            {
                continue;
            }
            let poll_fds = (*source).poll_fds;
            if poll_fds.is_null() || !(*poll_fds).next.is_null() {
                continue;
            }
            let fd = (*((*poll_fds).data as *const ffi::GPollFD)).fd;
            let mut stat: libc::stat = mem::zeroed();
            if libc::fstat(fd, &mut stat) != 0 || (stat.st_mode & libc::S_IFMT) != libc::S_IFIFO {
                continue;
            }
            ffi::g_source_destroy(source);
            found = true;
        }
        if !found {
            log::warn!("Chromium's GLib work source was not found; the event loop may not block");
        }
    }
}
