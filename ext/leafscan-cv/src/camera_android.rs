//! Native Android Camera2 live viewfinder component (`leafscan.camera`)
//! backed by `org.leafscan.camera.LeafscanCameraView` (bundled via `leafscan-camera.jar`).

use std::rc::Rc;

use nsh::{
    ComponentContext, Components, NativeComponent,
    jni::{
        JNIEnv,
        objects::{GlobalRef, JClass, JString, JValue},
    },
    permissions::{self, Permission},
    proxy::{self, Proxy},
};
use nsh_core::JsonValue;

const CAMERA_PERM: &str = "android.permission.CAMERA";

/// Requests Android runtime `CAMERA` permission via NSH's active Activity.
/// Returns `true` when granted (or undeclared), `false` otherwise.
pub async fn request_camera_permission() -> bool {
    match permissions::state(CAMERA_PERM) {
        Ok(Permission::Granted | Permission::Undeclared) => true,
        Ok(Permission::Denied) => false,
        Ok(_) => matches!(
            permissions::request(&[CAMERA_PERM]).await,
            Ok(states) if states.first() == Some(&Permission::Granted)
        ),
        Err(_) => false,
    }
}

/// Registers `"leafscan.camera"` on Android's native component registry.
pub fn register(components: &Components) {
    components.register(
        "leafscan.camera",
        Rc::new(|context: ComponentContext| -> Box<dyn NativeComponent> {
            match AndroidCameraView::new(context.clone()) {
                Ok(view) => Box::new(view),
                Err(err) => {
                    context.emit(
                        "error",
                        serde_json::json!({ "message": format!("Camera init failed: {err}") }),
                    );
                    Box::new(FallbackView::new(&context))
                }
            }
        }),
    );
}

struct AndroidCameraView {
    view: GlobalRef,
    _proxy: Proxy,
}

impl AndroidCameraView {
    fn new(context: ComponentContext) -> nsh::jni::errors::Result<Self> {
        let emit_ctx = context.clone();
        context.with_env(|env| {
            let android_ctx = context.android_context().as_obj();

            // Load app DEX class through Context.getClassLoader() (FindClass only sees boot classes).
            let class_loader = env
                .call_method(android_ctx, "getClassLoader", "()Ljava/lang/ClassLoader;", &[])?
                .l()?;
            let class_name = env.new_string("org.leafscan.camera.LeafscanCameraView")?;
            let cls_obj = env
                .call_method(
                    &class_loader,
                    "loadClass",
                    "(Ljava/lang/String;)Ljava/lang/Class;",
                    &[JValue::Object(&class_name)],
                )?
                .l()?;
            let cls = JClass::from(cls_obj);

            // Java BiConsumer<String, String> proxy -> ComponentContext::emit(event, json)
            let emitter = proxy::implement(
                env,
                &["java.util.function.BiConsumer"],
                move |cb_env, method, args| {
                    if method == "accept" {
                        let ev_obj = cb_env.get_object_array_element(args, 0)?;
                        let payload_obj = cb_env.get_object_array_element(args, 1)?;
                        if !ev_obj.is_null() {
                            let ev_name: String = cb_env.get_string(&JString::from(ev_obj))?.into();
                            let data = if payload_obj.is_null() {
                                JsonValue::Null
                            } else {
                                let raw: String = cb_env.get_string(&JString::from(payload_obj))?.into();
                                serde_json::from_str(&raw).unwrap_or(JsonValue::String(raw))
                            };
                            emit_ctx.emit(&ev_name, data);
                        }
                    }
                    Ok(None)
                },
            )?;

            let instance = env.new_object(
                &cls,
                "(Landroid/content/Context;Ljava/util/function/BiConsumer;)V",
                &[
                    JValue::Object(android_ctx),
                    JValue::Object(emitter.as_obj()),
                ],
            )?;
            let view = env.new_global_ref(instance)?;
            Ok(Self {
                view,
                _proxy: emitter,
            })
        })
    }
}

impl NativeComponent for AndroidCameraView {
    fn view(&self) -> &GlobalRef {
        &self.view
    }

    fn set_prop(&mut self, env: &mut JNIEnv<'_>, name: &str, value: Option<&JsonValue>) {
        match name {
            "flash" => {
                let mode = value.and_then(|v| v.as_str()).unwrap_or("off");
                if let Ok(jmode) = env.new_string(mode) {
                    let _ = env.call_method(
                        self.view.as_obj(),
                        "setFlashMode",
                        "(Ljava/lang/String;)V",
                        &[JValue::Object(&jmode)],
                    );
                }
            }
            "hd" => {
                let hd = value.and_then(|v| v.as_bool()).unwrap_or(true);
                let _ = env.call_method(
                    self.view.as_obj(),
                    "setHdMode",
                    "(Z)V",
                    &[JValue::Bool(hd.into())],
                );
            }
            _ => {}
        }
        if env.exception_check().unwrap_or(false) {
            let _ = env.exception_clear();
        }
    }

    fn command(&mut self, env: &mut JNIEnv<'_>, name: &str, _args: &JsonValue) {
        if name == "capture" {
            let _ = env.call_method(self.view.as_obj(), "triggerCapture", "()V", &[]);
            if env.exception_check().unwrap_or(false) {
                let _ = env.exception_clear();
            }
        }
    }

    fn destroy(&mut self, env: &mut JNIEnv<'_>) {
        let _ = env.call_method(self.view.as_obj(), "destroyView", "()V", &[]);
        if env.exception_check().unwrap_or(false) {
            let _ = env.exception_clear();
        }
    }
}

/// Safe empty Android `View` fallback if Camera2 initialization threw.
struct FallbackView {
    view: GlobalRef,
}

impl FallbackView {
    fn new(context: &ComponentContext) -> Self {
        let view = context
            .with_env(|env| {
                let v = env.new_object(
                    "android/view/View",
                    "(Landroid/content/Context;)V",
                    &[JValue::Object(context.android_context().as_obj())],
                )?;
                env.new_global_ref(v)
            })
            .expect("android.view.View creation should succeed");
        Self { view }
    }
}

impl NativeComponent for FallbackView {
    fn view(&self) -> &GlobalRef {
        &self.view
    }

    fn set_prop(&mut self, _env: &mut JNIEnv<'_>, _name: &str, _value: Option<&JsonValue>) {}
}
