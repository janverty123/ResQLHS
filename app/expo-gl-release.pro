# Expo creates GLView by reflection; it extends TextureView rather than ExpoView.
-keepclassmembers class expo.modules.gl.GLView {
  public <init>(android.content.Context, expo.modules.kotlin.AppContext);
}

# Expo's native GL setup calls this method by name through JNI.
-keepclassmembers class expo.modules.gl.GLContext {
  public void flush();
}
