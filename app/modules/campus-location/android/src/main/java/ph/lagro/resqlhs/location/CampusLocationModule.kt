package ph.lagro.resqlhs.location

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CampusLocationModule : Module() {
  private val handler = Handler(Looper.getMainLooper())
  private var cancelReading: (() -> Unit)? = null

  override fun definition() = ModuleDefinition {
    Name("CampusLocation")

    AsyncFunction("readLocation") { promise: Promise ->
      handler.post { readLocation(promise) }
    }

    Function("cancelReading") {
      handler.post { cancelReading?.invoke() }
    }

    OnActivityEntersBackground {
      handler.post { cancelReading?.invoke() }
    }

    OnDestroy {
      handler.post { cancelReading?.invoke() }
    }
  }

  private fun readLocation(promise: Promise) {
    val context = appContext.reactContext
    if (context == null || appContext.currentActivity == null) {
      promise.resolve(result("unavailable"))
      return
    }
    if (cancelReading != null) {
      promise.resolve(result("busy"))
      return
    }
    if (context.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
      promise.resolve(result("permission"))
      return
    }

    val locations = context.getSystemService(Context.LOCATION_SERVICE) as LocationManager
    val wifi = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
    val locationEnabled = if (Build.VERSION.SDK_INT >= 28) locations.isLocationEnabled
      else locations.isProviderEnabled(LocationManager.GPS_PROVIDER) || locations.isProviderEnabled(LocationManager.NETWORK_PROVIDER)
    if (!locationEnabled) {
      promise.resolve(result("disabled"))
      return
    }

    var gps: Location? = null
    var wifiStatus = if (wifi.isWifiEnabled) "cached" else "disabled"
    var registered = false
    var listening = false
    var finished = false
    var cancelled = false
    lateinit var finish: Runnable

    val listener = object : LocationListener {
      override fun onLocationChanged(location: Location) { gps = location }
      override fun onProviderEnabled(provider: String) {}
      override fun onProviderDisabled(provider: String) {}
      @Deprecated("Legacy Android callback")
      override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
    }
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(receivedContext: Context?, intent: Intent?) {
        wifiStatus = if (intent?.getBooleanExtra(WifiManager.EXTRA_RESULTS_UPDATED, false) == true) "fresh" else "cached"
      }
    }

    finish = Runnable {
      if (finished) return@Runnable
      finished = true
      handler.removeCallbacks(finish)
      if (registered) runCatching { context.unregisterReceiver(receiver) }
      if (listening) runCatching { locations.removeUpdates(listener) }
      cancelReading = null
      if (cancelled) {
        promise.resolve(result("cancelled"))
        return@Runnable
      }
      val now = System.currentTimeMillis()
      val elapsed = SystemClock.elapsedRealtime()
      val gpsResult = gps?.let { location ->
        val age = (SystemClock.elapsedRealtimeNanos() - location.elapsedRealtimeNanos) / 1_000_000
        if (age < 0 || age > 30_000 || !location.hasAccuracy()) null
        else mapOf("latitude" to location.latitude, "longitude" to location.longitude,
          "accuracy" to location.accuracy.toDouble(), "timestamp" to now - age)
      }
      val scanResults = if (wifi.isWifiEnabled) runCatching {
        wifi.scanResults.map { scan ->
          val age = elapsed - scan.timestamp / 1000
          mapOf("ssid" to scan.SSID, "bssid" to scan.BSSID, "level" to scan.level,
            "timestamp" to now - age)
        }
      }.getOrElse { emptyList() } else emptyList()
      promise.resolve(mapOf("status" to "ok", "gps" to gpsResult, "wifi" to scanResults,
        "wifiStatus" to wifiStatus, "capturedAt" to now))
    }
    cancelReading = {
      cancelled = true
      finish.run()
    }

    try {
      if (locations.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
        gps = locations.getLastKnownLocation(LocationManager.GPS_PROVIDER)
        locations.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0f, listener, Looper.getMainLooper())
        listening = true
      }
      if (wifi.isWifiEnabled) {
        val filter = IntentFilter(WifiManager.SCAN_RESULTS_AVAILABLE_ACTION)
        if (Build.VERSION.SDK_INT >= 33) context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
        else context.registerReceiver(receiver, filter)
        registered = true
        @Suppress("DEPRECATION")
        val started = wifi.startScan()
        if (!started) wifiStatus = "throttled"
      }
      handler.postDelayed(finish, 8000)
    } catch (_: SecurityException) {
      if (registered) runCatching { context.unregisterReceiver(receiver) }
      if (listening) runCatching { locations.removeUpdates(listener) }
      cancelReading = null
      promise.resolve(result("permission"))
    } catch (_: Exception) {
      finish.run()
    }
  }

  private fun result(status: String) = mapOf("status" to status, "gps" to null,
    "wifi" to emptyList<Any>(), "wifiStatus" to "unavailable", "capturedAt" to System.currentTimeMillis())
}
