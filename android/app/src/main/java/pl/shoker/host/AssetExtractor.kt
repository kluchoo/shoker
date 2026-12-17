package pl.shoker.host

import android.content.Context
import java.io.File
import java.io.FileOutputStream

object AssetExtractor {
    private const val ASSET_ROOT = "nodejs-project"
    private const val PREFS = "shoker_assets"
    private const val KEY_STAMP = "copied_stamp"

    fun ensureProject(context: Context): File {
        val target = File(context.filesDir, ASSET_ROOT)
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        // Każda instalacja APK (także z tym samym versionCode) zmienia lastUpdateTime,
        // więc pliki gry są kopiowane na nowo po każdym nowym buildzie.
        val currentStamp = try {
            val info = context.packageManager.getPackageInfo(context.packageName, 0)
            "${info.longVersionCode}:${info.lastUpdateTime}"
        } catch (_: Exception) {
            ""
        }
        val copied = prefs.getString(KEY_STAMP, null)
        val gameModule = File(target, "server/game.js")
        val needsRefresh =
            !target.exists() ||
                currentStamp.isEmpty() ||
                copied != currentStamp ||
                !gameModule.isFile ||
                BuildConfig.DEBUG
        if (needsRefresh) {
            if (target.exists()) target.deleteRecursively()
            copyAssetFolder(context, ASSET_ROOT, target)
            prefs.edit().putString(KEY_STAMP, currentStamp).apply()
        }
        return target
    }

    private fun copyAssetFolder(context: Context, assetPath: String, dest: File) {
        val am = context.assets
        val children = am.list(assetPath) ?: emptyArray()
        if (children.isEmpty()) {
            // file
            dest.parentFile?.mkdirs()
            am.open(assetPath).use { input ->
                FileOutputStream(dest).use { output -> input.copyTo(output) }
            }
            return
        }
        dest.mkdirs()
        for (child in children) {
            copyAssetFolder(context, "$assetPath/$child", File(dest, child))
        }
    }
}
